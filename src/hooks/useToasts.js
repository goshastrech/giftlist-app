import { useCallback, useEffect, useRef, useState } from "react"

// Небольшие всплывающие уведомления: toast(text, { tone, action })
export function useToasts() {
  const [toasts, setToasts] = useState([])
  const timers = useRef(new Map())

  const dismiss = useCallback((id) => {
    clearTimeout(timers.current.get(id))
    timers.current.delete(id)
    setToasts((list) => list.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message, { tone = "ok", action = null } = {}) => {
      const id = crypto.randomUUID()
      setToasts((list) => [...list.slice(-2), { id, message, tone, action }]) // не больше 3 сразу
      const ms = action || tone === "error" ? 7000 : 4000
      timers.current.set(id, setTimeout(() => dismiss(id), ms))
    },
    [dismiss]
  )

  useEffect(() => {
    const t = timers.current
    return () => t.forEach(clearTimeout)
  }, [])

  return { toasts, toast, dismiss }
}
