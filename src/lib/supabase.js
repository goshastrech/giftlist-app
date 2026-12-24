import { createClient } from "@supabase/supabase-js"

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !key) {
  throw new Error(
    "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill it in."
  )
}

// Публичный (publishable) ключ можно держать в браузере: всю защиту данных
// обеспечивают правила в самой базе (см. supabase/schema.sql).
export const supabase = createClient(url, key)
