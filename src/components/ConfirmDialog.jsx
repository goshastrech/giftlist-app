import { useEffect } from "react"

// Своё окно подтверждения вместо системного window.confirm
export default function ConfirmDialog({ title, text, confirmLabel, danger, onConfirm, onCancel }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onCancel])

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center sm:p-5"
      onMouseDown={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-sm animate-sheet-in rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-2xl sm:pb-5"
      >
        <h2 className="text-lg font-medium tracking-tight">{title}</h2>
        {text && <p className="mt-1 text-muted">{text}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button
            onClick={onCancel}
            className="cursor-pointer rounded-full px-4 py-2.5 text-[13px] text-muted hover:text-ink"
          >
            Cancel
          </button>
          <button
            autoFocus
            onClick={onConfirm}
            className={`cursor-pointer rounded-full px-4 py-2.5 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97] ${
              danger ? "bg-accent" : "bg-ink"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
