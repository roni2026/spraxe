import { useRef } from 'react'
import { Heart, Package, ShoppingCart, TrendingUp } from 'lucide-react'
import { bdt, getPrice, getRetail, parseImages, type Product } from '../lib/api'
import { useStore } from '../lib/store'
import { href } from '../lib/router'
import { flyToCart } from '../lib/flyToCart'

export default function ProductCard({ product, sold }: { product: Product; sold?: number }) {
  const { addItem, wishlist, toggleWishlist, toast } = useStore()
  const imgRef = useRef<HTMLDivElement>(null)
  const imgs = parseImages(product.images)
  const price = getPrice(product)
  const retail = getRetail(product)
  const discountPct = retail > price ? Math.round(((retail - price) / retail) * 100) : 0
  const outOfStock = product.stock_quantity != null && Number(product.stock_quantity) <= 0
  const saved = wishlist.includes(product.id)

  return (
    <div className="group h-full overflow-hidden rounded-xl md:rounded-2xl border border-gray-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg flex flex-col">
      <a ref={imgRef as any} href={href(`/products/${product.slug}`)} className="relative aspect-square bg-gray-50 overflow-hidden block">
        {imgs[0] ? (
          <img src={imgs[0]} alt={product.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="w-full h-full flex items-center justify-center"><Package className="w-10 h-10 text-gray-300" /></div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
        {!!sold && sold > 0 && (
          <span className="absolute top-2 left-2 inline-flex items-center rounded-md bg-black/80 text-white text-[11px] font-semibold px-2 py-0.5"><TrendingUp className="w-3 h-3 mr-1" />Sold {sold}</span>
        )}
        {discountPct > 0 && <span className="absolute top-2 right-2 rounded-md bg-emerald-600 text-white text-[11px] font-semibold px-2 py-0.5">{discountPct}% OFF</span>}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            toggleWishlist(product.id)
            toast(saved ? 'Removed' : 'Saved', saved ? 'Removed from wishlist.' : 'Added to wishlist.')
          }}
          className="absolute bottom-2 right-2 z-10 rounded-full bg-white/90 p-1.5 md:p-2 shadow-sm border border-white/40 hover:bg-white"
          aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
        >
          <Heart className={`h-4 w-4 ${saved ? 'fill-red-500 text-red-500' : 'text-gray-800'}`} />
        </button>
        {!outOfStock && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              addItem(product)
              flyToCart(imgRef.current, imgs[0])
            }}
            className="absolute bottom-2 left-2 z-10 rounded-full bg-blue-900 text-white p-1.5 md:p-2 shadow-sm md:opacity-0 md:translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition hover:bg-blue-800"
            aria-label="Add to cart"
          >
            <ShoppingCart className="h-4 w-4" />
          </button>
        )}
        {outOfStock && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center"><span className="rounded-md bg-gray-900 text-white text-xs font-semibold px-2 py-0.5">Out of stock</span></div>
        )}
      </a>
      <div className="p-2 sm:p-2.5 md:p-4 flex flex-col flex-1 gap-1 md:gap-2">
        <a href={href(`/products/${product.slug}`)}>
          <h3 className="text-[11px] sm:text-[13px] md:text-[15px] font-semibold text-gray-900 line-clamp-2 min-h-[2.1rem] sm:min-h-[2.35rem] leading-snug transition group-hover:text-blue-900">{product.name}</h3>
        </a>
        <div className="mt-auto flex items-baseline gap-2">
          <p className="text-[13px] sm:text-[15px] md:text-lg font-extrabold text-blue-900">{bdt(price)}</p>
          {discountPct > 0 && <p className="text-xs text-gray-500 line-through">{bdt(retail)}</p>}
        </div>
      </div>
    </div>
  )
}

export const GRID = 'grid grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2 md:gap-3'
export function GridSkeleton({ n = 8 }: { n?: number }) {
  return (
    <div className={GRID}>
      {Array.from({ length: n }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-gray-100 overflow-hidden">
          <div className="aspect-square bg-gray-100 animate-pulse" />
          <div className="p-3 space-y-2"><div className="h-3 bg-gray-100 rounded animate-pulse" /><div className="h-3 w-1/2 bg-gray-100 rounded animate-pulse" /></div>
        </div>
      ))}
    </div>
  )
}
