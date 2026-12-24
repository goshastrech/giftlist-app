import { useEffect } from "react"

// Окно после брони: подтверждение + «Открыть в магазине»
export default function ReservedSheet({ item, onClose, onCancelReservation }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-30 flex items-end justify-center bg-black/30 sm:items-center sm:p-5"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`You're gifting ${item.title}`}
        className="w-full max-w-sm animate-sheet-in rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center sm:rounded-2xl sm:pb-5"
      >
        <div className="relative mx-auto h-24 w-20 overflow-hidden rounded-lg bg-[#f4f4f4]">
          {item.image ? (
            <img src={item.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-3xl text-muted/40">
              {item.title.charAt(0)}
            </span>
          )}
        </div>

        <h2 className="mt-4 text-lg font-medium tracking-tight">
          You're gifting
          <br />
          {item.title}
        </h2>
        <p className="mt-2 text-[13px] text-muted">
          It's reserved just for you now. Only you can see this, Maria won't know.
        </p>

        <div className="mt-5 flex flex-col gap-2">
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="cursor-pointer rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97]"
            >
              Open in store ↗
            </a>
          )}
          <button
            autoFocus
            onClick={onClose}
            className={`cursor-pointer rounded-full px-4 py-2.5 text-[13px] font-medium transition-transform duration-200 ease-chrome active:scale-[0.97] ${
              item.url ? "border border-line hover:bg-[#f4f4f4]" : "bg-ink text-white"
            }`}
          >
            Got it
          </button>
          <button
            onClick={() => onCancelReservation(item)}
            className="cursor-pointer py-2.5 text-[13px] text-muted underline underline-offset-2 hover:text-ink"
          >
            Cancel reservation
          </button>
        </div>
      </div>
    </div>
  )
}
