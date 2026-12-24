export default function Toasts({ toasts, onDismiss }) {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex flex-col items-center gap-2 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
          className={`pointer-events-auto flex w-full max-w-sm animate-toast-in items-center gap-3 rounded-2xl px-4 py-2.5 text-[13px] shadow-[0_12px_20px_#0000001f] ${
            t.tone === "error"
              ? "border border-accent bg-surface text-ink"
              : "bg-ink text-white"
          }`}
        >
          <span className="flex-1 py-0.5">{t.message}</span>
          {t.action && (
            <button
              onClick={() => { t.action.onClick(); onDismiss(t.id) }}
              className="cursor-pointer inline-flex min-h-10 items-center rounded-full px-2 font-medium underline underline-offset-2"
            >
              {t.action.label}
            </button>
          )}
          <button
            onClick={() => onDismiss(t.id)}
            aria-label="Dismiss"
            className={`-mr-1 inline-flex size-10 cursor-pointer items-center justify-center rounded-full ${t.tone === "error" ? "text-muted" : "text-white/60 hover:text-white"}`}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  )
}
