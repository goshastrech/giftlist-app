import { useState } from "react"

// Экран входа владельца. Пока тестовый: пускает с любыми данными.
// Позже заменим на настоящий вход через Supabase.
export default function OwnerLogin({ onLogin, onBack }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")

  const submit = (e) => {
    e.preventDefault()
    onLogin()
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-5">
      <h1 className="text-center text-2xl font-medium tracking-tight">
        Owner login
      </h1>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-[13px] text-muted">
          Email
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
          />
        </label>
        <label className="flex flex-col gap-1 text-[13px] text-muted">
          Password
          <input
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"
          />
        </label>
        <button
          type="submit"
          className="mt-2 cursor-pointer rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97]"
        >
          Log in
        </button>
        <button
          type="button"
          onClick={onBack}
          className="cursor-pointer text-[13px] text-muted hover:text-ink"
        >
          ← Back to wishlist
        </button>
      </form>
      <p className="mt-6 text-center text-xs text-muted/70">
        Demo mode: any email and password will work.
      </p>
    </main>
  )
}
