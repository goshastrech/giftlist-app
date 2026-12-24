import { useState } from "react"
import { friendlyError } from "../lib/api"

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

// Вход только через Google — для гостей и для владелицы.
export default function AuthScreen({ auth, reason, onBack }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const go = async () => {
    setError("")
    setBusy(true)
    const { error } = await auth.signInWithGoogle()
    // При успехе браузер уходит на страницу Google, сюда мы уже не вернёмся
    if (error) {
      setError(friendlyError(error))
      setBusy(false)
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5 py-10">
      <h1 className="text-center text-2xl font-medium tracking-tight">Log in</h1>
      <p className="mt-2 text-center text-muted">
        {reason ?? "Log in to reserve gifts and see your reservations."}
      </p>

      <div className="mt-8 flex flex-col gap-3">
        <button
          onClick={go}
          disabled={busy}
          className="flex cursor-pointer items-center justify-center gap-3 rounded-full border border-line bg-surface px-4 py-3 text-[14px] font-medium transition-transform duration-200 ease-chrome hover:bg-[#f4f4f4] active:scale-[0.97] disabled:cursor-default disabled:opacity-60"
        >
          <GoogleLogo />
          {busy ? "Redirecting to Google…" : "Continue with Google"}
        </button>

        {error && (
          <p role="alert" className="text-center text-[13px] text-accent">
            {error}
          </p>
        )}

        <p className="px-2 text-center text-xs text-muted">
          We only use your email to remember what you reserved. The wishlist
          owner never sees who reserved what.{" "}
          <a href={`${import.meta.env.BASE_URL}privacy.html`} className="underline underline-offset-2 hover:text-ink">
            Privacy policy
          </a>
        </p>

        <button
          type="button"
          onClick={onBack}
          className="cursor-pointer py-2.5 text-[13px] text-muted hover:text-ink"
        >
          ← Back to wishlist
        </button>
      </div>
    </main>
  )
}
