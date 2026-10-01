import { useEffect, useRef, useState } from 'react'
import { Heart, Home, Mail, Menu, PackageSearch, Phone, Search, ShoppingCart, User, X } from 'lucide-react'
import { useStore } from '../lib/store'
import { href, navigate } from '../lib/router'
import { api, type Category } from '../lib/api'
import Logo3D from './Logo3D'

const SITE = 'https://spraxe.com'

function useCartBump() {
  const [bump, setBump] = useState(0)
  useEffect(() => {
    const on = () => setBump((b) => b + 1)
    window.addEventListener('cart:bump', on)
    return () => window.removeEventListener('cart:bump', on)
  }, [])
  return bump
}

function Badge({ n, color }: { n: number; color: string }) {
  if (!n) return null
  return (
    <span key={n} className={`absolute -top-1 -right-1 ${color} text-white px-2 py-0 text-[11px] font-semibold rounded-full shadow animate-[cart-bump_400ms_ease-out]`}>
      {n}
    </span>
  )
}

export default function Header() {
  const { count, wishlist } = useStore()
  const bump = useCartBump()
  const [q, setQ] = useState('')
  const [mobileSearch, setMobileSearch] = useState(false)
  const [sidebar, setSidebar] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [cats, setCats] = useState<Category[]>([])
  const last = useRef(0)

  useEffect(() => {
    const on = () => {
      const y = window.scrollY
      setHidden(y > 120 && y > last.current)
      last.current = y
    }
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  useEffect(() => {
    if (sidebar && !cats.length) api.categories().then((c) => setCats(c.filter((x) => !x.parent_id))).catch(() => {})
  }, [sidebar, cats.length])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (q.trim()) navigate(`/products?q=${encodeURIComponent(q.trim())}`)
    setMobileSearch(false)
  }
  const navBtn = 'group relative inline-flex items-center gap-2 h-9 px-3 rounded-xl text-white font-semibold text-sm hover:bg-white/10 transition [perspective:400px]'
  const icon = 'h-5 w-5 transition-transform duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] group-hover:-translate-y-0.5 group-hover:[transform:translateZ(8px)_rotateX(12deg)]'

  return (
    <>
      <div className="bg-[#0F48A2] text-white border-b border-white/10 md:hidden">
        <div className="mx-auto w-full max-w-7xl px-3 py-1.5 text-center text-xs font-semibold tracking-wide">Welcome to Spraxe</div>
      </div>
      <div className="hidden md:block bg-[#0F48A2] text-white border-b border-white/10">
        <div className="mx-auto w-full max-w-7xl px-3 sm:px-4 lg:px-6 py-2 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-semibold tracking-wide">SPRAXE</span>
            <span className="text-white/70 truncate">Cash on Delivery • Fast delivery • Warranty support</span>
          </div>
          <div className="flex items-center gap-4 text-white/80">
            <a href="tel:+8809638371951" className="inline-flex items-center gap-1 hover:text-white transition"><Phone className="h-4 w-4" />09638371951</a>
            <a href="mailto:spraxecare@gmail.com" className="inline-flex items-center gap-1 hover:text-white transition"><Mail className="h-4 w-4" />spraxecare@gmail.com</a>
            <a href={`${SITE}/track-order`} className="hover:text-white transition">Track order</a>
          </div>
        </div>
      </div>

      <header className={`sticky top-0 z-40 border-b border-white/10 bg-[#0F48A2]/95 backdrop-blur transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${hidden && !mobileSearch ? '-translate-y-full' : ''}`}>
        <div className="mx-auto w-full max-w-7xl px-3 sm:px-4 lg:px-6 relative">
          <div className="h-16 md:h-20 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-shrink-0">
              <button onClick={() => setSidebar(true)} className="h-10 w-10 inline-flex items-center justify-center rounded-xl text-white hover:bg-white/10" aria-label="Open categories">
                <Menu className="h-6 w-6" />
              </button>
              <a href={href('/')} className="hidden md:flex" aria-label="Spraxe home"><Logo3D className="h-14 md:h-20" /></a>
            </div>
            <div className="md:hidden absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <a href={href('/')} aria-label="Spraxe home"><Logo3D className="h-14" /></a>
            </div>
            <form onSubmit={submit} className="flex-1 max-w-2xl hidden md:block">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products..." className="w-full pl-10 h-11 rounded-xl bg-white border border-gray-200 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20 text-gray-900 text-sm" />
              </div>
            </form>
            <div className="flex items-center gap-1 flex-shrink-0">
              <a href={href('/wishlist')} className={`${navBtn} hidden md:inline-flex`} aria-label="Wishlist">
                <Heart className={icon} /><span>Wishlist</span><Badge n={wishlist.length} color="bg-blue-900" />
              </a>
              <button onClick={() => setMobileSearch((s) => !s)} className="md:hidden h-10 w-10 inline-flex items-center justify-center rounded-xl text-white hover:bg-white/10" aria-label="Search">
                <Search className="h-5 w-5" />
              </button>
              <a href={href('/cart')} className={`${navBtn} hidden md:inline-flex`} aria-label="Cart">
                <span key={bump} data-cart-target className={bump ? 'cart-bump inline-flex' : 'inline-flex'}><ShoppingCart className={icon} /></span>
                <span>Cart</span><Badge n={count} color="bg-red-600" />
              </a>
              <a href={`${SITE}/dashboard`} className={`${navBtn} hidden md:inline-flex`}><User className={icon} /><span>Account</span></a>
            </div>
          </div>
        </div>
        <div className={`md:hidden absolute left-0 right-0 top-full z-50 px-3 pt-2 pb-3 bg-[#0F48A2] border-b border-white/10 transition-[transform,opacity] duration-200 ${mobileSearch ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'}`}>
          <form onSubmit={submit} className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products..." className="w-full pl-10 h-11 rounded-xl bg-white outline-none text-gray-900 text-sm" />
          </form>
        </div>
      </header>

      {/* Category sidebar */}
      <div className={`fixed inset-0 z-50 transition ${sidebar ? 'visible' : 'invisible'}`}>
        <div onClick={() => setSidebar(false)} className={`absolute inset-0 bg-black/40 transition-opacity ${sidebar ? 'opacity-100' : 'opacity-0'}`} />
        <aside className={`absolute left-0 top-0 h-full w-80 max-w-[85vw] bg-white shadow-xl transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] ${sidebar ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="flex items-center justify-between px-4 h-16 bg-[#0F48A2] text-white">
            <span className="font-extrabold">Categories</span>
            <button onClick={() => setSidebar(false)} aria-label="Close"><X className="h-5 w-5" /></button>
          </div>
          <div className="overflow-y-auto h-[calc(100%-4rem)] py-2">
            {cats.map((c) => (
              <a key={c.id} href={href(`/products?category=${c.id}&name=${encodeURIComponent(c.name)}`)} onClick={() => setSidebar(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-800 hover:bg-gray-50">
                <span className="h-8 w-8 rounded-lg bg-gray-50 border overflow-hidden flex-shrink-0">{c.image_url && <img src={c.image_url} alt="" className="h-full w-full object-contain" />}</span>
                {c.name}
              </a>
            ))}
          </div>
        </aside>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#0F48A2] border-t border-white/10 shadow-[0_-2px_10px_rgba(0,0,0,0.08)]">
        <div className="flex items-center justify-around h-16 px-1 pb-1">
          {[
            { to: '/', label: 'Home', I: Home },
            { to: '/products', label: 'Search', I: Search },
            { to: '/cart', label: 'Cart', I: ShoppingCart, n: count, cart: true },
            { to: '/wishlist', label: 'Wishlist', I: Heart, n: wishlist.length },
          ].map(({ to, label, I, n, cart }) => (
            <a key={label} href={href(to)} className="relative flex flex-col items-center justify-center gap-0.5 flex-1 h-full rounded-lg active:bg-white/10">
              <span key={cart ? bump : 0} data-cart-target={cart ? '' : undefined} className={cart && bump ? 'cart-bump inline-flex' : 'inline-flex'}><I className="h-5 w-5 text-white" /></span>
              <span className="text-[11px] font-medium text-white/90">{label}</span>
              {!!n && <span className="absolute top-0.5 right-1/4 bg-red-600 text-white px-1.5 text-[9px] rounded-full shadow">{n}</span>}
            </a>
          ))}
          <a href={`${SITE}/track-order`} className="flex flex-col items-center justify-center gap-0.5 flex-1 h-full">
            <PackageSearch className="h-5 w-5 text-white" /><span className="text-[11px] font-medium text-white/90">Track</span>
          </a>
        </div>
      </nav>
    </>
  )
}
