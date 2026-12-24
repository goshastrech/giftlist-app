import { useState } from "react"
import WishCard from "./components/WishCard"
import AddItemModal from "./components/AddItemModal"
import OwnerLogin from "./components/OwnerLogin"
import { mockItems } from "./data/mockItems"

export default function App() {
  const [items, setItems] = useState(mockItems)
  const [view, setView] = useState("list") // list | login
  const [isOwner, setIsOwner] = useState(false)
  const [modal, setModal] = useState(null) // null | { item? }

  const update = (id, patch) =>
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)))

  const saveItem = (data) => {
    if (data.id) update(data.id, data)
    else setItems((prev) => [{ ...data, id: Date.now(), status: "available" }, ...prev])
    setModal(null)
  }

  const deleteItem = (id) => {
    if (window.confirm("Delete this item from the list?"))
      setItems((prev) => prev.filter((i) => i.id !== id))
  }

  const giftItem = (id) => {
    if (window.confirm("Mark as gifted? It will move to the bottom of the list and look faded."))
      update(id, { status: "gifted" })
  }

  if (view === "login") {
    return (
      <OwnerLogin
        onLogin={() => { setIsOwner(true); setView("list") }}
        onBack={() => setView("list")}
      />
    )
  }

  // Подаренные уходят в самый низ списка (сортировка стабильная — остальные не двигаются)
  const sorted = [...items].sort(
    (a, b) => (a.status === "gifted") - (b.status === "gifted")
  )

  return (
    <main className="mx-auto max-w-2xl px-5 py-12 sm:py-16">
      {isOwner && (
        <div className="mb-8 flex items-center justify-between rounded-full border border-line bg-surface px-4 py-2 text-[13px]">
          <span className="text-muted">You're viewing as owner</span>
          <div className="flex items-center gap-4">
            <button
              onClick={() => setModal({})}
              className="cursor-pointer rounded-full bg-ink px-3.5 py-1 font-medium text-white transition-transform duration-200 ease-chrome active:scale-[0.97]"
            >
              + Add item
            </button>
            <button onClick={() => setIsOwner(false)} className="cursor-pointer text-muted hover:text-ink">
              Log out
            </button>
          </div>
        </div>
      )}

      <header className="mx-auto mb-12 max-w-md text-center">
        <h1 className="text-2xl font-medium tracking-tight">
          Hi, this is Maria's wishlist
        </h1>
        <p className="mt-2 text-muted">
          Feel free to pick anything you like. Once you reserve something,
          it disappears for everyone else.
        </p>
      </header>

      {sorted.length === 0 ? (
        <p className="py-16 text-center text-muted">
          {isOwner ? "Nothing here yet. Add your first item." : "The list is empty for now."}
        </p>
      ) : (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {sorted.map((item) => (
            <WishCard
              key={item.id}
              item={item}
              owner={isOwner}
              onReserve={(id) => update(id, { status: "mine" })}
              onCancel={(id) => update(id, { status: "available" })}
              onEdit={(it) => setModal({ item: it })}
              onDelete={deleteItem}
              onGift={giftItem}
              onRestore={(id) => update(id, { status: "available" })}
            />
          ))}
        </section>
      )}

      {!isOwner && (
        <footer className="mt-20 text-center">
          <button
            onClick={() => setView("login")}
            className="cursor-pointer text-xs text-muted/70 hover:text-ink"
          >
            Owner login
          </button>
        </footer>
      )}

      {modal && (
        <AddItemModal item={modal.item} onSave={saveItem} onClose={() => setModal(null)} />
      )}
    </main>
  )
}
