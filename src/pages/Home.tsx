import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronLeft, ChevronRight, Package } from 'lucide-react'
import { api, TARGET_CATEGORIES, type Category, type Product } from '../lib/api'
import { href } from '../lib/router'
import ProductCard, { GRID, GridSkeleton } from '../components/ProductCard'
import Showcase3D from '../three/Showcase3D'

function HeroBanner({ images }: { images: any[] }) {
  const [i, setI] = useState(0)
  const mobile = typeof window !== 'undefined' && window.innerWidth < 768
  useEffect(() => {
    if (images.length < 2) return
    const t = setInterval(() => setI((x) => (x + 1) % images.length), 5000)
    return () => clearInterval(t)
  }, [images.length])
  return (
    <section className="pt-4 pb-4 md:pt-7 md:pb-6">
      <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
        <div className="relative overflow-hidden rounded-2xl border bg-white shadow-sm h-[220px] md:h-[380px] bg-gray-100">
          {!images.length && <div className="absolute inset-0 animate-pulse bg-gray-100" />}
          <div className="flex h-full transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)]" style={{ transform: `translateX(-${i * 100}%)` }}>
            {images.map((img, k) => {
              const src = (mobile && img.mobile_image_url) || img.image_url
              return (
                <a key={img.id} href={img.link_url || undefined} className="relative h-full w-full flex-shrink-0">
                  <img src={src} alt={img.title || 'Featured'} loading={k ? 'lazy' : 'eager'} className="absolute inset-0 h-full w-full object-cover" draggable={false} />
                </a>
              )
            })}
          </div>
          {images.length > 1 && (
            <>
              <button onClick={() => setI((i - 1 + images.length) % images.length)} className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-white/90 hover:bg-white border border-gray-200 shadow-sm" aria-label="Previous"><ChevronLeft className="h-4 w-4" /></button>
              <button onClick={() => setI((i + 1) % images.length)} className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 items-center justify-center rounded-full bg-white/90 hover:bg-white border border-gray-200 shadow-sm" aria-label="Next"><ChevronRight className="h-4 w-4" /></button>
              <div className="hidden md:flex absolute bottom-3 left-0 right-0 justify-center gap-1.5">
                {images.map((_, k) => (
                  <button key={k} onClick={() => setI(k)} className={`h-1.5 rounded-full transition-all ${i === k ? 'w-6 bg-blue-900' : 'w-1.5 bg-white/70'}`} aria-label={`Go to slide ${k + 1}`} />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function Shelf({ title, sub, children, glow }: { title: string; sub: string; children: ReactNode; glow: string }) {
  return (
    <section className="relative py-7 md:py-12">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className={`absolute -top-24 right-[-6rem] h-80 w-80 rounded-full ${glow} blur-3xl`} />
        <div className="absolute -bottom-28 left-[-7rem] h-96 w-96 rounded-full bg-blue-200/20 blur-3xl" />
      </div>
      <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
        <div className="rounded-3xl p-[3px] bg-gradient-to-r from-white/60 via-blue-200/60 to-white/60 shadow-[0_20px_70px_-45px_rgba(15,23,42,0.5)]">
          <div className="rounded-[22px] bg-white border border-white/60 px-3 py-4 md:px-6 md:py-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-heading text-base md:text-2xl font-bold tracking-tight text-gray-900">{title}</h2>
                <p className="text-xs md:text-sm text-gray-600">{sub}</p>
              </div>
              <a href={href('/products')} className="inline-flex items-center h-7 md:h-8 px-3 rounded-md border text-[11px] md:text-xs font-medium hover:bg-gray-50">View All</a>
            </div>
            {children}
          </div>
        </div>
      </div>
    </section>
  )
}

export default function Home() {
  const [featuredImages, setFeaturedImages] = useState<any[]>([])
  const [cats, setCats] = useState<Category[]>([])
  const [featured, setFeatured] = useState<Product[] | null>(null)
  const [newArrivals, setNew] = useState<Product[] | null>(null)
  const [best, setBest] = useState<Product[] | null>(null)
  const [expanded, setExpanded] = useState<Category | null>(null)
  const [expandedItems, setExpandedItems] = useState<Product[] | null>(null)

  useEffect(() => {
    api.featuredImages().then((r) => setFeaturedImages(r.filter((x) => !x.placement || x.placement === 'hero'))).catch(() => {})
    api.categories().then(setCats).catch(() => {})
    api.featured().then(setFeatured).catch(() => setFeatured([]))
    api.newArrivals().then(setNew).catch(() => setNew([]))
    api.bestSellers().then(setBest).catch(() => setBest([]))
  }, [])

  const categories = useMemo(() => {
    const order = new Map(TARGET_CATEGORIES.map((n, i) => [n.toLowerCase(), i]))
    return cats.filter((c) => order.has(c.name.toLowerCase())).sort((a, b) => order.get(a.name.toLowerCase())! - order.get(b.name.toLowerCase())!)
  }, [cats])

  const openCategory = (c: Category) => {
    if (expanded?.id === c.id) return setExpanded(null)
    setExpanded(c)
    setExpandedItems(null)
    api.byCategory(c.id).then(setExpandedItems).catch(() => setExpandedItems([]))
    setTimeout(() => document.getElementById('expanded-category')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60)
  }

  return (
    <>
      <HeroBanner images={featuredImages} />
      <Showcase3D />

      <section className="py-5 md:py-8 bg-gray-50/70 border-y border-gray-100">
        <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
          <div className="flex items-end justify-between gap-3 mb-4 md:mb-5">
            <div>
              <h2 className="font-heading text-base md:text-2xl font-bold tracking-tight text-gray-900">Shop by Category</h2>
              <p className="mt-0.5 text-xs md:text-sm text-gray-500">Browse our most popular collections</p>
            </div>
            <a href={href('/products')} className="inline-flex items-center gap-0.5 text-xs md:text-sm font-semibold text-blue-900 hover:text-blue-700">See all <ChevronRight className="h-4 w-4" /></a>
          </div>
          <div className="flex md:grid md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8 gap-2.5 md:gap-3 overflow-x-auto no-scrollbar -mx-3 px-3 md:mx-0 md:px-0">
            {(categories.length ? categories : Array.from({ length: 8 }).map(() => null)).map((c, k) =>
              c ? (
                <button key={c.id} onClick={() => openCategory(c)} className="group w-[4.75rem] md:w-auto shrink-0 text-center [perspective:500px]">
                  <div className={`relative mx-auto flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border bg-white p-2.5 md:p-3 transition duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-hover:[transform:rotateX(8deg)_translateZ(10px)] ${expanded?.id === c.id ? 'border-blue-900 shadow-md ring-2 ring-blue-900/10' : 'border-gray-200 shadow-sm group-hover:border-blue-300 group-hover:shadow-lg'}`}>
                    {c.image_url ? <img src={c.image_url} alt={c.name} loading="lazy" className="h-full w-full object-contain" /> : <Package className="h-7 w-7 text-gray-300" />}
                  </div>
                  <span className={`mt-1.5 block text-[11px] md:text-xs font-medium leading-tight line-clamp-2 min-h-[2.4em] ${expanded?.id === c.id ? 'text-blue-900' : 'text-gray-800'}`}>{c.name}</span>
                </button>
              ) : (
                <div key={k} className="w-[4.75rem] md:w-auto shrink-0 rounded-2xl border border-gray-100 bg-white p-2"><div className="aspect-square rounded-xl bg-gray-100 animate-pulse" /></div>
              ),
            )}
          </div>
        </div>
      </section>

      {expanded && (
        <section id="expanded-category" className="bg-white border-b border-gray-100 scroll-mt-24">
          <div className="w-full max-w-7xl mx-auto px-3 md:px-4 py-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl md:text-2xl font-bold text-gray-900">{expanded.name}</h3>
              <a href={href(`/products?category=${expanded.id}&name=${encodeURIComponent(expanded.name)}`)} className="text-sm font-semibold text-blue-900">See all</a>
            </div>
            {!expandedItems ? <GridSkeleton n={6} /> : expandedItems.length ? <div className={GRID}>{expandedItems.map((p) => <ProductCard key={p.id} product={p} />)}</div> : <p className="text-sm text-gray-500">No products in this category yet.</p>}
          </div>
        </section>
      )}

      <Shelf title="New Arrivals" sub="Freshly added products" glow="bg-emerald-200/20">
        {!newArrivals ? <GridSkeleton /> : <div className={GRID}>{newArrivals.map((p) => <ProductCard key={p.id} product={p} />)}</div>}
      </Shelf>
      <Shelf title="Best Sellers" sub="Most loved by our customers" glow="bg-amber-200/20">
        {!best ? <GridSkeleton /> : <div className={GRID}>{best.map((p) => <ProductCard key={p.id} product={p} sold={p.total_sales ?? 0} />)}</div>}
      </Shelf>
      <Shelf title="Featured Products" sub="Hand-picked for you" glow="bg-blue-200/20">
        {!featured ? <GridSkeleton /> : featured.length ? <div className={GRID}>{featured.map((p) => <ProductCard key={p.id} product={p} />)}</div> : (
          <div className="text-center py-10"><Package className="w-12 h-12 text-gray-300 mx-auto" /><h3 className="text-xl font-semibold text-gray-900 mt-2">No Products Yet</h3></div>
        )}
      </Shelf>
    </>
  )
}
