import { supabase } from "./supabase"

// Человеческие тексты для кодов ошибок из базы (см. reserve_item в schema.sql)
const ERROR_TEXT = {
  already_taken: "Sorry, someone has just reserved this item.",
  not_available: "This item is no longer available.",
  not_authenticated: "Please log in first.",
  forbidden: "This action is not available for your account.",
}

export function friendlyError(error) {
  if (!error) return "Something went wrong. Please try again."
  const msg = error.message ?? String(error)
  for (const [code, text] of Object.entries(ERROR_TEXT)) {
    if (msg.includes(code)) return text
  }
  if (/Invalid login credentials/i.test(msg)) return "Wrong email or password."
  if (/already registered|already been registered/i.test(msg))
    return "This email is already registered. Try logging in."
  if (/Failed to fetch|NetworkError|network/i.test(msg))
    return "No connection. Check your internet and try again."
  if (/password/i.test(msg) && /characters|weak|short/i.test(msg))
    return "Password is too short (use at least 8 characters)."
  return msg
}

const unwrap = ({ data, error }) => {
  if (error) throw error
  return data
}

// Строка из базы → объект для интерфейса
const fromRow = (r) => ({
  id: r.id,
  title: r.title,
  url: r.url ?? "",
  image: r.image_url ?? "",
  price: r.price ?? "",
  comment: r.comment ?? "",
  priority: r.priority,
  status: r.status, // available | mine | taken | gifted
})

// Форма → поля таблицы
const toRow = (f) => ({
  title: f.title.trim(),
  url: f.url?.trim() || null,
  image_url: f.image || null,
  price: f.price?.trim() || null,
  comment: f.comment?.trim() || null,
  priority: Boolean(f.priority),
})

export async function fetchWishlist() {
  const rows = unwrap(await supabase.rpc("get_wishlist"))
  return rows.map(fromRow)
}

export const reserveItem = async (id) =>
  unwrap(await supabase.rpc("reserve_item", { p_item_id: id }))

export const cancelReservation = async (id) =>
  unwrap(await supabase.rpc("cancel_reservation", { p_item_id: id }))

export const checkIsOwner = async () => unwrap(await supabase.rpc("is_owner")) === true

// ---- только для владелицы (остальным базa откажет) ----

export const addItem = async (form) =>
  unwrap(await supabase.from("items").insert(toRow(form)))

export const updateItem = async (id, form) =>
  unwrap(await supabase.from("items").update(toRow(form)).eq("id", id))

export async function deleteItem(id, imageUrl) {
  unwrap(await supabase.from("items").delete().eq("id", id))
  // Фото из нашего хранилища убираем вместе с вещью (если не получится — не страшно)
  const marker = "/item-images/"
  if (imageUrl && imageUrl.includes(marker)) {
    const file = decodeURIComponent(imageUrl.split(marker).pop().split("?")[0])
    await supabase.storage.from("item-images").remove([file]).catch(() => {})
  }
}

export const setGifted = async (id, gifted) =>
  unwrap(
    await supabase
      .from("items")
      .update({ gifted_at: gifted ? new Date().toISOString() : null })
      .eq("id", id)
  )

const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }

export async function uploadImage(file) {
  const ext = EXT[file.type]
  if (!ext) throw new Error("Please choose a JPG, PNG, WebP or GIF image.")
  if (file.size > MAX_IMAGE_BYTES) throw new Error("The image is too large (max 5 MB).")
  const path = `${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage
    .from("item-images")
    .upload(path, file, { contentType: file.type, cacheControl: "31536000" })
  if (error) throw error
  return supabase.storage.from("item-images").getPublicUrl(path).data.publicUrl
}

// Серверная функция читает страницу магазина (название, фото, цена)
export async function fetchProduct(url) {
  const { data, error } = await supabase.functions.invoke("fetch-product", { body: { url } })
  if (error) throw error
  return data
}
