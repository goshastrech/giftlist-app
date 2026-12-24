import { useState } from "react"
import { friendlyError } from "../lib/api"

const inputCls =
  "rounded-lg border border-line bg-surface px-3 py-2.5 text-base text-ink outline-none focus:border-ink sm:text-sm"

// Один экран для входа и регистрации (и для гостей, и для владелицы).
export default function AuthScreen({ auth, reason, onBack }) {
  const [mode, setMode] = useState("login") // login | signup
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const submit = async (e) => {
    e.preventDefault()
    setError("")
    setNotice("")
    setBusy(true)
    try {
      const fn = mode === "login" ? auth.signIn : auth.signUp
      const { data, error } = await fn(email.trim(), password)
      if (error) throw error
      // Если в проекте включено подтверждение почты, сессии не будет
      if (mode === "signup" && !data.session) {
        setNotice("Almost done: check your email and confirm your address.")
      }
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setBusy(false)
    }
  }

  const switchMode = () => {
    setMode((m) => (m === "login" ? "signup" : "login"))
    setError("")
    setNotice("")
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <h1 className="text-center text-2xl font-medium tracking-tight">
        {mode === "login" ? "Log in" : "Create account"}
      </h1>
      <p className="mt-2 text-center text-muted">
        {reason ?? "Log in to reserve gifts and see your reservations."}
      </p>

      <form onSubmit={submit} className="mt-8 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-[13px] text-muted">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-muted">
          Password {mode === "signup" && <span className="text-muted/70">(at least 8 characters)</span>}
          <input
            type="password"
            required
            minLength={mode === "signup" ? 8 : undefined}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputCls}
          />
        </label>

        {error && (
          <p role="alert" className="text-[13px] text-accent">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="text-[13px] text-muted">
            {notice}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="mt-2 cursor-pointer rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97] disabled:cursor-default disabled:opacity-60"
        >
          {busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}
        </button>
        <button
          type="button"
          onClick={switchMode}
          className="cursor-pointer py-2.5 text-[13px] text-muted underline underline-offset-2 hover:text-ink"
        >
          {mode === "login" ? "No account yet? Sign up" : "Already have an account? Log in"}
        </button>
        <button
          type="button"
          onClick={onBack}
          className="cursor-pointer py-2.5 text-[13px] text-muted hover:text-ink"
        >
          ← Back to wishlist
        </button>
      </form>
    </main>
  )
}
