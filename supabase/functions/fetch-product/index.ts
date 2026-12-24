// Edge Function: fetch-product
// Принимает ссылку на товар, читает страницу магазина и возвращает название,
// цену и фото (фото копируется в наше хранилище).
// Вызвать её может только владелица (проверяем через is_owner()).
import { createClient } from "npm:@supabase/supabase-js@2"

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } })

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36"
const MAX_HTML = 1_500_000
const MAX_IMAGE = 5 * 1024 * 1024
const MAX_REDIRECTS = 4

// ---------- защита от SSRF: не ходим во внутренние адреса ----------
function isPrivateIPv4(ip: string): boolean {
  const p = ip.split(".").map(Number)
  if (p.length !== 4 || p.some((n) => Number.isNaN(n))) return true
  const [a, b] = p
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local / metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 192 && b === 0) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast / reserved
  )
}
function isPrivateIPv6(ip: string): boolean {
  const v = ip.toLowerCase()
  if (v === "::" || v === "::1") return true
  if (v.startsWith("fe80") || v.startsWith("fc") || v.startsWith("fd")) return true
  const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
  if (mapped) return isPrivateIPv4(mapped[1])
  return false
}

async function assertPublicUrl(raw: string): Promise<URL> {
  let u: URL
  try {
    u = new URL(raw)
  } catch {
    throw new Error("bad_url")
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("bad_url")
  if (u.username || u.password) throw new Error("bad_url")
  const host = u.hostname.replace(/^\[|\]$/g, "")
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("blocked")
  const isV4 = /^\d+\.\d+\.\d+\.\d+$/.test(host)
  const isV6 = host.includes(":")
  if (isV4) {
    if (isPrivateIPv4(host)) throw new Error("blocked")
  } else if (isV6) {
    if (isPrivateIPv6(host)) throw new Error("blocked")
  } else {
    const [a, aaaa] = await Promise.all([
      Deno.resolveDns(host, "A").catch(() => [] as string[]),
      Deno.resolveDns(host, "AAAA").catch(() => [] as string[]),
    ])
    if (a.length + aaaa.length === 0) throw new Error("unresolvable")
    if (a.some(isPrivateIPv4) || aaaa.some(isPrivateIPv6)) throw new Error("blocked")
  }
  return u
}

// Безопасная загрузка: ручные редиректы (каждый шаг проверяем), лимит времени и размера
async function safeFetch(raw: string, accept: string, maxBytes: number) {
  let url = await assertPublicUrl(raw)
  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const res = await fetch(url, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": UA, Accept: accept, "Accept-Language": "en-US,en;q=0.9" },
    })
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      url = await assertPublicUrl(new URL(res.headers.get("location")!, url).toString())
      continue
    }
    if (!res.ok) throw new Error("http_" + res.status)
    const bytes = await readLimited(res, maxBytes)
    return { bytes, type: res.headers.get("content-type") ?? "", url }
  }
  throw new Error("too_many_redirects")
}

async function readLimited(res: Response, max: number): Promise<Uint8Array> {
  const reader = res.body?.getReader()
  if (!reader) return new Uint8Array()
  const chunks: Uint8Array[] = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > max) {
      await reader.cancel()
      break // для HTML достаточно начала страницы; для картинок проверим ниже
    }
    chunks.push(value)
  }
  const out = new Uint8Array(Math.min(total, max))
  let off = 0
  for (const c of chunks) {
    out.set(c.subarray(0, Math.max(0, out.length - off)), off)
    off += c.length
  }
  return out
}

// ---------- разбор HTML ----------
const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#0*39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .trim()

function metaTags(html: string): Record<string, string> {
  const out: Record<string, string> = {}
  for (const tag of html.match(/<meta\s[^>]*>/gi) ?? []) {
    const attrs: Record<string, string> = {}
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*("([^"]*)"|'([^']*)')/g)) {
      attrs[m[1].toLowerCase()] = m[3] ?? m[4] ?? ""
    }
    const key = (attrs.property ?? attrs.name ?? attrs.itemprop ?? "").toLowerCase()
    if (key && attrs.content && !(key in out)) out[key] = decode(attrs.content)
  }
  return out
}

function jsonLdProducts(html: string): Record<string, any>[] {
  const found: Record<string, any>[] = []
  const walk = (node: any) => {
    if (!node || typeof node !== "object") return
    if (Array.isArray(node)) return node.forEach(walk)
    const t = node["@type"]
    if (t === "Product" || (Array.isArray(t) && t.includes("Product"))) found.push(node)
    if (node["@graph"]) walk(node["@graph"])
  }
  for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      walk(JSON.parse(m[1].trim()))
    } catch { /* битый JSON-LD пропускаем */ }
  }
  return found
}

const firstString = (v: any): string | undefined => {
  if (!v) return
  if (typeof v === "string") return v
  if (Array.isArray(v)) return firstString(v[0])
  if (typeof v === "object") return firstString(v.url ?? v.contentUrl)
}

const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", UAH: "₴", PLN: "zł", RUB: "₽" }
function formatPrice(amount?: string, currency?: string): string | undefined {
  if (!amount) return
  const n = Number(String(amount).replace(",", "."))
  if (!Number.isFinite(n) || n <= 0) return
  const num = Number.isInteger(n) ? String(n) : n.toFixed(2)
  const cur = (currency ?? "").toUpperCase()
  const sym = SYMBOL[cur]
  return sym ? (cur === "PLN" ? `${num} ${sym}` : `${sym}${num}`) : cur ? `${num} ${cur}` : num
}

function extract(html: string, base: URL) {
  const meta = metaTags(html)
  const product = jsonLdProducts(html)[0]
  const offers = product && (Array.isArray(product.offers) ? product.offers[0] : product.offers)

  const title =
    meta["og:title"] ?? meta["twitter:title"] ?? firstString(product?.name) ??
    decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "").replace(/\s+/g, " "))
  const imageRaw = meta["og:image"] ?? meta["og:image:url"] ?? meta["twitter:image"] ?? firstString(product?.image)
  const price = formatPrice(
    meta["product:price:amount"] ?? meta["og:price:amount"] ?? String(offers?.price ?? offers?.lowPrice ?? ""),
    meta["product:price:currency"] ?? meta["og:price:currency"] ?? offers?.priceCurrency,
  )
  let image: string | undefined
  if (imageRaw) {
    try {
      image = new URL(imageRaw, base).toString()
    } catch { /* ignore */ }
  }
  return { title: title ? title.slice(0, 200) : undefined, price, image }
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }

function sniffType(b: Uint8Array): string | undefined {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg"
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png"
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif"
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return "image/webp"
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors })
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405)

  const supaUrl = Deno.env.get("SUPABASE_URL")!
  const anon = Deno.env.get("SUPABASE_ANON_KEY")!
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!

  // 1. Только владелица
  const userClient = createClient(supaUrl, anon, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  })
  const { data: isOwner } = await userClient.rpc("is_owner")
  if (isOwner !== true) return json({ error: "forbidden" }, 403)

  // 2. Читаем страницу
  let target: string
  try {
    const body = await req.json()
    target = String(body?.url ?? "").trim()
    if (target.length > 2000) throw new Error("bad_url")
  } catch {
    return json({ error: "bad_request" }, 400)
  }

  let info: { title?: string; price?: string; image?: string } = {}
  try {
    const page = await safeFetch(target, "text/html,application/xhtml+xml", MAX_HTML)
    const html = new TextDecoder().decode(page.bytes)
    info = extract(html, page.url)
  } catch (e) {
    return json({ title: null, price: null, image: null, reason: (e as Error).message })
  }

  // 3. Копируем фото к себе (чтобы не зависеть от магазина)
  let image: string | null = null
  if (info.image) {
    try {
      const img = await safeFetch(info.image, "image/*", MAX_IMAGE)
      const type = sniffType(img.bytes)
      if (type && img.bytes.length > 0 && img.bytes.length < MAX_IMAGE) {
        const admin = createClient(supaUrl, service)
        const path = `${crypto.randomUUID()}.${EXT[type]}`
        const { error } = await admin.storage
          .from("item-images")
          .upload(path, img.bytes, { contentType: type, cacheControl: "31536000" })
        if (!error) image = admin.storage.from("item-images").getPublicUrl(path).data.publicUrl
      }
    } catch { /* фото не вышло — вернём без него */ }
  }

  return json({ title: info.title ?? null, price: info.price ?? null, image })
})
