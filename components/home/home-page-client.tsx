
'use client';

import { warmGalleryImage } from '@/lib/cloudinary/url';
import { useLocale } from '@/components/locale-provider';

import { Spotlight, ShoppingLinks, StockAlerts } from './shopping-tools';
import { sectionOrder, type Snapshot } from './storefront';
import { titleBrand } from '@/lib/catalog-brands';
import { categorySlug } from '@/lib/seo/categories';
import { Suspense, memo, useEffect, useMemo, useState, useCallback, useRef, ReactNode } from 'react';
import Link from 'next/link';
import categoryIcons from './category-icons.json';
import { rememberPreview } from '@/lib/gallery-preview';
import { SafeImage } from '@/components/ui/safe-image';


const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const FEATURE_IMAGE_BUCKETS = ['feature-image', 'featured-image'];

/**
 * Resolve image urls coming from the DB/admin panel.
 * Supports:
 * - full http(s) urls
 * - protocol-relative urls (//cdn...)
 * - Supabase Storage object keys/paths (e.g. "folder/file.jpg" or "feature-image/folder/file.jpg")
 * - Supabase storage urls without host (e.g. "/storage/v1/object/public/...")
 */
function resolvePublicImageUrl(raw?: unknown): string {
  if (raw == null) return '';

  if (Array.isArray(raw)) {
    for (const entry of raw) {
      const candidate = resolvePublicImageUrl(entry);
      if (candidate) return candidate;
    }
    return '';
  }

  if (typeof raw === 'object') {
    const record = raw as Record<string, unknown>;
    const objectCandidates = [
      record.url,
      record.publicUrl,
      record.public_url,
      record.path,
      record.key,
      record.src,
      record.image_url,
      record.imageUrl,
    ];

    for (const candidate of objectCandidates) {
      const resolved = resolvePublicImageUrl(candidate);
      if (resolved) return resolved;
    }
    return '';
  }

  const s = String(raw ?? '').trim();
  if (!s) return '';

  // Absolute / protocol-relative
  if (s.startsWith('http://') || s.startsWith('https://')) return s;
  if (s.startsWith('//')) return `https:${s}`;

  // Data/blob
  if (s.startsWith('data:') || s.startsWith('blob:')) return s;

  // Absolute path
  if (s.startsWith('/')) {
    // If this is a supabase storage path without host, attach the host
    if (SUPABASE_URL && s.startsWith('/storage/v1/object/')) return `${SUPABASE_URL}${s}`;
    return s;
  }

  // Supabase storage path without leading slash
  if (SUPABASE_URL && s.startsWith('storage/v1/object/')) return `${SUPABASE_URL}/${s}`;

  // Treat as a Supabase Storage object key/path
  if (SUPABASE_URL) {
    const matchedBucket = FEATURE_IMAGE_BUCKETS.find((bucket) => s.startsWith(`${bucket}/`));
    const key = matchedBucket ? s.slice(matchedBucket.length + 1) : s;
    const bucket = matchedBucket ?? FEATURE_IMAGE_BUCKETS[0];

    return `${SUPABASE_URL}/storage/v1/object/public/${bucket}/${key}`;
  }

  // Fallback: return as-is
  return s;
}

function getFeaturedImageSrc(img: any, isMobile: boolean): string {
  const raw = isMobile
    ? (img?.mobile_image_url ??
        img?.mobileImageUrl ??
        img?.mobile_image ??
        img?.mobileImage ??
        img?.image_url ??
        img?.imageUrl ??
        img?.desktop_image_url ??
        img?.desktopImageUrl)
    : (img?.image_url ??
        img?.imageUrl ??
        img?.desktop_image_url ??
        img?.desktopImageUrl ??
        img?.mobile_image_url ??
        img?.mobileImageUrl ??
        img?.mobile_image ??
        img?.mobileImage);

  const resolved = resolvePublicImageUrl(String(raw || ''));
  if (resolved) return resolved;

  const fallbackCandidates = [
    img?.image,
    img?.image_path,
    img?.path,
    img?.url,
    img?.file_url,
    img?.file_path,
    img?.public_url,
  ];

  for (const candidate of fallbackCandidates) {
    const fallback = resolvePublicImageUrl(String(candidate || ''));
    if (fallback) return fallback;
  }

  return '';
}
// Trust badges are intentionally not shown on the homepage.
import { useWishlist } from '@/lib/wishlist/wishlist-context';
import { Product, Category } from '@/lib/supabase/types';
import { dedupeByColorGroup } from '@/lib/utils/product-dedupe';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { Package, ChevronRight, Sparkles, TrendingUp, Heart, X } from 'lucide-react';
// 1) DEFINE MAIN CATEGORIES TO SHOW
const TARGET_CATEGORIES = [
  "Women’s Fashion",
  "Man’s Fashion",
  "Laptop & Computer Accessories",
  "Gadgets",
  "Headphone",
  "Watches",
  "CCTV Camera",
  "Home Appliances",
  "Home Electronics",
  "Home Decor & Textile",
];

function parseImages(images: any): string[] {
  if (!images) return [];
  if (Array.isArray(images)) return images.filter(Boolean);
  if (typeof images === 'string') {
    const s = images.trim();
    if (s.startsWith('[')) {
      try {
        const arr = JSON.parse(s);
        if (Array.isArray(arr)) return arr.filter(Boolean);
      } catch {}
    }
  }
  return [];
}

function getPrice(p: any): number {
  const v = Number(p?.price ?? p?.retail_price ?? p?.base_price ?? 0);
  return Number.isFinite(v) ? v : 0;
}

function getRetail(p: any): number {
  const v = Number(p?.retail_price ?? 0);
  return Number.isFinite(v) ? v : 0;
}

const amount = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 });
function moneyBDT(n: number) {
  return '৳' + amount.format(n || 0);
}

// Keep one set of product links for all screen sizes. The browser handles
// horizontal scrolling and snap points without measuring every product.
function ProductRail({ children, grid = false }: { children: ReactNode[]; grid?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  function move(direction: number) {
    const el = track.current;
    if (!el) return;
    const end = el.scrollWidth - el.clientWidth;
    const left = direction > 0 && el.scrollLeft >= end - 2 ? 0 :
      direction < 0 && el.scrollLeft < 2 ? end : el.scrollLeft + direction * el.clientWidth;
    el.scrollTo({ left, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  return <div className="relative">
    <div ref={track} className={`grid grid-flow-col grid-rows-2 auto-cols-[calc((100%_-_1rem)/3)] gap-2 overflow-x-auto snap-x snap-mandatory py-1 [scrollbar-width:none] md:gap-3 md:grid-rows-1 ${grid
      ? 'md:grid-flow-row md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 md:overflow-visible'
      : 'md:auto-cols-[30%] lg:auto-cols-[20%] xl:auto-cols-[16%] 2xl:auto-cols-[14%]'}`}>
      {children.map((card, i) => <div className="min-w-0 snap-start" key={i}>{card}</div>)}
    </div>
    {[-1,1].map(direction => <button key={direction} type="button"
      aria-label={direction < 0 ? 'Previous products' : 'Next products'}
      onClick={() => move(direction)}
      className={`absolute top-1/2 z-10 -translate-y-1/2 items-center justify-center rounded-full border bg-white p-2 text-slate-900 shadow-sm ${direction < 0 ? '-left-2 rotate-180' : '-right-2'} ${children.length > 6 ? 'flex' : 'hidden'} ${grid ? 'md:hidden' : children.length > 3 ? 'md:flex' : 'md:hidden'}`}>
      <ChevronRight className="h-5 w-5" />
    </button>)}
  </div>;
}

type HomePageClientProps = {
  snapshot?: Snapshot;
  initialProducts?: Product[];
  initialNewArrivals?: Product[];
  initialBestSellers?: Product[];
  initialBestSellerSoldMap?: Record<string, number>;
  initialCategories?: Category[];
  initialFeaturedImages?: any[];
  initialHomeMidBanner?: any;
};

export default function HomePageClient({
  snapshot = {},
  initialProducts = [],
  initialNewArrivals = [],
  initialBestSellers = [],
  initialBestSellerSoldMap = {},
  initialCategories = [],
  initialFeaturedImages = [],
  initialHomeMidBanner = null,
}: HomePageClientProps) {
  const { t } = useLocale();

  const expandedSectionRef = useRef<HTMLDivElement | null>(null);

  const expandedReqRef = useRef(0);
  const hasInitial =
    (initialProducts?.length || 0) > 0 ||
    (initialNewArrivals?.length || 0) > 0 ||
    (initialBestSellers?.length || 0) > 0 ||
    (initialCategories?.length || 0) > 0 ||
    (initialFeaturedImages?.length || 0) > 0 ||
    !!initialHomeMidBanner;

  const [products, setProducts] = useState<Product[]>(() => dedupeByColorGroup(initialProducts as any) as any);
  const [newArrivals, setNewArrivals] = useState<Product[]>(() => dedupeByColorGroup(initialNewArrivals as any) as any);
  const [bestSellers, setBestSellers] = useState<Product[]>(() => dedupeByColorGroup(initialBestSellers as any) as any);
  const [bestSellerSoldMap, setBestSellerSoldMap] = useState<Record<string, number>>(
    initialBestSellerSoldMap
  );
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [featuredImages, setFeaturedImages] = useState<any[]>(initialFeaturedImages);
  const [homeMidBanner, setHomeMidBanner] = useState<any>(initialHomeMidBanner);
  const [loading, setLoading] = useState(!hasInitial);

  // Featured images can be used in multiple homepage sections.
  // - placement = 'hero' (or missing) is the main hero slider
  // - placement = 'info_carousel' is the carousel embedded in the info paragraph section
  const heroFeaturedImages = useMemo(
    () => (featuredImages || []).filter((img: any) => !img?.placement || img.placement === 'hero'),
    [featuredImages]
  );

  const infoCarouselImages = useMemo(
    () => (featuredImages || []).filter((img: any) => img?.placement === 'info_carousel'),
    [featuredImages]
  );

  // Recently viewed (client-only)
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);
  const [recentlyViewedLoading, setRecentlyViewedLoading] = useState(false);

  const loadRecentlyViewed = useCallback(async () => {
    try {
      const raw = window.localStorage.getItem('recently_viewed_product_ids');
      const ids = raw ? (JSON.parse(raw) as unknown) : [];
      const list = Array.isArray(ids)
        ? ids
            .map((x) => String(x || '').trim())
            .filter(Boolean)
            .slice(0, 12)
        : [];

      if (list.length === 0) {
        setRecentlyViewed(prev => prev.length ? [] : prev);
        return;
      }

      setRecentlyViewedLoading(true);
      // The recently viewed list stores group ids (color_group_id) when available.
      // For backward compatibility, it may contain product ids too.
      const { supabase } = await import('@/lib/supabase/client');
      const baseQuery = () => supabase
        .from('products')
        .select(
          'id,name,slug,category_id,price,base_price,retail_price,images,stock_quantity,is_featured,total_sales,color_group_id,color_name,color_hex'
        )
        .eq('is_active', true)
        .eq('approval_status', 'approved')
        .limit(24);

      const [{ data: byId, error: err1 }, { data: byGroup, error: err2 }] = await Promise.all([
        baseQuery().in('id', list),
        baseQuery().in('color_group_id', list).is('color_name', null),
      ]);
      if (err1) throw err1;
      if (err2) throw err2;

      const idMap = new Map((byId || []).map((p: any) => [p.id, p]));
      const groupMap = new Map((byGroup || []).map((p: any) => [String((p as any).color_group_id || p.id), p]));
      const ordered = list.map((k) => idMap.get(k) || groupMap.get(k)).filter(Boolean);
      setRecentlyViewed(ordered as any);
    } catch {
      // ignore (supabase may not be configured during local dev)
      setRecentlyViewed([]);
    } finally {
      setRecentlyViewedLoading(false);
    }
  }, []);

  // Homepage expandable category section (#12)
  const [expandedCategory, setExpandedCategory] = useState<Category | null>(null);
  const [expandedProducts, setExpandedProducts] = useState<any[]>([]);
  const [expandedBrand, setExpandedBrand] = useState<string>('All brand');
  const [expandedLoading, setExpandedLoading] = useState(false);

  // Fallback client fetch (only if server didn't provide initial props)
  useEffect(() => {
    if (hasInitial) return;
    const fetchData = async () => {
      const { supabase } = await import('@/lib/supabase/client');
      setLoading(true);

      // Fetch: Featured products, Categories, Featured images
      const [productsRes, categoriesRes, featuredRes, newArrivalsRes, bannerRes] = await Promise.all([
        supabase
          .from('products')
          .select('id,name,slug,category_id,price,base_price,retail_price,images,stock_quantity,is_featured,total_sales,color_group_id,color_name,color_hex')
          .eq('is_active', true)
      .is('color_name', null)
          .eq('is_featured', true)
          .limit(12),

        supabase
          .from('categories')
          .select('id,name,slug,parent_id,image_url,sort_order,is_active')
          .eq('is_active', true)
          .limit(200),

        supabase
          .from('featured_images')
          .select('*')
          .eq('is_active', true)
          .order('sort_order', { ascending: true }),

        supabase
          .from('products')
          .select(
            'id,name,slug,category_id,price,base_price,retail_price,images,stock_quantity,is_featured,total_sales,color_group_id,color_name,color_hex,created_at'
          )
          .eq('is_active', true)
      .is('color_name', null)
          .order('created_at', { ascending: false })
          .limit(16),

        supabase
          .from('site_settings')
          .select('key,value')
          .eq('key', 'home_mid_banner')
          .maybeSingle(),
      ]);

      if (productsRes.data) setProducts(dedupeByColorGroup(productsRes.data as any) as any);

      // Categories: match exact list & keep their order
      if (categoriesRes.data) {
        const sortMap = new Map(TARGET_CATEGORIES.map((name, i) => [name.toLowerCase(), i]));
        const filtered = (categoriesRes.data as any[])
          .filter((cat) =>
            TARGET_CATEGORIES.some(
              (t) => t.toLowerCase() === String(cat.name || '').toLowerCase()
            )
          )
          .sort((a, b) => {
            const ia = sortMap.get(String(a.name || '').toLowerCase()) ?? 999;
            const ib = sortMap.get(String(b.name || '').toLowerCase()) ?? 999;
            return ia - ib;
          });

        setCategories(filtered as any);
      }

      if (featuredRes.data) setFeaturedImages(featuredRes.data as any);

      if (newArrivalsRes.data) setNewArrivals(dedupeByColorGroup(newArrivalsRes.data as any) as any);

      if (bannerRes.data) setHomeMidBanner((bannerRes.data as any)?.value ?? null);

      // ✅ Best Sellers (PUBLIC-SAFE): use RPC that returns only aggregated totals
      const { data: soldRows, error: soldErr } = await supabase.rpc('get_best_sellers', {
        limit_count: 12,
      });

      if (soldErr) {
        console.warn('RPC get_best_sellers failed:', soldErr.message);

        // fallback (optional) if you keep products.total_sales
        const { data: fallback } = await supabase
          .from('products')
          .select('id,name,slug,category_id,price,base_price,retail_price,images,stock_quantity,is_featured,total_sales,color_group_id,color_name,color_hex')
          .eq('is_active', true)
      .is('color_name', null)
          .order('total_sales', { ascending: false })
          .limit(12);

        setBestSellers(dedupeByColorGroup((fallback || []) as any) as any);
        setBestSellerSoldMap({});
      } else {
        const rows = (soldRows || []) as Array<{ product_id: string; sold_qty: number }>;
        const soldMap: Record<string, number> = {};
        const topIds = rows.map((r) => {
          soldMap[r.product_id] = Number(r.sold_qty || 0);
          return r.product_id;
        });

        setBestSellerSoldMap(soldMap);

        if (topIds.length === 0) {
          setBestSellers([]);
        } else {
          const { data: topProducts, error: topErr } = await supabase
            .from('products')
            .select('id,name,slug,category_id,price,base_price,retail_price,images,stock_quantity,is_featured,total_sales,color_group_id,color_name,color_hex')
            .in('id', topIds)
            .eq('is_active', true)
      .is('color_name', null);

          if (topErr) {
            console.warn('Best seller products fetch failed:', topErr.message);
            setBestSellers([]);
          } else {
            // keep correct order by sold qty (same order as RPC)
            const map = new Map((topProducts || []).map((p: any) => [p.id, p]));
            const ordered = topIds.map((id) => map.get(id)).filter(Boolean);
            setBestSellers(dedupeByColorGroup(ordered as any) as any);
          }
        }
      }

      setLoading(false);
    };

    void fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load recently viewed products from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Defer this work to keep first paint snappy
    const run = () => void loadRecentlyViewed();
    const idle = (window as any).requestIdleCallback as undefined | ((cb: any, opts?: any) => any);
    const id = idle ? idle(run, { timeout: 2000 }) : window.setTimeout(run, 350);
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'recently_viewed_product_ids') {
        void loadRecentlyViewed();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      try {
        const cancelIdle = (window as any).cancelIdleCallback as undefined | ((id: any) => void);
        if (typeof id !== 'undefined') {
          if (cancelIdle && idle) cancelIdle(id);
          else window.clearTimeout(id as any);
        }
      } catch {
        // ignore
      }
      window.removeEventListener('storage', onStorage);
    };
  }, [loadRecentlyViewed]);

  const onCategoryClick = async (cat: Category) => {
    // Toggle: clicking the already-open category closes it, so users don't have
    // to scroll down to the "Close" button to collapse it.
    if (expandedCategory?.id === cat.id) {
      setExpandedCategory(null);
      setExpandedProducts([]);
      setExpandedBrand('All brand');
      return;
    }

    const reqId = ++expandedReqRef.current;

    // Update UI instantly
    setExpandedCategory(cat);
    setExpandedBrand('All brand');
    setExpandedLoading(true);
    setExpandedProducts([]);

    try {
      // Include child categories when a parent category is clicked.
      // Homepage only receives a curated category list, so we fetch children on demand.
      const { supabase } = await import('@/lib/supabase/client');
      const { data: childCats, error: childErr } = await supabase
        .from('categories')
        .select('id')
        .eq('is_active', true)
        .eq('parent_id', cat.id);

      if (childErr) throw childErr;

      const childIds = ((childCats || []) as Array<{ id: string }>).map((c) => c.id);

      // Also include grandchildren (2-level) to avoid empty results when products are under nested subcategories.
      let grandIds: string[] = [];
      if (childIds.length > 0) {
        const { data: grandCats, error: grandErr } = await supabase
          .from('categories')
          .select('id')
          .eq('is_active', true)
          .in('parent_id', childIds);

        if (grandErr) throw grandErr;
        grandIds = ((grandCats || []) as Array<{ id: string }>).map((c) => c.id);
      }

      const ids = [cat.id, ...childIds, ...grandIds];

      const { data, error } = await supabase
        .from('products')
        .select(
          'id,name,slug,category_id,price,base_price,retail_price,images,stock_quantity,is_featured,total_sales,color_group_id,color_name,color_hex,supplier_name,created_at'
        )
        .eq('is_active', true)
        .is('color_name', null)
        .eq('approval_status', 'approved')
        // If parent has children, show products from all related categories
        .in('category_id', ids)
        .order('created_at', { ascending: false })
        .limit(16);

      if (error) throw error;

      // Ignore stale responses
      if (reqId !== expandedReqRef.current) return;

      setExpandedProducts(dedupeByColorGroup((data || []) as any) as any[]);
    } catch (e: any) {
      if (reqId !== expandedReqRef.current) return;
      console.warn('Category products load failed', e?.message || e);
      setExpandedProducts([]);
      toast({ title: t("Could not load products"), description: e?.message || 'Try again', variant: 'destructive' });
    } finally {
      if (reqId === expandedReqRef.current) setExpandedLoading(false);
    }
  };
  useEffect(() => {
    if (!expandedCategory) return;
    const t = window.setTimeout(() => {
      expandedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
    return () => window.clearTimeout(t);
  }, [expandedCategory?.id]);


  const renderProduct = (product: Product, showSold = false) => (
    <Suspense key={product.id} fallback={null}><ProductTile product={product} soldCount={showSold ? bestSellerSoldMap[product.id] || 0 : 0} /></Suspense>
  );

  const banner = homeMidBanner as
    | { image_url?: string; mobile_image_url?: string; link_url?: string; is_active?: boolean; title?: string }
    | null;

  const showBanner = !!banner?.is_active && (!!banner?.image_url || !!banner?.mobile_image_url);
  const bannerSrc =
    (banner?.image_url || banner?.mobile_image_url) as string;

  const brandOptions = useMemo(() => {
    const set = new Set<string>();
    for (const p of expandedProducts || []) {
      const b = String((p as any).supplier_name || '').trim();
      if (b) set.add(b);
    }
    return ['All brand', ...Array.from(set).sort((a, b) => a.localeCompare(b))];
  }, [expandedProducts]);

  const expandedFiltered = useMemo(() => {
    if (!expandedCategory) return [];
    if (expandedBrand === 'All brand') return expandedProducts;
    return (expandedProducts || []).filter((p) => String((p as any).supplier_name || '').trim() === expandedBrand);
  }, [expandedBrand, expandedProducts, expandedCategory]);

  const brands = useMemo(() => {
    const names = new Set(snapshot.brands || []);
    for (const item of [...products, ...newArrivals, ...bestSellers]) {
      const brand = String((item as any).supplier_name || '').trim() || titleBrand(item.name || '');
      if (brand && !brand.includes(',')) names.add(brand);
    }
    return Array.from(names).sort();
  }, [snapshot.brands, products, newArrivals, bestSellers]);

  const [recommended, setRecommended] = useState<Product[]>([]);
  useEffect(() => {
    const ids = Array.from(new Set(recentlyViewed.map(p => p.category_id).filter(Boolean))).slice(0,3);
    setRecommended(prev => prev.length ? [] : prev);
    if (!ids.length || snapshot.hidden?.includes('recommended')) return;
    let active = true;
    const seen = new Set(recentlyViewed.map(p => p.color_group_id || p.id));
    void import('@/lib/supabase/client').then(({ supabase }) => supabase.from('products')
      .select('id,name,slug,category_id,price,retail_price,images,stock_quantity,color_group_id')
      .in('category_id', ids).eq('is_active', true).eq('approval_status','approved')
      .is('color_name', null).gt('stock_quantity',0).order('total_sales',{ascending:false}).limit(24))
      .then(({data}: {data: Product[] | null}) => {
        if (active && data) setRecommended(data.filter(p => !seen.has(p.color_group_id || p.id)).slice(0,8) as Product[]);
      });
    return () => { active = false; };
  }, [recentlyViewed, snapshot.hidden]);

  const clearRecentlyViewed = () => {
    try {
      window.localStorage.setItem('recently_viewed_product_ids', JSON.stringify([]));
    } catch {
      // ignore
    }
    setRecentlyViewed([]);
    toast({ title: t("Cleared"), description: t("Recently viewed list cleared.") });
  };

  return (
    <div className="min-h-screen flex flex-col bg-white overflow-x-hidden">
      <Suspense fallback={null}><Header /></Suspense>

      <main>
      <h1 className="sr-only">Shop gadgets, watches, fashion and home appliances in Bangladesh at Spraxe</h1>
      {/* Hero */}
      <Suspense fallback={null}><Offers heroFeaturedImages={heroFeaturedImages} loading={loading} /></Suspense>

      <ShoppingLinks />
      <StockAlerts />
      {/* Recently viewed */}
      {(recentlyViewedLoading || recentlyViewed.length > 0) && (
        <section className="relative py-4 md:py-10">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-[90%] max-w-6xl rounded-[52px] bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.16),transparent_60%),radial-gradient(circle_at_bottom_right,rgba(249,115,22,0.12),transparent_55%)] blur-2xl" />
          </div>

          <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
            <div className="relative rounded-3xl p-[2px] bg-gradient-to-r from-white/60 via-slate-200/70 to-white/60 shadow-[0_18px_60px_-40px_rgba(15,23,42,0.45)]">
              <div className="rounded-[22px] bg-white border border-white/60 px-3 py-4 md:px-6 md:py-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <h2 className="font-heading text-base md:text-xl font-bold tracking-tight text-gray-900">
                {t("Recently Viewed")}
              </h2>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="rounded-xl"
                  onClick={clearRecentlyViewed}
                >
                  <X className="h-4 w-4 mr-1.5" />
                  {t("Clear")}
                </Button>
                <Link href="/products" prefetch={false} className="hidden md:inline text-sm font-medium text-blue-700 hover:underline">
                  {t("Continue shopping")}
                </Link>
              </div>
            </div>

            {recentlyViewedLoading ? (
              <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2 md:gap-3">
                {[...Array(8)].map((_, i) => (
                  <Card key={i}>
                    <CardContent className="p-2">
                      <Skeleton className="w-full aspect-square mb-2" />
                      <Skeleton className="w-full h-3 mb-2" />
                      <Skeleton className="w-3/4 h-3" />
                    </CardContent>
                  </Card>
                ))}
              </div>
) : (
  <>
    <ProductRail>{recentlyViewed.slice(0, 16).map(product => renderProduct(product, false))}</ProductRail>
  </>
)}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Categories — clean professional grid/slider */}
      <section className="py-5 md:py-8 bg-gray-50/70 border-y border-gray-100">
        <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
          <div className="flex items-end justify-between gap-3 mb-4 md:mb-5">
            <div>
              <h2 className="font-heading text-base md:text-2xl font-bold tracking-tight text-gray-900">
                {t("Shop by Category")}
              </h2>
              <p className="mt-0.5 text-xs md:text-sm text-gray-500">{t("Browse our most popular collections")}</p>
            </div>
            <Link
              href="/products" prefetch={false}
              className="inline-flex items-center gap-0.5 text-xs md:text-sm font-semibold text-blue-900 hover:text-blue-700 shrink-0"
            >
              {t("See all")} <ChevronRight className="h-3.5 w-3.5 md:h-4 md:w-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8 gap-2 md:gap-3">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="rounded-2xl border border-gray-100 bg-white p-2 md:p-3">
                  <Skeleton className="aspect-square w-full rounded-xl" />
                  <Skeleton className="mt-2 h-3 w-4/5 mx-auto rounded" />
                </div>
              ))}
            </div>
          ) : (
            <>
              {/* Share the category buttons across the mobile row and desktop grid. */}
              <div className="flex gap-2.5 -mx-3 px-3 pb-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:mx-0 md:p-0 md:overflow-visible md:grid md:grid-cols-5 lg:grid-cols-7 xl:grid-cols-8 md:gap-3">
                {categories.map((cat, index) => {
                  // Match the full versioned URL so admin replacements take effect immediately.
                  const original = cat.image_url;
                  const icon = original && (categoryIcons as Record<string, string>)[original];
                  const isActive = expandedCategory?.id === cat.id;
                  const isBusy = expandedLoading && isActive;
                  return (
                    <button
                      key={(cat as any).id}
                      type="button"
                      aria-expanded={isActive}
                      aria-disabled={isBusy}
                      onClick={() => void onCategoryClick(cat)}
                      className={`group w-[4.75rem] shrink-0 md:w-full text-center touch-manipulation select-none ${isBusy ? 'opacity-70' : ''}`}
                      aria-label={`Expand ${(cat as any).name} products`}
                    >
                      <div
                        className={`relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-2xl border bg-white p-2.5 md:p-3 transition ${
                          isActive
                            ? 'border-blue-900 shadow-md ring-2 ring-blue-900/10'
                            : 'border-gray-200 shadow-sm group-hover:-translate-y-0.5 group-hover:border-blue-300 group-hover:shadow-md'
                        }`}
                      >
                        {(cat as any).image_url ? (
                          <div className="relative h-full w-full">
                            <SafeImage
                              src={icon || original || ''}
                              unoptimized={!!icon}
                              loading={icon && index < 8 ? 'eager' : 'lazy'}
                              alt=""
                              fill
                              sizes="(max-width: 767px) 54px, 120px"
                              className="object-contain object-center transition-transform duration-300 group-hover:scale-105"
                            />
                          </div>
                        ) : (
                          <Package className="h-7 w-7 md:h-9 md:w-9 text-gray-300" />
                        )}
                      </div>
                      <span
                        className={`mt-1.5 md:mt-2 text-[11px] md:text-sm font-medium leading-tight md:leading-snug line-clamp-2 min-h-[2.4em] md:min-h-[2.6em] flex items-center justify-center ${
                          isActive ? 'text-blue-900' : 'text-gray-900 group-hover:text-blue-900'
                        }`}
                      >
                        {(cat as any).name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </section>

      {/* Expanded Category Products (#12) */}
      {expandedCategory && (
        <section ref={expandedSectionRef} id="expanded-category" className="bg-white border-b border-gray-100 scroll-mt-24">
          <div className="w-full max-w-7xl mx-auto px-4 py-5">
            <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
              <div>
                <h3 className="text-xl md:text-2xl font-bold text-gray-900">{(expandedCategory as any).name}</h3>
                <p className="text-xs md:text-sm text-gray-600">{t("Browse products and filter by brand")}</p>
              </div>
              <div className="flex items-center gap-2">
                <Link href={`/${categorySlug(expandedCategory.slug)}`} className="inline-flex">
                  <Button size="sm" className="h-8 bg-red-600 hover:bg-red-700 text-white shadow-sm">
                    {t("View all")}
                  </Button>
                </Link>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8"
                  onClick={() => {
                    setExpandedCategory(null);
                    setExpandedProducts([]);
                    setExpandedBrand('All brand');
                  }}
                >
                  {t("Close")}
                </Button>
              </div>
            </div>

            {/* Brand filter */}
            <div className="mt-4 flex flex-wrap gap-2">
              {brandOptions.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setExpandedBrand(b)}
                  className={`px-3 py-1.5 rounded-full text-sm border transition ${
                    expandedBrand === b
                      ? 'bg-blue-900 text-white border-blue-900'
                      : 'bg-white text-gray-800 border-gray-200 hover:border-blue-300 hover:text-blue-800'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>

            <div className="mt-4">
              {expandedLoading ? (
                <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 md:gap-3">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <Card key={i}>
                      <CardContent className="p-2">
                        <Skeleton className="w-full aspect-square mb-2" />
                        <Skeleton className="w-full h-3 mb-2" />
                        <Skeleton className="w-3/4 h-3" />
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : expandedFiltered.length === 0 ? (
                <div className="text-center py-10 bg-gray-50 border border-gray-100 rounded-xl">
                  <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-700 font-medium">{t("No products found")}</p>
                  <p className="text-gray-500 text-sm">{t("Try another brand or category.")}</p>
                </div>
) : (
  <>
    <ProductRail>{expandedFiltered.slice(0, 16).map(product => renderProduct(product, false))}</ProductRail>
  </>
)}
            </div>
          </div>
        </section>
      )}

      {brands.length > 0 && <section className="mx-auto w-full max-w-7xl px-3 pt-5 md:px-4">
        <h2 className="mb-3 font-heading text-lg font-bold md:text-2xl">{t("Shop by brand")}</h2>
        <div className="flex gap-2 overflow-x-auto pb-3">
          {brands.filter(brand => !brand.includes('/') && brand.length<=100).map(brand => <Link key={brand} prefetch={false} href={'/brands/'+encodeURIComponent(brand)}
            className="shrink-0 rounded-full border border-slate-200 px-5 py-2 text-sm font-semibold text-blue-950 hover:border-blue-700">{brand}</Link>)}
        </div>
      </section>}

      {sectionOrder(snapshot.sections).filter(key => !snapshot.hidden?.includes(key)).map(key => {
        const grid = (rows: any[]) => <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6 xl:grid-cols-8">
          {rows.map(product => renderProduct(product))}
        </div>;
        if (key === 'flash') return snapshot.deals?.length && snapshot.ends ?
          <Spotlight key={key} end={snapshot.ends}>{grid(snapshot.deals)}</Spotlight> : null;
        if (key === 'trending' || key === 'recommended') {
          const rows = key === 'trending' ? snapshot.trending : recommended;
          return rows?.length ? <section key={key} className="mx-auto w-full max-w-7xl px-3 py-6 md:px-4">
            <h2 className="font-heading text-lg font-bold md:text-2xl">{key === 'trending' ? t('Trending now') : t('Recommended for you')}</h2>
            <p className="mb-4 text-sm text-slate-600">{key === 'trending' ? t('Based on delivered orders from the last 30 days') : t('From categories you recently viewed')}</p>
            {grid(rows)}
          </section> : null;
        }
        if (key === 'arrivals') return (
      <section key={key}
        className="relative py-7 md:py-12"
        style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 800px' }}
      >
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-24 right-[-6rem] h-80 w-80 rounded-full from-emerald-200/20 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
          <div className="absolute -bottom-28 left-[-7rem] h-96 w-96 rounded-full from-blue-200/20 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
        </div>
        <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
          <div className="relative rounded-3xl p-[3px] bg-gradient-to-r from-white/60 via-blue-200/60 to-white/60 shadow-[0_20px_70px_-45px_rgba(15,23,42,0.5)]">
            <div className="rounded-[22px] bg-white border border-white/60 px-3 py-4 md:px-6 md:py-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-heading text-base md:text-2xl font-bold tracking-tight text-gray-900">
                {t("New Arrivals")}
              </h2>
              <p className="text-xs md:text-sm text-gray-600">{t("Freshly added products")}</p>
            </div>
            <Link href="/products" prefetch={false}>
              <Button variant="outline" size="sm" className="h-7 md:h-8 text-[11px] md:text-xs">
                {t("View All")}
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2 md:gap-3">
              {[...Array(8)].map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-2">
                    <Skeleton className="w-full aspect-square mb-2" />
                    <Skeleton className="w-full h-3 mb-2" />
                    <Skeleton className="w-3/4 h-3" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : newArrivals.length === 0 ? (
            <div className="text-center py-10 bg-gray-50 border border-gray-100 rounded-xl">
              <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-700 font-medium">{t("No new arrivals yet")}</p>
              <p className="text-gray-500 text-sm">{t("They will show up as products are added.")}</p>
            </div>
) : (
  <>
    <ProductRail>{newArrivals.slice(0, 16).map(product => renderProduct(product, false))}</ProductRail>
  </>
)}
            </div>
          </div>
        </div>
      </section>
        );
        if (key === 'best') return (
      <section key={key}
        className="relative py-7 md:py-12"
        style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 800px' }}
      >
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-24 right-[-6rem] h-80 w-80 rounded-full from-orange-200/20 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
          <div className="absolute -bottom-28 left-[-7rem] h-96 w-96 rounded-full from-indigo-200/20 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
        </div>
        <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
          <div className="relative overflow-hidden rounded-2xl md:rounded-3xl bg-white shadow-[0_18px_60px_-44px_rgba(15,23,42,0.45)] px-3 py-4 md:px-6 md:py-6">
            <div className="pointer-events-none absolute inset-0 opacity-80 bg-[radial-gradient(1000px_circle_at_10%_0%,rgba(249,115,22,0.10),transparent_55%),radial-gradient(900px_circle_at_90%_10%,rgba(99,102,241,0.08),transparent_55%),radial-gradient(900px_circle_at_60%_100%,rgba(16,185,129,0.06),transparent_60%)]" />
            <div className="relative">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-heading text-base md:text-2xl font-bold tracking-tight text-gray-900">
                {t("Best Sellers")}
              </h2>
              <p className="text-xs md:text-sm text-gray-600">{t("Based on real order quantities")}</p>
            </div>
            <Link href="/products" prefetch={false}>
              <Button variant="outline" size="sm" className="h-7 md:h-8 text-[11px] md:text-xs">
                {t("View All")}
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2 md:gap-3">
              {[...Array(8)].map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-2">
                    <Skeleton className="w-full aspect-square mb-2" />
                    <Skeleton className="w-full h-3 mb-2" />
                    <Skeleton className="w-3/4 h-3" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : bestSellers.length === 0 ? (
            <div className="text-center py-10 bg-white/70 rounded-xl shadow-sm">
              <Package className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-700 font-medium">{t("No best sellers yet")}</p>
              <p className="text-gray-500 text-sm">They will appear once orders are placed.</p>
            </div>
          ) : (
            <>
              <ProductRail grid>{bestSellers.map(product => renderProduct(product, true))}</ProductRail>
  </>
          )}
            </div>
          </div>
        </div>
      </section>
        );
        if (key === 'featured') return (
      <section key={key} className="relative py-7 md:py-12" style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 800px' }}>
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute -top-24 right-[-6rem] h-80 w-80 rounded-full from-blue-200/20 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
          <div className="absolute -bottom-28 left-[-7rem] h-96 w-96 rounded-full from-emerald-200/18 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
        </div>
        <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
          <div className="relative rounded-3xl p-[3px] bg-gradient-to-r from-white/60 via-emerald-200/55 to-white/60 shadow-[0_20px_70px_-45px_rgba(15,23,42,0.5)]">
            <div className="rounded-[22px] bg-white border border-white/60 px-3 py-4 md:px-6 md:py-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-heading text-base md:text-2xl font-bold tracking-tight text-gray-900">
                {t("Featured Products")}
              </h2>
              <p className="text-xs md:text-sm text-gray-600">{t("Top picks selected by us")}</p>
            </div>
            <Link href="/featured">
              <Button variant="outline" size="sm" className="h-7 md:h-8 text-[11px] md:text-xs">
                {t("View All")}
              </Button>
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2 md:gap-3">
              {[...Array(12)].map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-2">
                    <Skeleton className="w-full aspect-square mb-2" />
                    <Skeleton className="w-full h-3 mb-2" />
                    <Skeleton className="w-3/4 h-3" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="text-center py-12">
              <Package className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-900 mb-2">{t("No Products Yet")}</h3>
              <p className="text-gray-600 mb-4">Products will appear here once added.</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-8 gap-2 md:gap-3">
              {products.map((product) => (
                renderProduct(product)
              ))}
            </div>
          )}
            </div>
          </div>
        </div>
      </section>
        );
      })}

      {/* Mid-page banner */}
      {showBanner && (
        <section className="relative py-8 md:py-12">
          <div className="pointer-events-none absolute inset-0 -z-10">
            <div className="absolute -top-24 left-[-6rem] h-96 w-96 rounded-full from-blue-200/20 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
            <div className="absolute -bottom-28 right-[-7rem] h-[28rem] w-[28rem] rounded-full from-orange-200/18 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
          </div>
          <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
            <div className="relative overflow-hidden rounded-3xl shadow-[0_24px_80px_-45px_rgba(15,23,42,0.6)]">
              <div className="relative overflow-hidden rounded-3xl bg-white/0">
              {banner?.link_url ? (
                <Link href={banner.link_url} className="block relative h-[140px] md:h-[240px]">
                  <SafeImage
                    src={bannerSrc}
                    mobileSrc={banner?.mobile_image_url}
                    alt={banner?.title || 'Promotion'}
                    fill
                    sizes="(max-width: 1279px) calc(100vw - 26px), 1246px"
                    // Banner: use mobile creative when provided
                    className="object-cover"
                    loading="lazy"
                  />
                </Link>
              ) : (
                <div className="relative h-[140px] md:h-[240px]">
                  <SafeImage
                    src={bannerSrc}
                    mobileSrc={banner?.mobile_image_url}
                    alt={banner?.title || 'Promotion'}
                    fill
                    sizes="(max-width: 1279px) calc(100vw - 26px), 1246px"
                    // Banner: use mobile creative when provided
                    className="object-cover"
                    loading="lazy"
                  />
                </div>
              )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Info section: 2 paragraphs + image carousel, then 3 paragraphs below */}
      <Suspense fallback={null}><StoreInfo infoCarouselImages={infoCarouselImages} /></Suspense>
      </main>
      <Suspense fallback={null}><Footer /></Suspense>
    </div>
  );
}

// Carousel movement and section controls should not rebuild unrelated tiles.
const ProductTile = memo(function ProductTile({ product, soldCount }: { product: Product; soldCount: number }) {
    const { t } = useLocale();
    const { toggle: toggleWishlistId, isInWishlist } = useWishlist();
    const imgs = parseImages(product.images);
    const price = getPrice(product);
    const retail = getRetail(product);
    const discountPct = retail > 0 && retail > price ? Math.round(((retail - price) / retail) * 100) : 0;
    const outOfStock = product?.stock_quantity != null && Number(product.stock_quantity) <= 0;

    return (
      <Card className="group h-full overflow-hidden rounded-xl md:rounded-2xl border border-gray-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-lg">
        <CardContent className="p-0 flex flex-col h-full">
          <div className="relative">
          <Link
            href={`/products/${product.slug}`} prefetch={true}
            onMouseEnter={() => warmGalleryImage(imgs?.[0])}
            onPointerDown={() => warmGalleryImage(imgs?.[0])}
            className="relative aspect-square bg-gray-50 overflow-hidden block"
          >
            {imgs?.[0] ? (
              <SafeImage
                src={imgs[0]}
                onLoad={event => rememberPreview(imgs[0], event.currentTarget)}
                thumbnail
                alt={product.name}
                fill
                sizes="(max-width: 767px) calc(33vw - 16px), (max-width: 1023px) 26vw, 195px"
                className="object-cover transition duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Package className="w-10 h-10 text-gray-300" />
              </div>
            )}

            {/* hover overlay */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

            {soldCount > 0 && (
              <div className="absolute top-2 left-2">
                <Badge className="bg-black/80 text-white border border-white/10 ">
                  <TrendingUp className="w-3 h-3 mr-1" />
                  {t("Sold")} {soldCount}
                </Badge>
              </div>
            )}

            {discountPct > 0 && (
              <div className="absolute top-2 right-2">
                <Badge className="bg-emerald-700 text-white border border-emerald-700/20">
                  {discountPct}{t("% OFF")}
                </Badge>
              </div>
            )}

            {outOfStock && (
              <div className="absolute inset-0 bg-white/70  flex items-center justify-center">
                <Badge className="bg-gray-900 text-white border border-white/10">{t("Out of stock")}</Badge>
              </div>
            )}
          </Link>
            {/* Wishlist */}
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const key = String((product as any).color_group_id || product.id);
                const next = !isInWishlist(key);
                toggleWishlistId(key);
                toast({
                  title: next ? t("Saved") : t("Removed"),
                  description: next ? t("Added to wishlist.") : t("Removed from wishlist."),
                });
              }}
              className="absolute bottom-2 right-2 z-10 rounded-full bg-white/90  p-1.5 md:p-2 shadow-sm border border-white/40 hover:bg-white"
              aria-label={isInWishlist(String((product as any).color_group_id || product.id)) ? t("Remove from wishlist") : t("Add to wishlist")}
              title={isInWishlist(String((product as any).color_group_id || product.id)) ? t("Remove from wishlist") : t("Add to wishlist")}
            >
              <Heart className={`h-4 w-4 ${isInWishlist(String((product as any).color_group_id || product.id)) ? 'fill-red-500 text-red-500' : 'text-gray-800'}`} />
            </button>
          </div>

          <div className="p-2 sm:p-2.5 md:p-4 flex flex-col flex-1 gap-1 md:gap-2">
            <Link href={`/products/${product.slug}`} prefetch={false} className="block">
              <h3 className="text-[11px] sm:text-[13px] md:text-[15px] font-semibold text-gray-900 line-clamp-2 min-h-[2.1rem] sm:min-h-[2.35rem] leading-snug transition group-hover:text-blue-900">
                {product.name}
              </h3>
            </Link>

            <div className="mt-auto">
              <div className="flex items-baseline gap-2">
                <p className="text-[13px] sm:text-[15px] md:text-lg font-extrabold text-blue-900">{moneyBDT(price)}</p>
                {discountPct > 0 && (
                  <p className="text-xs text-gray-500 line-through">{moneyBDT(retail)}</p>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
});

// Native snapping keeps layout and touch scrolling in the browser. Read
// geometry only when navigating or scrolling, including after a resize.
function useSlideTrack(count: number) {
  const track = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState(0);
  const sync = useCallback(() => {
    const el = track.current;
    if (!el?.clientWidth || !count) return;
    const next = Math.round(el.scrollLeft / el.clientWidth);
    setCurrent(Math.max(0, Math.min(count - 1, next)));
  }, [count]);
  const go = useCallback((index: number) => {
    const el = track.current;
    if (!el || !count) return;
    const next = (index + count) % count;
    const instant = index < 0 || index >= count || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ left: next * el.clientWidth, behavior: instant ? 'instant' : 'smooth' });
  }, [count]);
  return { track, current, go, sync };
}

// Keep slide changes and carousel setup independent of the catalog.
const Offers = memo(function Offers({ heroFeaturedImages, loading }: { heroFeaturedImages: any[]; loading: boolean }) {
  const { t } = useLocale();
  const { track, current: currentSlide, go, sync } = useSlideTrack(heroFeaturedImages.length);

  // The first slide is discoverable in server HTML. Avoid competing downloads
  // from offscreen slides until the page has loaded or the user interacts.
  const [warmSlides, setWarmSlides] = useState(false);
  useEffect(() => {
    const ready = () => setWarmSlides(true);
    if (document.readyState === 'complete') ready();
    else window.addEventListener('load', ready, { once: true });
    return () => window.removeEventListener('load', ready);
  }, []);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPaused(motion.matches);
    sync();
    motion.addEventListener('change', sync);
    return () => motion.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!warmSlides || paused || heroFeaturedImages.length <= 1) return;
    const id = window.setInterval(() => {
      if (!document.hidden && !track.current?.contains(document.activeElement)) {
        go(currentSlide + 1);
      }
    }, 6000);
    return () => window.clearInterval(id);
  }, [currentSlide, go, heroFeaturedImages.length, paused, track, warmSlides]);

  return (
      <section aria-label="Featured offers" onPointerDown={() => setWarmSlides(true)} className="pt-4 pb-4 md:pt-7 md:pb-6">
        <div className="w-full max-w-7xl mx-auto px-3 md:px-4">
          <div className="relative overflow-hidden rounded-2xl border bg-white shadow-sm">
            {loading ? (
              <Skeleton className="w-full h-[220px] md:h-[380px]" />
            ) : heroFeaturedImages.length > 0 ? (
              <div role="group" aria-roledescription="carousel" className="relative w-full">
                <div ref={track} onScroll={sync}
                  className="flex overflow-x-auto [scroll-snap-type:x_mandatory] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {heroFeaturedImages.map((item: any, idx: number) => {
                    // Only use bundled derivatives for the exact published artwork.
                    // Admin replacements continue through the responsive CDN path.
                    const bundled = item.updated_at === '2026-10-10T20:39:23.857+00:00' &&
                      item.image_url === 'https://kybgrsqqvejbvjediowo.supabase.co/storage/v1/object/public/feature-image/featured/1769951790748-bd27d60e7912b.png' &&
                      item.mobile_image_url === 'https://kybgrsqqvejbvjediowo.supabase.co/storage/v1/object/public/feature-image/featured/1769950520671-a3abca10f70e9.png';
                    const mobile = bundled ? '/watch-offer-mobile.avif' : getFeaturedImageSrc(item, true);
                    const src = bundled ? '/watch-offer-desktop.avif' : getFeaturedImageSrc(item, false) || mobile;

                    const distance = Math.abs(currentSlide - idx);
                    if (distance && (!warmSlides || Math.min(distance, heroFeaturedImages.length - distance) > 1)) {
                      return <div role="group" aria-roledescription="slide" key={item?.id ?? idx} className="min-w-0 shrink-0 basis-full snap-start"><div className="h-[220px] md:h-[380px]" /></div>;
                    }
                    const slide = (
                      <div className="relative w-full h-[220px] md:h-[380px] bg-gray-100">
                        {src ? (
                          <SafeImage
                            src={src}
                            mobileSrc={mobile || undefined}
                            width={bundled ? 1400 : item.image_width || undefined}
                            height={bundled ? 428 : item.image_height || undefined}
                            alt={String(item?.title || (bundled ? 'Shop watches' : 'Featured'))}
                            fill
                            sizes="(max-width: 1279px) calc(100vw - 26px), 1246px"
                            className="object-cover"
                            priority={idx === 0}
                            fetchPriority={idx === currentSlide ? 'high' : 'low'}
                            loading={idx === 0 ? undefined : 'lazy'}
                            draggable={false}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
                            {t("Image unavailable")}
                          </div>
                        )}
                      </div>
                    );

                    return (
                      <div role="group" aria-roledescription="slide" key={item?.id ?? idx} className="min-w-0 shrink-0 basis-full snap-start">
                        {item?.link_url ? (
                          <Link href={item.link_url} prefetch={false} className="block">
                            {slide}
                          </Link>
                        ) : (
                          slide
                        )}
                      </div>
                    );
                  })}
                </div>

                {heroFeaturedImages.length > 1 ? (
                  <>
                    <button type="button" onClick={() => setPaused(value => !value)}
                      className="absolute bottom-2 right-2 z-10 rounded-full bg-black/70 px-3 py-2 text-xs font-medium text-white">
                      {paused ? t("Play slides") : t("Pause slides")}
                    </button>
                    <button type="button" aria-label="Previous slide" onClick={() => go(currentSlide - 1)} className="absolute top-1/2 -translate-y-1/2 items-center justify-center rounded-full hidden md:flex left-2 bg-white/90 hover:bg-white border border-gray-200 shadow-sm text-gray-900 md:h-9 md:w-9">
                      <ChevronRight className="h-5 w-5 rotate-180" />
                    </button>
                    <button type="button" aria-label="Next slide" onClick={() => go(currentSlide + 1)} className="absolute top-1/2 -translate-y-1/2 items-center justify-center rounded-full hidden md:flex right-2 bg-white/90 hover:bg-white border border-gray-200 shadow-sm text-gray-900 md:h-9 md:w-9">
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                ) : null}

                {heroFeaturedImages.length > 1 ? (
                  <div className="hidden md:flex absolute bottom-2 left-12 right-32 justify-center">
                    {heroFeaturedImages.map((_: any, index: number) => (
                      <button
                        key={index}
                        onClick={() => go(index)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-blue-700"
                        aria-current={currentSlide === index ? 'true' : undefined}
                        aria-label={`Go to slide ${index + 1}`}
                      ><span className={`block h-2 rounded-full shadow-sm ring-1 ring-black/20 ${currentSlide === index ? 'w-6 bg-blue-900' : 'w-2 bg-white'}`} /></button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              <div className="bg-blue-950 px-6 py-12 text-center text-white">
                <h2 className="mb-5 text-2xl font-bold">{t("Explore Spraxe")}</h2>
                <Link href="/products" prefetch={false} className="inline-block rounded-full bg-white px-5 py-3 font-medium text-blue-950">{t("Shop all products")}</Link>
              </div>
            )}
          </div>
        </div>
      </section>
  );
});

const StoreInfo = memo(function StoreInfo({ infoCarouselImages }: { infoCarouselImages: any[] }) {
  const { t } = useLocale();
  const { track, current: infoCurrentSlide, go, sync } = useSlideTrack(infoCarouselImages.length);

  const infoParagraphs = useMemo(
    () => [
      {
        title: "Bangladesh’s Trusted Tech E-Commerce Store for Phones, Gadgets & Accessories",
        text: `In Bangladesh, Spraxe has become a trusted destination for authentic gadgets and accessories. We bring together reliable brands in one place, offering everything from the latest smartphones and tablets to powerful laptops and smart wearables. You’ll also find essential accessories such as docks, hubs, protective gear, and stylus pens.

Whether you shop online or visit our store, Spraxe is committed to delivering genuine products, fast delivery, and exceptional customer service. Our diverse collection is designed to suit every lifestyle—from students and tech enthusiasts to everyday users. Plus, our dedicated customer care team is always ready to assist with product selection, warranty support, and post-purchase services.`,
      },
      {
        title: "Smartphones & Tablets from Apple, Samsung, Xiaomi, OnePlus & More",
        text: `Searching for a dependable smartphone or tablet? We offer a wide selection of devices from the world’s most trusted brands, including Apple, Samsung, Xiaomi, OnePlus, and more. Whether you’re looking for a high-end flagship or a budget-friendly option, you can easily choose a device that fits your needs and budget.

Our collection also includes the latest iPads and Galaxy Tabs, perfect for work, study, and entertainment. Every phone and tablet we sell is 100% authentic and backed by reliable after-sales support. Whether you’re upgrading your primary device or adding a secondary one, we ensure a smooth, secure, and satisfying shopping experience—both online and in-store—at competitive prices.`,
      },
      {
        title: "Mobile Accessories You Can Rely On — Cables, Cases, Power Banks",
        text: `The right accessories make everyday tech use more convenient. At Spraxe, we offer a complete range of dependable accessories, including fast-charging cables, durable power banks, magnetic wireless chargers, docks, and more. You’ll also find premium phone cases and screen protectors designed to keep your devices safe and secure.

Looking for a stylus or an adapter for your MacBook? We have those too. Every accessory is carefully selected for quality, performance, and compatibility, ensuring they work exactly as expected. Whether you’re replacing an old charger or upgrading to a wireless power bank for the first time, Spraxe has the right solution for you.`,
      },
      {
        title: "Smartwatches & Fitness Bands from Reliable Brands",
        text: `Smartwatches are no longer just for telling time—they’ve become your health tracker, workout companion, and personal assistant. At Spraxe, we offer a diverse selection of wearables, including Apple Watch, Huawei Watch, Xiaomi fitness bands, and other popular options that combine style with everyday functionality.

Stay connected with message notifications, track your activity, monitor your heart rate, or simply choose a design that matches your lifestyle. All our smartwatches and fitness bands are 100% authentic, built for long-term performance, and supported by reliable after-sales service with fast delivery.`,
      },
      {
        title: "AirPods, Wireless Earbuds & Premium Audio Devices",
        text: `Great sound makes every moment more enjoyable. At Spraxe, we bring you a carefully selected range of audio devices designed to deliver rich, clear, and uninterrupted sound. From original Apple AirPods and advanced noise-cancelling earbuds to studio-quality over-ear headphones and compact Bluetooth speakers, there’s something for every type of listener.

Whether you’re enjoying music on your daily commute or relaxing at home, our audio gear brings your sound to life. All products are 100% authentic, quality-tested, and built to deliver a crisp, immersive audio experience every time you listen.`,
      },
    ],
    []
  );

  return (
      <section
        className="relative py-8 md:py-12 bg-gradient-to-b from-gray-50 via-white to-gray-50"
        style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 900px' }}
      >
        {/* Soft background accents */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full from-blue-200/30 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
          <div className="absolute top-1/3 -left-24 h-72 w-72 rounded-full from-orange-200/25 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
          <div className="absolute -bottom-24 right-1/4 h-80 w-80 rounded-full from-emerald-200/20 bg-[radial-gradient(closest-side,var(--tw-gradient-from),transparent)]" />
        </div>

        <div className="relative w-full max-w-7xl mx-auto px-3 md:px-4">
          {/* Row 1 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 mt-2">
            {/* Paragraph 1 */}
            <div className="rounded-2xl p-4 md:p-6 bg-white text-gray-900 shadow-sm ring-1 ring-black/5 hover:shadow-md transition-shadow h-full">
              <h3 className="text-sm sm:text-base md:text-lg font-semibold tracking-tight text-gray-900">
                {infoParagraphs[0]?.title}
              </h3>
              <p className="mt-2 text-sm md:text-[15px] leading-6 md:leading-7 text-gray-600 whitespace-pre-line">
                {infoParagraphs[0]?.text}
              </p>
            </div>

            {/* Middle image carousel (managed from Admin → Featured Images) */}
            <div className="rounded-2xl bg-white text-gray-900 shadow-sm ring-1 ring-black/5 hover:shadow-md transition-shadow h-full overflow-hidden min-h-[200px]">
              {infoCarouselImages.length > 0 ? (
                <div className="relative w-full h-full min-h-[200px]">
                  <div role="group" aria-roledescription="carousel" className="relative w-full h-full">
                    <div ref={track} onScroll={sync}
                      className="flex overflow-x-auto [scroll-snap-type:x_mandatory] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden h-full">
                      {infoCarouselImages.map((img: any) => {
                        const src = getFeaturedImageSrc(img, false) || getFeaturedImageSrc(img, true);
                        return (
                          <div role="group" aria-roledescription="slide" key={img.id} className="h-full min-w-0 shrink-0 basis-full snap-start">
                            {img.link_url ? (
                              <Link href={img.link_url} prefetch={false} className="block h-full">
                                <div className="relative w-full h-full bg-gray-100">
                                  {src ? (
                                    <SafeImage
                                      src={src}
                                      mobileSrc={getFeaturedImageSrc(img, true) || undefined}
                                      alt={img.title || 'Featured'}
                                      fill
                                      sizes="(max-width: 768px) 100vw, 400px"
                                      className="object-cover"
                                    />
                                  ) : (
                                    <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
                                      {t("Image unavailable")}
                                    </div>
                                  )}
                                </div>
                              </Link>
                            ) : (
                              <div className="relative w-full h-full bg-gray-100">
                                {src ? (
                                  <SafeImage
                                    src={src}
                                    mobileSrc={getFeaturedImageSrc(img, true) || undefined}
                                    alt={img.title || 'Featured'}
                                    fill
                                    sizes="(max-width: 768px) 100vw, 400px"
                                    className="object-cover"
                                  />
                                ) : (
                                  <div className="flex h-full w-full items-center justify-center text-sm text-gray-500">
                                    {t("Image unavailable")}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {infoCarouselImages.length > 1 ? (
                      <>
                        <button type="button" aria-label="Previous slide" onClick={() => go(infoCurrentSlide - 1)} className="absolute top-1/2 -translate-y-1/2 items-center justify-center rounded-full flex left-2 bg-white hover:bg-white border border-gray-300 shadow-md text-gray-900 h-8 w-8 md:h-10 md:w-10">
                          <ChevronRight className="h-5 w-5 rotate-180" />
                        </button>
                        <button type="button" aria-label="Next slide" onClick={() => go(infoCurrentSlide + 1)} className="absolute top-1/2 -translate-y-1/2 items-center justify-center rounded-full flex right-2 bg-white hover:bg-white border border-gray-300 shadow-md text-gray-900 h-8 w-8 md:h-10 md:w-10">
                          <ChevronRight className="h-5 w-5" />
                        </button>
                      </>
                    ) : null}
                  </div>

                  {infoCarouselImages.length > 1 ? (
                    <div className="absolute bottom-2 left-0 right-0 flex justify-center">
                      {infoCarouselImages.map((_: any, index: number) => (
                        <button
                          key={index}
                          onClick={() => go(index)}
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:ring-blue-700"
                        aria-current={infoCurrentSlide === index ? 'true' : undefined}
                        aria-label={`Go to slide ${index + 1}`}
                      ><span className={`block h-2 rounded-full shadow-sm ring-1 ring-black/20 ${infoCurrentSlide === index ? 'w-6 bg-blue-900' : 'w-2 bg-white'}`} /></button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : (
                <div className="w-full h-full min-h-[200px] bg-gray-100 ring-1 ring-black/5 flex items-center justify-center text-sm text-gray-500">
                  Add carousel images from Admin → Featured Images
                </div>
              )}
            </div>

            {/* Paragraph 2 */}
            <div className="rounded-2xl p-4 md:p-6 bg-white text-gray-900 shadow-sm ring-1 ring-black/5 hover:shadow-md transition-shadow h-full">
              <h3 className="text-sm sm:text-base md:text-lg font-semibold tracking-tight text-gray-900">
                {infoParagraphs[1]?.title}
              </h3>
              <p className="mt-2 text-sm md:text-[15px] leading-6 md:leading-7 text-gray-600 whitespace-pre-line">
                {infoParagraphs[1]?.text}
              </p>
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 md:gap-4 mt-3 md:mt-4">
            {[infoParagraphs[2], infoParagraphs[3], infoParagraphs[4]].map((item) => (
              <div
                key={item?.title}
                className="rounded-2xl p-4 md:p-6 bg-white text-gray-900 shadow-sm ring-1 ring-black/5 hover:shadow-md transition-shadow"
              >
                <h3 className="text-sm sm:text-base md:text-lg font-semibold tracking-tight text-gray-900">
                  {item?.title}
                </h3>
                <p className="mt-2 text-sm md:text-[15px] leading-6 md:leading-7 text-gray-600 whitespace-pre-line">
                  {item?.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

  );
});
