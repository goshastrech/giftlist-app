import { PRICE_RANGES } from "../lib/price"

// Переключатель «All / Reserved by me» и выбор цены
export default function ListControls({ showMine, view, onView, mineCount, price, onPrice }) {
  const seg = (active) =>
    `cursor-pointer rounded-full px-4 py-2.5 text-[13px] transition-colors duration-200 ${
      active ? "bg-ink font-medium text-white" : "text-muted hover:text-ink"
    }`

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      {showMine ? (
        <div role="tablist" aria-label="Which items to show" className="inline-flex rounded-full border border-line bg-surface p-0.5">
          <button role="tab" aria-selected={view === "all"} onClick={() => onView("all")} className={seg(view === "all")}>
            All
          </button>
          <button role="tab" aria-selected={view === "mine"} onClick={() => onView("mine")} className={seg(view === "mine")}>
            Reserved by me{mineCount > 0 ? ` (${mineCount})` : ""}
          </button>
        </div>
      ) : (
        <span />
      )}

      <label className="relative inline-flex items-center">
        <span className="sr-only">Filter by price</span>
        <select
          value={price}
          onChange={(e) => onPrice(e.target.value)}
          className="cursor-pointer appearance-none rounded-full border border-line bg-surface py-2.5 pl-4 pr-9 text-base text-ink outline-none focus:border-ink sm:text-[13px]"
        >
          {PRICE_RANGES.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
        <span aria-hidden="true" className="pointer-events-none absolute right-4 text-[10px] text-muted">
          ▾
        </span>
      </label>
    </div>
  )
}
