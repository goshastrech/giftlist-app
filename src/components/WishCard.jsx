import { useState } from "react"

// Одна карточка вещи. Как компонент с вариантами в Figma:
// available / mine / taken / gifted
// owner=true — режим владелицы: брони не видны, вместо кнопки брони есть меню
export default function WishCard({ item, owner, busy, onReserve, onCancel, onEdit, onDelete, onGift, onRestore }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const { title, url, image, price, comment, priority, status } = item
  const gifted = status === "gifted"
  const unavailable = !owner && status === "taken"

  return (
    <article
      className={`flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-opacity duration-200 ${
        unavailable || gifted ? "opacity-50" : ""
      }`}
    >
      <div className="relative aspect-[4/5] bg-[#f4f4f4]">
        {image ? (
          <img
            src={image}
            alt={title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : (
          // Заглушка, если фото не подтянулось
          <div className="absolute inset-0 flex items-center justify-center text-4xl text-muted/40">
            {title.charAt(0)}
          </div>
        )}
        {priority && (
          <span className="absolute left-2 top-2 rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-medium text-accent">
            Really want
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-0.5 p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-medium">{title}</h2>
          <span className="shrink-0 text-sm text-muted">{price}</span>
        </div>
        {comment && <p className="text-[13px] text-muted">{comment}</p>}
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="-my-1.5 py-2 text-[13px] text-muted underline underline-offset-2 hover:text-ink"
        >
          View in store ↗
        </a>

        <div className="relative mt-auto pt-3">
          {owner ? (
            <>
              <div className="flex gap-2">
                {gifted ? (
                  <button
                    disabled={busy}
                    onClick={() => onRestore(item)}
                    className="flex-1 cursor-pointer disabled:cursor-default disabled:opacity-60 rounded-full border border-line px-4 py-2.5 text-[13px] font-medium transition-transform duration-200 ease-chrome active:scale-[0.97]"
                  >
                    Gifted · Restore
                  </button>
                ) : (
                  <button
                    disabled={busy}
                    onClick={() => onGift(item)}
                    className="flex-1 cursor-pointer disabled:cursor-default disabled:opacity-60 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97]"
                  >
                    Mark as gifted
                  </button>
                )}
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-label="More actions"
                  aria-expanded={menuOpen}
                  className="cursor-pointer disabled:cursor-default disabled:opacity-60 rounded-full border border-line px-4 py-2.5 text-[13px] leading-none hover:bg-[#f4f4f4]"
                >
                  ⋯
                </button>
              </div>
              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute bottom-full right-0 z-10 mb-1 w-32 overflow-hidden rounded-xl border border-line bg-surface py-1 text-[13px] shadow-[0_12px_20px_#0000001f]">
                    <button
                      onClick={() => { setMenuOpen(false); onEdit(item) }}
                      className="block w-full cursor-pointer px-3 py-1.5 text-left hover:bg-[#f4f4f4]"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => { setMenuOpen(false); onDelete(item) }}
                      className="block w-full cursor-pointer px-3 py-1.5 text-left text-accent hover:bg-[#f4f4f4]"
                    >
                      Delete
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <>
          {status === "available" && (
            <button
              disabled={busy}
              onClick={() => onReserve(item)}
              className="w-full cursor-pointer disabled:cursor-default disabled:opacity-60 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97]"
            >
              I'll gift this
            </button>
          )}
          {status === "mine" && (
            <button
              disabled={busy}
              onClick={() => onCancel(item)}
              className="w-full cursor-pointer disabled:cursor-default disabled:opacity-60 rounded-full border border-accent bg-accent-soft px-4 py-2.5 text-[13px] font-medium text-accent transition-transform duration-200 ease-chrome active:scale-[0.97]"
            >
              Reserved by you · Cancel
            </button>
          )}
          {unavailable && (
            <div className="w-full rounded-full border border-line px-4 py-2 text-center text-[13px] text-muted">
              Unavailable
            </div>
          )}
          {gifted && (
            <div className="w-full rounded-full border border-line px-4 py-2 text-center text-[13px] text-muted">
              Gifted
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </article>
  )
}
