import { useCallback, useEffect, useRef, useState } from "react"
import WishCard from "./components/WishCard"
import AddItemModal from "./components/AddItemModal"
import AuthScreen from "./components/AuthScreen"
import ConfirmDialog from "./components/ConfirmDialog"
import { useAuth } from "./hooks/useAuth"
import {
  fetchWishlist, reserveItem, cancelReservation,
  addItem, updateItem, deleteItem, setGifted, friendlyError,
} from "./lib/api"

// Бронь, начатая до входа, переживает переход на страницу Google (10 минут)
const PENDING_KEY = "pendingReserve"
const readPending = () => {
  try {
    const { id, t } = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null") ?? {}
    return id && Date.now() - t < 10 * 60 * 1000 ? id : null
  } catch {
    return null
  }
}
const writePending = (id) =>
  id ? sessionStorage.setItem(PENDING_KEY, JSON.stringify({ id, t: Date.now() })) : sessionStorage.removeItem(PENDING_KEY)

function SkeletonCard() {
  return (
    <div className="animate-pulse overflow-hidden rounded-xl border border-line bg-surface" aria-hidden="true">
      <div className="aspect-[4/5] bg-[#f4f4f4]" />
      <div className="space-y-2 p-4">
        <div className="h-4 w-2/3 rounded bg-[#f4f4f4]" />
        <div className="h-3 w-1/3 rounded bg-[#f4f4f4]" />
        <div className="mt-4 h-10 rounded-full bg-[#f4f4f4]" />
      </div>
    </div>
  )
}

export default function App() {
  const auth = useAuth()
  const [items, setItems] = useState([])
  const [loadState, setLoadState] = useState("loading") // loading | ready | error
  const [banner, setBanner] = useState("")
  const [busyId, setBusyId] = useState(null)
  const [view, setView] = useState("list") // list | auth
  const [authReason, setAuthReason] = useState(null)
  const [pendingReserve, setPendingReserveState] = useState(readPending)
  const setPendingReserve = (id) => { writePending(id); setPendingReserveState(id) }
  const [modal, setModal] = useState(null) // null | { item? }
  const [confirm, setConfirm] = useState(null) // null | { kind, item }
  const requestNo = useRef(0)

  const load = useCallback(async () => {
    const no = ++requestNo.current
    try {
      const list = await fetchWishlist()
      if (no !== requestNo.current) return // пришёл устаревший ответ
      setItems(list)
      setLoadState("ready")
    } catch (err) {
      if (no !== requestNo.current) return
      setLoadState((s) => (s === "ready" ? s : "error"))
      setBanner(friendlyError(err))
    }
  }, [])

  // Google мог вернуть ошибку (например, пользователь нажал «Отмена»)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search + "&" + window.location.hash.slice(1))
    const msg = params.get("error_description")
    if (msg) {
      setBanner(msg.replace(/\+/g, " "))
      window.history.replaceState(null, "", window.location.pathname)
    }
  }, [])

  // Список зависит от того, кто смотрит (статусы «моё/занято»), поэтому
  // перезагружаем его при каждой смене пользователя.
  const userId = auth.user?.id ?? null
  useEffect(() => {
    if (auth.loading) return
    load()
  }, [auth.loading, userId, auth.isOwner, load])

  // Гость нажал «забронировать» до входа — после входа докручиваем бронь
  useEffect(() => {
    if (!pendingReserve || !auth.user || auth.loading) return
    const id = pendingReserve
    setPendingReserve(null)
    if (!auth.isOwner) run(id, () => reserveItem(id))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingReserve, auth.user, auth.loading, auth.isOwner])

  async function run(id, action) {
    setBanner("")
    setBusyId(id)
    try {
      await action()
    } catch (err) {
      setBanner(friendlyError(err))
    } finally {
      await load()
      setBusyId(null)
    }
  }

  const reserve = (item) => {
    if (!auth.user) {
      setPendingReserve(item.id)
      setAuthReason("Log in or sign up to reserve this gift.")
      setView("auth")
      return
    }
    run(item.id, () => reserveItem(item.id))
  }

  const logout = async () => {
    setPendingReserve(null)
    await auth.signOut()
    setView("list")
    setModal(null)
  }

  const saveItem = async (form) => {
    if (form.id) await updateItem(form.id, form)
    else await addItem(form)
    setModal(null)
    await load()
  }

  const runConfirmed = () => {
    const { kind, item } = confirm
    setConfirm(null)
    if (kind === "delete") run(item.id, () => deleteItem(item.id, item.image))
    if (kind === "gift") run(item.id, () => setGifted(item.id, true))
  }

  // Экран входа показываем, пока пользователь не вошёл; после входа сам исчезает
  if (view === "auth" && !auth.user) {
    return (
      <AuthScreen
        auth={auth}
        reason={authReason}
        onBack={() => { setView("list"); setPendingReserve(null) }}
      />
    )
  }

  // Подаренные — в самый низ (сортировка стабильная)
  const sorted = [...items].sort((a, b) => (a.status === "gifted") - (b.status === "gifted"))

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 sm:px-5 sm:py-12">
      {/* Верхняя полоса: кто я и что могу */}
      <div className="mb-8 flex min-h-11 items-center justify-between gap-3 text-[13px]">
        {auth.user ? (
          <>
            <span className="min-w-0 truncate text-muted">
              {auth.isOwner ? "Owner view" : auth.user.email}
            </span>
            <div className="flex shrink-0 items-center gap-3">
              {auth.isOwner && (
                <button
                  onClick={() => setModal({})}
                  className="cursor-pointer rounded-full bg-ink px-4 py-2 font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97]"
                >
                  + Add item
                </button>
              )}
              <button onClick={logout} className="cursor-pointer py-2 text-muted hover:text-ink">
                Log out
              </button>
            </div>
          </>
        ) : (
          <>
            <span />
            <button
              onClick={() => { setAuthReason(null); setView("auth") }}
              className="cursor-pointer py-2 text-muted hover:text-ink"
            >
              Log in
            </button>
          </>
        )}
      </div>

      <header className="mx-auto mb-10 max-w-md text-center sm:mb-12">
        <h1 className="text-2xl font-medium tracking-tight">Hi, this is Maria's wishlist</h1>
        <p className="mt-2 text-muted">
          Feel free to pick anything you like. Once you reserve something,
          it disappears for everyone else.
        </p>
      </header>

      {banner && (
        <div
          role="alert"
          className="mb-6 flex items-start justify-between gap-3 rounded-xl border border-accent/40 bg-accent-soft/50 px-4 py-3 text-[13px]"
        >
          <span>{banner}</span>
          <button onClick={() => setBanner("")} aria-label="Dismiss" className="cursor-pointer text-muted hover:text-ink">
            ✕
          </button>
        </div>
      )}

      {loadState === "loading" || auth.loading ? (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2" aria-busy="true" aria-label="Loading">
          <SkeletonCard />
          <SkeletonCard />
        </section>
      ) : loadState === "error" ? (
        <div className="py-16 text-center">
          <p className="text-muted">Couldn't load the list.</p>
          <button
            onClick={() => { setLoadState("loading"); load() }}
            className="mt-3 cursor-pointer rounded-full border border-line px-4 py-2.5 text-[13px] hover:bg-[#f4f4f4]"
          >
            Try again
          </button>
        </div>
      ) : sorted.length === 0 ? (
        <p className="py-16 text-center text-muted">
          {auth.isOwner ? "Nothing here yet. Add your first item." : "The list is empty for now."}
        </p>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {sorted.map((item) => (
            <WishCard
              key={item.id}
              item={item}
              owner={auth.isOwner}
              busy={busyId === item.id}
              onReserve={reserve}
              onCancel={(it) => run(it.id, () => cancelReservation(it.id))}
              onEdit={(it) => setModal({ item: it })}
              onDelete={(it) => setConfirm({ kind: "delete", item: it })}
              onGift={(it) => setConfirm({ kind: "gift", item: it })}
              onRestore={(it) => run(it.id, () => setGifted(it.id, false))}
            />
          ))}
        </section>
      )}

      <footer className="mt-16 text-center text-xs text-muted/70">
        <a href={`${import.meta.env.BASE_URL}privacy.html`} className="underline underline-offset-2 hover:text-ink">
          Privacy policy
        </a>
      </footer>

      {modal && (
        <AddItemModal item={modal.item} onSave={saveItem} onClose={() => setModal(null)} />
      )}
      {confirm && (
        <ConfirmDialog
          title={confirm.kind === "delete" ? "Delete this item?" : "Mark as gifted?"}
          text={
            confirm.kind === "delete"
              ? `"${confirm.item.title}" will be removed for good.`
              : "It will move to the bottom of the list and look faded."
          }
          confirmLabel={confirm.kind === "delete" ? "Delete" : "Mark as gifted"}
          danger={confirm.kind === "delete"}
          onConfirm={runConfirmed}
          onCancel={() => setConfirm(null)}
        />
      )}
    </main>
  )
}
