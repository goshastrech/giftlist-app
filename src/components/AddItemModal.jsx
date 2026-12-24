import { useEffect, useRef, useState } from "react"

// Тестовая «магия»: делает вид, что прочитала страницу магазина.
// Позже заменим на настоящую серверную функцию в Supabase.
const DEMO_IMAGES = [
  "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=800&q=80",
  "https://images.unsplash.com/photo-1491553895911-0055eca6402d?w=800&q=80",
  "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&q=80",
]
const fakeFetchProduct = (url) =>
  new Promise((resolve) => {
    setTimeout(() => {
      let host = "store"
      try {
        host = new URL(url).hostname.replace("www.", "")
      } catch {
        /* пустая ссылка — оставляем "store" */
      }
      resolve({
        title: `Item from ${host}`,
        price: "$59",
        image: DEMO_IMAGES[Math.floor(Math.random() * DEMO_IMAGES.length)],
      })
    }, 1400)
  })

const empty = { title: "", url: "", image: "", price: "", comment: "", priority: false }

const inputCls =
  "rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink outline-none focus:border-ink"

// Окно добавления/редактирования вещи.
// Если передан item — редактируем (сразу показываем форму).
export default function AddItemModal({ item, onSave, onClose }) {
  const editing = Boolean(item)
  const [step, setStep] = useState(editing ? "form" : "link") // link | loading | form
  const [link, setLink] = useState("")
  const [form, setForm] = useState(item ?? empty)
  const fileRef = useRef(null)

  const set = (patch) => setForm((f) => ({ ...f, ...patch }))

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose()
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])

  const fetchLink = async (e) => {
    e.preventDefault()
    setStep("loading")
    const data = await fakeFetchProduct(link)
    setForm({ ...empty, ...data, url: link })
    setStep("form")
  }

  const skipFetch = () => {
    setForm({ ...empty, url: link })
    setStep("form")
  }

  const pickFile = (e) => {
    const file = e.target.files?.[0]
    if (file) set({ image: URL.createObjectURL(file) })
  }

  const save = (e) => {
    e.preventDefault()
    onSave(form)
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-black/30 p-0 sm:items-center sm:p-5"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? "Edit item" : "Add item"}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl bg-surface p-5 sm:rounded-2xl"
      >
        <h2 className="text-lg font-medium tracking-tight">
          {editing ? "Edit item" : "Add item"}
        </h2>

        {step === "link" && (
          <form onSubmit={fetchLink} className="mt-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Paste a link to the item
              <input
                autoFocus
                type="url"
                required
                placeholder="https://"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                className={inputCls}
              />
            </label>
            <div className="mt-2 flex items-center justify-between">
              <button
                type="button"
                onClick={skipFetch}
                className="cursor-pointer text-[13px] text-muted underline underline-offset-2 hover:text-ink"
              >
                Fill in manually
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className="cursor-pointer rounded-full px-4 py-2 text-[13px] text-muted hover:text-ink">
                  Cancel
                </button>
                <button type="submit" className="cursor-pointer rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97]">
                  Continue
                </button>
              </div>
            </div>
          </form>
        )}

        {step === "loading" && (
          <p className="py-10 text-center text-muted" role="status">
            Fetching photo and title…
          </p>
        )}

        {step === "form" && (
          <form onSubmit={save} className="mt-4 flex flex-col gap-3">
            <div className="flex gap-3">
              <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-lg bg-[#f4f4f4]">
                {form.image ? (
                  <img src={form.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center px-1 text-center text-[11px] text-muted">
                    No photo
                  </span>
                )}
              </div>
              <div className="flex flex-col items-start justify-center gap-1 text-[13px]">
                <button type="button" onClick={() => fileRef.current?.click()} className="cursor-pointer underline underline-offset-2">
                  Upload photo
                </button>
                {form.image && (
                  <button type="button" onClick={() => set({ image: "" })} className="cursor-pointer text-muted hover:text-ink">
                    Remove photo
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/*" onChange={pickFile} className="hidden" />
              </div>
            </div>

            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Title
              <input required value={form.title} onChange={(e) => set({ title: e.target.value })} className={inputCls} />
            </label>
            <div className="flex gap-3">
              <label className="flex w-28 flex-col gap-1 text-[13px] text-muted">
                Price
                <input value={form.price} onChange={(e) => set({ price: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-1 flex-col gap-1 text-[13px] text-muted">
                Link
                <input type="url" value={form.url} onChange={(e) => set({ url: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Note (size, colour…)
              <input value={form.comment} onChange={(e) => set({ comment: e.target.value })} className={inputCls} />
            </label>
            <label className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={form.priority} onChange={(e) => set({ priority: e.target.checked })} className="accent-[#fb5ab2]" />
              Really want
            </label>

            <div className="mt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className="cursor-pointer rounded-full px-4 py-2 text-[13px] text-muted hover:text-ink">
                Cancel
              </button>
              <button type="submit" className="cursor-pointer rounded-full bg-ink px-4 py-2 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97]">
                {editing ? "Save" : "Add to list"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
