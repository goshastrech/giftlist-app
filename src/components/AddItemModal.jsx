import { useEffect, useRef, useState } from "react"
import { fetchProduct, uploadImage, friendlyError } from "../lib/api"

const empty = { title: "", url: "", image: "", price: "", comment: "", priority: false }

const inputCls =
  "rounded-lg border border-line bg-surface px-3 py-2.5 text-base text-ink outline-none focus:border-ink sm:text-sm"

const btnPrimary =
  "cursor-pointer rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97] disabled:cursor-default disabled:opacity-60"
const btnGhost = "cursor-pointer rounded-full px-4 py-2.5 text-[13px] text-muted hover:text-ink"

// Окно добавления/редактирования вещи.
// Если передан item — редактируем (сразу показываем форму).
export default function AddItemModal({ item, onSave, onClose }) {
  const editing = Boolean(item)
  const [step, setStep] = useState(editing ? "form" : "link") // link | loading | form
  const [link, setLink] = useState("")
  const [form, setForm] = useState(item ?? empty)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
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
    setNotice("")
    try {
      const data = await fetchProduct(link.trim())
      if (!data || (!data.title && !data.image)) {
        setForm({ ...empty, url: link.trim() })
        setNotice("We couldn't read this page. Please fill in the details manually.")
      } else {
        setForm({
          ...empty,
          url: link.trim(),
          title: data.title ?? "",
          price: data.price ?? "",
          image: data.image ?? "",
        })
        if (!data.image) setNotice("No photo found. You can upload your own below.")
      }
    } catch {
      setForm({ ...empty, url: link.trim() })
      setNotice("We couldn't read this page. Please fill in the details manually.")
    }
    setStep("form")
  }

  const skipFetch = () => {
    setForm({ ...empty, url: link.trim() })
    setStep("form")
  }

  const pickFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file) return
    setError("")
    setUploading(true)
    try {
      set({ image: await uploadImage(file) })
    } catch (err) {
      setError(friendlyError(err))
    } finally {
      setUploading(false)
    }
  }

  const save = async (e) => {
    e.preventDefault()
    setError("")
    setSaving(true)
    try {
      await onSave(form)
    } catch (err) {
      setError(friendlyError(err))
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-20 flex items-end justify-center bg-black/30 sm:items-center sm:p-5"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? "Edit item" : "Add item"}
        className="max-h-[92dvh] w-full max-w-md animate-sheet-in overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-2xl sm:pb-5"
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
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={skipFetch}
                className="cursor-pointer py-2 text-[13px] text-muted underline underline-offset-2 hover:text-ink"
              >
                Fill in manually
              </button>
              <div className="flex gap-2">
                <button type="button" onClick={onClose} className={btnGhost}>
                  Cancel
                </button>
                <button type="submit" className={btnPrimary}>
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
            {notice && (
              <p role="status" className="rounded-lg bg-[#f4f4f4] px-3 py-2 text-[13px] text-muted">
                {notice}
              </p>
            )}
            <div className="flex gap-3">
              <div className="relative h-28 w-24 shrink-0 overflow-hidden rounded-lg bg-[#f4f4f4]">
                {form.image ? (
                  <img src={form.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
                ) : (
                  <span className="absolute inset-0 flex items-center justify-center px-1 text-center text-[11px] text-muted">
                    {uploading ? "Uploading…" : "No photo"}
                  </span>
                )}
              </div>
              <div className="flex flex-col items-start justify-center gap-1 text-[13px]">
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="cursor-pointer py-2 underline underline-offset-2 disabled:opacity-60"
                >
                  Upload photo
                </button>
                {form.image && (
                  <button type="button" onClick={() => set({ image: "" })} className="cursor-pointer py-2 text-muted hover:text-ink">
                    Remove photo
                  </button>
                )}
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={pickFile} className="hidden" />
              </div>
            </div>

            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Title
              <input required maxLength={200} value={form.title} onChange={(e) => set({ title: e.target.value })} className={inputCls} />
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <label className="flex flex-col gap-1 text-[13px] text-muted sm:w-28">
                Price
                <input maxLength={40} value={form.price} onChange={(e) => set({ price: e.target.value })} className={inputCls} />
              </label>
              <label className="flex flex-1 flex-col gap-1 text-[13px] text-muted">
                Link
                <input type="url" maxLength={2000} value={form.url} onChange={(e) => set({ url: e.target.value })} className={inputCls} />
              </label>
            </div>
            <label className="flex flex-col gap-1 text-[13px] text-muted">
              Note (size, colour…)
              <input maxLength={300} value={form.comment} onChange={(e) => set({ comment: e.target.value })} className={inputCls} />
            </label>
            <label className="flex items-center gap-2 py-1 text-[13px]">
              <input type="checkbox" checked={form.priority} onChange={(e) => set({ priority: e.target.checked })} className="h-4 w-4 accent-[#fb5ab2]" />
              Really want
            </label>

            {error && (
              <p role="alert" className="text-[13px] text-accent">
                {error}
              </p>
            )}

            <div className="mt-2 flex justify-end gap-2">
              <button type="button" onClick={onClose} className={btnGhost}>
                Cancel
              </button>
              <button type="submit" disabled={saving || uploading} className={btnPrimary}>
                {saving ? "Saving…" : editing ? "Save" : "Add to list"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
