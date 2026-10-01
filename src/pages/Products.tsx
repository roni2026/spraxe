import { useEffect, useState } from 'react'
import { api, type Product } from '../lib/api'
import ProductCard, { GRID, GridSkeleton } from '../components/ProductCard'
import { useStore } from '../lib/store'

export default function Products({ params, wishlistOnly }: { params: URLSearchParams; wishlistOnly?: boolean }) {
  const { wishlist } = useStore()
  const q = params.get('q') || ''
  const cat = params.get('category') || ''
  const [items, setItems] = useState<Product[] | null>(null)
  const [stock, setStock] = useState(false)
  useEffect(() => {
    setItems(null)
    const req = q ? api.search(q) : cat ? api.byCategory(cat, 60) : api.all()
    req.then(setItems).catch(() => setItems([]))
  }, [q, cat])
  let list = items ?? []
  if (wishlistOnly) list = list.filter((p) => wishlist.includes(p.id))
  if (stock) list = list.filter((p) => p.stock_quantity == null || p.stock_quantity > 0)
  const title = wishlistOnly ? 'Wishlist' : q ? `Results for “${q}”` : params.get('name') || 'All Products'
  return (
    <div className="w-full max-w-7xl mx-auto px-3 md:px-4 py-6 md:py-10 flex-1">
      <div className="flex items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="font-heading text-xl md:text-3xl font-bold tracking-tight text-gray-900">{title}</h1>
          {items && <p className="text-xs md:text-sm text-gray-500 mt-1">{list.length} products</p>}
        </div>
        <label className="inline-flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={stock} onChange={(e) => setStock(e.target.checked)} className="accent-blue-900" />In stock only</label>
      </div>
      {!items ? <GridSkeleton n={12} /> : list.length ? <div className={GRID}>{list.map((p) => <ProductCard key={p.id} product={p} />)}</div> : <p className="py-16 text-center text-gray-500">{wishlistOnly ? 'Your wishlist is empty.' : 'No products found.'}</p>}
    </div>
  )
}
