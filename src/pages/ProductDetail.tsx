import { useEffect, useRef, useState } from 'react'
import { Heart, Minus, Package, Plus, ShoppingCart } from 'lucide-react'
import { api, bdt, getPrice, getRetail, parseImages, type Product } from '../lib/api'
import { useStore } from '../lib/store'
import { navigate } from '../lib/router'
import { flyToCart } from '../lib/flyToCart'

export default function ProductDetail({ slug }: { slug: string }) {
  const { addItem, wishlist, toggleWishlist } = useStore()
  const [p, setP] = useState<Product | null | undefined>(undefined)
  const [img, setImg] = useState(0)
  const [qty, setQty] = useState(1)
  const imgRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    api.bySlug(slug).then(setP).catch(() => setP(null))
  }, [slug])
  if (p === undefined) return <div className="max-w-7xl mx-auto w-full px-4 py-10 flex-1"><div className="aspect-square max-w-md rounded-2xl bg-gray-100 animate-pulse" /></div>
  if (!p) return <div className="flex-1 py-24 text-center text-gray-500">Product not found.</div>
  const imgs = parseImages(p.images)
  const price = getPrice(p)
  const retail = getRetail(p)
  const out = p.stock_quantity != null && p.stock_quantity <= 0
  const add = () => {
    addItem(p, qty)
    flyToCart(imgRef.current, imgs[img])
  }
  return (
    <div className="max-w-7xl mx-auto w-full px-3 md:px-4 py-6 md:py-10 flex-1 grid md:grid-cols-2 gap-6 md:gap-10">
      <div>
        <div ref={imgRef} className="relative aspect-square rounded-2xl border bg-gray-50 overflow-hidden">
          {imgs[img] ? <img src={imgs[img]} alt={p.name} className="h-full w-full object-cover" /> : <Package className="m-auto h-16 w-16 text-gray-300" />}
        </div>
        {imgs.length > 1 && (
          <div className="mt-3 flex gap-2">
            {imgs.map((s, i) => (
              <button key={s} onClick={() => setImg(i)} className={`h-16 w-16 rounded-lg border overflow-hidden ${i === img ? 'border-blue-900 ring-2 ring-blue-900/10' : ''}`}><img src={s} alt="" className="h-full w-full object-cover" /></button>
            ))}
          </div>
        )}
      </div>
      <div>
        <h1 className="text-xl md:text-3xl font-bold text-gray-900">{p.name}</h1>
        <div className="mt-3 flex items-baseline gap-3">
          <span className="text-2xl md:text-3xl font-extrabold text-blue-900">{bdt(price)}</span>
          {retail > price && <span className="text-gray-500 line-through">{bdt(retail)}</span>}
        </div>
        <div className={`mt-2 text-sm font-medium ${out ? 'text-red-600' : 'text-emerald-700'}`}>{out ? 'Out of stock' : 'In stock'}</div>
        <div className="mt-6 flex items-center gap-3">
          <div className="inline-flex items-center rounded-lg border overflow-hidden">
            <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="h-11 w-11 flex items-center justify-center hover:bg-gray-50" aria-label="Decrease"><Minus className="h-4 w-4" /></button>
            <span className="w-12 text-center font-semibold tabular-nums">{qty}</span>
            <button onClick={() => setQty((q) => q + 1)} className="h-11 w-11 flex items-center justify-center hover:bg-gray-50" aria-label="Increase"><Plus className="h-4 w-4" /></button>
          </div>
          <button onClick={() => toggleWishlist(p.id)} className="h-11 w-11 rounded-lg border flex items-center justify-center hover:bg-gray-50" aria-label="Wishlist"><Heart className={`h-5 w-5 ${wishlist.includes(p.id) ? 'fill-red-500 text-red-500' : ''}`} /></button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 max-w-md">
          <button disabled={out} onClick={add} className="h-12 rounded-xl border-2 border-blue-900 text-blue-900 font-semibold inline-flex items-center justify-center gap-2 hover:bg-blue-50 disabled:opacity-50"><ShoppingCart className="h-4 w-4" />Add to Cart</button>
          <button disabled={out} onClick={() => { addItem(p, qty); navigate('/cart') }} className="h-12 rounded-xl bg-blue-900 hover:bg-blue-800 text-white font-semibold disabled:opacity-50">Buy Now</button>
        </div>
        {p.description && <div className="mt-8 prose prose-sm max-w-none text-gray-700 text-sm leading-relaxed [&_img]:max-w-full" dangerouslySetInnerHTML={{ __html: p.description }} />}
      </div>
    </div>
  )
}
