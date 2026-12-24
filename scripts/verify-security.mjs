// Автопроверка защиты и логики на НАСТОЯЩЕЙ базе.
// Запуск: см. scripts/run-verify.sh (создаёт и удаляет тестовых пользователей).
import { createClient } from "@supabase/supabase-js"

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_ANON_KEY
const ownerEmail = process.env.TEST_OWNER_EMAIL
const password = process.env.TEST_PASSWORD

let passed = 0
const failures = []
const ok = (name, cond, extra = "") => {
  if (cond) { passed++; console.log("  ✓", name) }
  else { failures.push(name); console.log("  ✗", name, extra) }
}
const section = (t) => console.log("\n" + t)
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

async function login(email) {
  const c = client()
  const { error } = await c.auth.signInWithPassword({ email, password })
  if (error) throw new Error("login failed " + email + ": " + error.message)
  return c
}
async function signup(email) {
  const c = client()
  const { data, error } = await c.auth.signUp({ email, password })
  if (error || !data.session) throw new Error("signup failed: " + (error?.message ?? "no session (email confirmation on?)"))
  return c
}
const list = async (c) => (await c.rpc("get_wishlist")).data ?? []
const statusOf = async (c, id) => (await list(c)).find((i) => i.id === id)?.status

const run = Date.now().toString(36)
const anon = client()
const owner = await login(ownerEmail)
const guestA = await signup(`wl-test-a-${run}@example.com`)
const guestB = await signup(`wl-test-b-${run}@example.com`)

section("1. Anonymous visitor")
ok("can read the list", !(await anon.rpc("get_wishlist")).error)
ok("cannot read reservations", !!(await anon.from("reservations").select("*")).error)
ok("cannot read owner table", !!(await anon.from("owner").select("*")).error)
ok("cannot insert items", !!(await anon.from("items").insert({ title: "x" })).error)
ok("cannot reserve", !!(await anon.rpc("reserve_item", { p_item_id: crypto.randomUUID() })).error)
ok("is_owner is false", (await anon.rpc("is_owner")).data === false)

section("2. Owner basics")
ok("is_owner is true", (await owner.rpc("is_owner")).data === true)
ok("guest is_owner is false", (await guestA.rpc("is_owner")).data === false)
const ins = await owner.from("items").insert([
  { title: `TEST item 1 ${run}`, price: "$10", priority: false },
  { title: `TEST item 2 ${run}`, price: null, priority: true },
]).select()
ok("owner can add items", !ins.error && ins.data?.length === 2, ins.error?.message)
const [item1, item2] = ins.data
ok("new item is available for everyone",
  (await statusOf(anon, item1.id)) === "available" && (await statusOf(guestA, item1.id)) === "available")

section("3. Reservation privacy (the key promise)")
ok("guest A can reserve item 1", !(await guestA.rpc("reserve_item", { p_item_id: item1.id })).error)
ok("A sees it as 'mine'", (await statusOf(guestA, item1.id)) === "mine")
ok("B sees it as 'taken'", (await statusOf(guestB, item1.id)) === "taken")
ok("anonymous sees it as 'taken'", (await statusOf(anon, item1.id)) === "taken")
ok("OWNER still sees it as 'available'", (await statusOf(owner, item1.id)) === "available")
const raw = JSON.stringify(await list(owner))
ok("owner's list contains no user ids / reservation data", !raw.includes("user_id") && !raw.includes("reserv"))
ok("owner cannot read reservations table", !!(await owner.from("reservations").select("*")).error)
ok("owner cannot read owner table", !!(await owner.from("owner").select("*")).error)

section("4. Conflicts and permissions")
const dup = await guestB.rpc("reserve_item", { p_item_id: item1.id })
ok("B cannot reserve a taken item", !!dup.error && /already_taken/.test(dup.error.message))
await guestB.rpc("cancel_reservation", { p_item_id: item1.id })
ok("B cannot cancel A's reservation", (await statusOf(guestA, item1.id)) === "mine")
const ownerTaken = await owner.rpc("reserve_item", { p_item_id: item1.id })
const ownerFree = await owner.rpc("reserve_item", { p_item_id: item2.id })
ok("owner cannot reserve (taken item)", !!ownerTaken.error && /forbidden/.test(ownerTaken.error.message))
ok("owner cannot reserve (free item)", !!ownerFree.error && /forbidden/.test(ownerFree.error.message))
ok("owner errors are IDENTICAL for taken and free (no leak)", ownerTaken.error?.message === ownerFree.error?.message)
ok("guest cannot insert items", !!(await guestA.from("items").insert({ title: "hack" })).error)
const upd = await guestA.from("items").update({ title: "hacked" }).eq("id", item2.id).select()
ok("guest cannot update items", !!upd.error || (upd.data ?? []).length === 0)
const del = await guestA.from("items").delete().eq("id", item2.id).select()
ok("guest cannot delete items", !!del.error || (del.data ?? []).length === 0)
ok("item 2 is intact after attempts", (await list(anon)).some((i) => i.id === item2.id && i.title.startsWith("TEST item 2")))

section("5. Cancel and simultaneous reservations")
await guestA.rpc("cancel_reservation", { p_item_id: item1.id })
ok("A can cancel own reservation", (await statusOf(anon, item1.id)) === "available")
const [r1, r2] = await Promise.all([
  guestA.rpc("reserve_item", { p_item_id: item2.id }),
  guestB.rpc("reserve_item", { p_item_id: item2.id }),
])
ok("two simultaneous reservations: exactly one wins", [r1, r2].filter((r) => !r.error).length === 1)

section("6. Gifted")
const g = await owner.from("items").update({ gifted_at: new Date().toISOString() }).eq("id", item2.id)
ok("owner can mark as gifted", !g.error)
ok("everyone sees 'gifted'",
  (await statusOf(anon, item2.id)) === "gifted" && (await statusOf(guestA, item2.id)) === "gifted" && (await statusOf(owner, item2.id)) === "gifted")
const sorted = await list(anon)
ok("gifted items are last in the list", sorted.at(-1).id === item2.id)
const onGifted = await guestB.rpc("reserve_item", { p_item_id: item2.id })
ok("cannot reserve a gifted item", !!onGifted.error && /not_available|already_taken/.test(onGifted.error.message))
await owner.from("items").update({ gifted_at: null }).eq("id", item2.id)
ok("owner can restore it", ["available", "mine", "taken"].includes(await statusOf(owner, item2.id)))

section("7. Photo storage")
const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0))
const up = await owner.storage.from("item-images").upload(`test-${run}.png`, png, { contentType: "image/png" })
ok("owner can upload an image", !up.error, up.error?.message)
ok("guest cannot upload", !!(await guestA.storage.from("item-images").upload(`hack-${run}.png`, png, { contentType: "image/png" })).error)
ok("anonymous cannot upload", !!(await anon.storage.from("item-images").upload(`hack2-${run}.png`, png, { contentType: "image/png" })).error)
ok("non-image files are rejected", !!(await owner.storage.from("item-images").upload(`bad-${run}.txt`, new Blob(["hi"]), { contentType: "text/plain" })).error)
const pub = anon.storage.from("item-images").getPublicUrl(`test-${run}.png`).data.publicUrl
ok("uploaded image is publicly readable", (await fetch(pub)).status === 200)
const rm = await owner.storage.from("item-images").remove([`test-${run}.png`])
ok("owner can delete an image", !rm.error && rm.data?.length === 1, JSON.stringify(rm))
ok("guest cannot list storage files", ((await guestA.storage.from("item-images").list()).data ?? []).length === 0)

section("8. Photo-fetch function (fetch-product)")
console.log("  (this part calls external sites and can take a while)")
const withTimeout = (p, ms = 30000) =>
  Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout after " + ms + "ms")), ms))])
const call = (c, target) =>
  withTimeout(c.functions.invoke("fetch-product", { body: { url: target } })).catch((e) => ({ data: null, error: e }))
const asGuest = await call(guestA, "https://example.com")
ok("guest is refused", !!asGuest.error)
const asAnon = await call(anon, "https://example.com")
ok("anonymous is refused", !!asAnon.error)
for (const bad of ["http://127.0.0.1/", "http://localhost/", "http://169.254.169.254/latest/meta-data/", "http://10.0.0.1/", "http://[::1]/", "file:///etc/passwd", "ftp://example.com/"]) {
  const r = await call(owner, bad)
  ok(`blocks ${bad}`, !r.error && r.data?.title === null && r.data?.image === null, JSON.stringify(r.data ?? r.error?.message))
}
const real = await call(owner, "https://github.com/supabase/supabase")
ok("reads a real page (title)", !real.error && !!real.data?.title, JSON.stringify(real.data ?? real.error?.message))
ok("copies the real page's photo into our storage", !!real.data?.image && real.data.image.includes("/storage/v1/object/public/item-images/"), JSON.stringify(real.data))
if (real.data?.image) {
  const name = real.data.image.split("/").pop()
  ok("copied photo is reachable", (await fetch(real.data.image)).status === 200)
  const rm2 = await owner.storage.from("item-images").remove([name])
  ok("copied photo can be deleted", !rm2.error && rm2.data?.length === 1)
}

section("Cleanup")
await owner.from("items").delete().in("id", [item1.id, item2.id])
ok("test items removed", (await list(anon)).every((i) => i.id !== item1.id && i.id !== item2.id))

console.log(`\n${passed} passed, ${failures.length} failed`)
if (failures.length) { console.log("FAILED:\n - " + failures.join("\n - ")); process.exit(1) }
