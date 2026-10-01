// Public read-only access to the live Spraxe catalog (same anon key the storefront ships to browsers).
const URL_BASE = 'https://kybgrsqqvejbvjediowo.supabase.co/rest/v1'
const ANON =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt5Ymdyc3FxdmVqYnZqZWRpb3dvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQyOTI2NTYsImV4cCI6MjA3OTg2ODY1Nn0.S84KlGfH1zrJNASh4EJ9KqSt0Q4UCv6nyiSKVzP2sy8'

export type Product = {
  id: string
  name: string
  slug: string
  category_id: string | null
  price: number
  base_price?: number | null
  retail_price?: number | null
  images: string[] | string | null
  stock_quantity: number | null
  description?: string | null
  total_sales?: number | null
}
export type Category = { id: string; name: string; slug: string; image_url: string | null; parent_id: string | null }

const FIELDS = 'id,name,slug,category_id,price,base_price,retail_price,images,stock_quantity,total_sales'

async function q<T>(path: string): Promise<T> {
  const res = await fetch(`${URL_BASE}/${path}`, { headers: { apikey: ANON, Authorization: `Bearer ${ANON}` } })
  if (!res.ok) throw new Error(`Request failed: ${res.status}`)
  return res.json()
}

const base = `products?select=${FIELDS}&is_active=eq.true&color_name=is.null`
export const api = {
  featured: () => q<Product[]>(`${base}&is_featured=eq.true&limit=12`),
  newArrivals: () => q<Product[]>(`${base}&order=created_at.desc&limit=16`),
  bestSellers: () => q<Product[]>(`${base}&order=total_sales.desc.nullslast&limit=12`),
  categories: () => q<Category[]>('categories?select=id,name,slug,parent_id,image_url,sort_order&is_active=eq.true&limit=200'),
  featuredImages: () => q<any[]>('featured_images?select=*&is_active=eq.true&order=sort_order.asc'),
  byCategory: (id: string, limit = 24) => q<Product[]>(`${base}&category_id=eq.${id}&limit=${limit}`),
  search: (term: string) => q<Product[]>(`${base}&name=ilike.*${encodeURIComponent(term)}*&limit=40`),
  all: () => q<Product[]>(`${base}&order=created_at.desc&limit=60`),
  bySlug: (slug: string) =>
    q<Product[]>(`products?select=${FIELDS},description&slug=eq.${encodeURIComponent(slug)}&limit=1`).then((r) => r[0] ?? null),
}

export const TARGET_CATEGORIES = [
  'Women’s Fashion', 'Man’s Fashion', 'Laptop & Computer Accessories', 'Gadgets', 'Headphone',
  'Watches', 'CCTV Camera', 'Home Appliances', 'Home Electronics', 'Home Decor & Textile',
]

export function parseImages(v: Product['images']): string[] {
  if (!v) return []
  if (Array.isArray(v)) return v
  try {
    const p = JSON.parse(v)
    return Array.isArray(p) ? p : [String(v)]
  } catch {
    return [String(v)]
  }
}
export const getPrice = (p: Product) => Number(p.price ?? p.base_price ?? 0)
export const getRetail = (p: Product) => Number(p.retail_price ?? 0)
export const bdt = (n: number) => `৳${Math.round(n || 0).toLocaleString('en-BD')}`
