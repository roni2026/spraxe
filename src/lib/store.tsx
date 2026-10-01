import { createContext, useCallback, useContext, useEffect, useMemo, useState, type Context, type ReactNode } from 'react'
import { getPrice, parseImages, type Product } from './api'

export type CartItem = { id: string; quantity: number; product: { id: string; name: string; slug: string; price: number; images: string[] } }

type Store = {
  items: CartItem[]
  count: number
  subtotal: number
  addItem: (p: Product, qty?: number) => void
  updateQuantity: (id: string, qty: number) => void
  removeItem: (id: string) => void
  wishlist: string[]
  toggleWishlist: (id: string) => void
  toast: (title: string, description?: string) => void
  toasts: { id: number; title: string; description?: string }[]
}
// Keep one context identity across Vite hot updates so providers and consumers
// cannot temporarily reference different context instances.
const storeGlobal = globalThis as typeof globalThis & { __spraxeStoreContext?: Context<Store | null> }
const Ctx = storeGlobal.__spraxeStoreContext ?? (storeGlobal.__spraxeStoreContext = createContext<Store | null>(null))

function load<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || '') as T
  } catch {
    return fallback
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => load('spraxe_cart', []))
  const [wishlist, setWishlist] = useState<string[]>(() => load('spraxe_wishlist', []))
  const [toasts, setToasts] = useState<Store['toasts']>([])

  useEffect(() => localStorage.setItem('spraxe_cart', JSON.stringify(items)), [items])
  useEffect(() => localStorage.setItem('spraxe_wishlist', JSON.stringify(wishlist)), [wishlist])

  const toast = useCallback((title: string, description?: string) => {
    const id = Date.now() + Math.random()
    setToasts((t) => [...t, { id, title, description }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600)
  }, [])

  const addItem = useCallback((p: Product, qty = 1) => {
    setItems((prev) => {
      const hit = prev.find((i) => i.product.id === p.id)
      if (hit) return prev.map((i) => (i === hit ? { ...i, quantity: i.quantity + qty } : i))
      return [...prev, { id: p.id, quantity: qty, product: { id: p.id, name: p.name, slug: p.slug, price: getPrice(p), images: parseImages(p.images) } }]
    })
  }, [])

  const value = useMemo<Store>(
    () => ({
      items,
      count: items.reduce((s, i) => s + i.quantity, 0),
      subtotal: items.reduce((s, i) => s + i.product.price * i.quantity, 0),
      addItem,
      updateQuantity: (id, qty) => setItems((p) => p.map((i) => (i.id === id ? { ...i, quantity: Math.max(1, qty) } : i))),
      removeItem: (id) => setItems((p) => p.filter((i) => i.id !== id)),
      wishlist,
      toggleWishlist: (id) => setWishlist((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id])),
      toast,
      toasts,
    }),
    [items, wishlist, toasts, addItem, toast],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useStore() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useStore outside provider')
  return c
}
