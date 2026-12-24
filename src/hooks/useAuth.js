import { useEffect, useState } from "react"
import { supabase } from "../lib/supabase"
import { checkIsOwner } from "../lib/api"

// Следит за входом пользователя и узнаёт у базы, владелица ли он.
export function useAuth() {
  const [session, setSession] = useState(undefined) // undefined = ещё грузится
  const [ownerOf, setOwnerOf] = useState({ userId: null, value: false })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    // Внутри этого колбэка нельзя вызывать запросы к supabase (может зависнуть),
    // поэтому только сохраняем сессию.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id ?? null

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    checkIsOwner()
      .then((value) => !cancelled && setOwnerOf({ userId, value }))
      .catch(() => !cancelled && setOwnerOf({ userId, value: false }))
    return () => {
      cancelled = true
    }
  }, [userId])

  // Пока вошедший пользователь не проверен — считаем, что идёт загрузка
  const ownerChecked = !userId || ownerOf.userId === userId

  return {
    loading: session === undefined || !ownerChecked,
    user: session?.user ?? null,
    isOwner: Boolean(userId) && ownerOf.userId === userId && ownerOf.value,
    // Вход через Google: браузер уйдёт на Google и вернётся на эту же страницу сайта
    signInWithGoogle: () =>
      supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: window.location.origin + import.meta.env.BASE_URL },
      }),
    signOut: () => supabase.auth.signOut(),
  }
}
