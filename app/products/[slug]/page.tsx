import { jsonLdText } from '@/lib/seo/json-ld';
import { productCopy } from '@/lib/seo/product';
import { getListingCategories } from '@/lib/listing-data.server';
import { cache } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { unstable_cache } from 'next/cache';
import ProductDetailClient from '@/components/products/product-detail-client';
import { createServerSupabasePublicRead, getSiteUrl } from '@/lib/supabase/server';

// Pre-render popular items. Other product pages are generated and cached on demand.
export const revalidate = 300;
export const dynamicParams = true;

type ProductRow = {
  id: string;
  category_id: string | null;
  name: string;
  slug: string;
  description: string | null;
  sku: string | null;
  images: any;
  price: number | null;
  base_price: number | null;
  retail_price: number | null;
  stock_quantity: number | null;
  unit: string | null;
  supplier_name: string | null;
  tags: any;
  is_active: boolean;
  size_chart?: any;
  color_group_id?: string | null;
  color_name?: string | null;
  color_hex?: string | null;
  is_featured?: boolean | null;
  total_sales?: number | null;
  approval_status?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string | null;
};

type CategoryRow = {
  id: string;
  name: string;
  slug: string | null;
  parent_id: string | null;
  image_url: string | null;
  is_active: boolean | null;
  sort_order: number | null;
};

type RelatedProductRow = {
  id: string;
  name: string;
  slug: string;
  price: number | null;
  base_price: number | null;
  retail_price: number | null;
  images: any;
  stock_quantity: number | null;
  is_featured: boolean | null;
  total_sales: number | null;
};

function tryCreateSupabase() {
  try {
    // Cookie-less public client so product pages can be statically rendered.
    return createServerSupabasePublicRead();
  } catch {
    return null;
  }
}

export async function generateStaticParams() {
  const supabase = tryCreateSupabase();
  if (!supabase) return [];
  try {
    // Include products shoppers can open directly from the homepage.
    const approved = () => supabase.from('products').select('slug')
      .eq('is_active', true).eq('approval_status', 'approved');
    const groups = await Promise.all([
      approved().order('total_sales', { ascending: false }).limit(24),
      approved().is('color_name', null).order('created_at', { ascending: false }).limit(16),
      approved().is('color_name', null).eq('is_featured', true).limit(12),
    ]);
    const slugs = new Set<string>();
    for (const group of groups) {
      for (const row of group.data || []) if (row.slug) slugs.add(row.slug);
    }
    return Array.from(slugs, slug => ({ slug }));
  } catch {
    return [];
  }
}

async function fetchProductUncached(slug: string): Promise<ProductRow | null> {
  const supabase = tryCreateSupabase();
  if (!supabase) return null;
  const res: { data: ProductRow | null; error: any } = await supabase
    .from('products')
    .select(
      'id,category_id,name,slug,description,sku,images,price,base_price,retail_price,stock_quantity,unit,supplier_name,tags,is_active,size_chart,color_group_id,color_name,color_hex,is_featured,total_sales,approval_status,seo_title,seo_description,seo_keywords'
    )
    .eq('slug', slug)
    .eq('is_active', true)
    .eq('approval_status', 'approved')
    .maybeSingle();

  if (res.error) throw new Error('Product lookup failed');
  return res.data ?? null;
}

async function fetchCategoryChainUncached(categoryId: string): Promise<CategoryRow[]> {
  const all: CategoryRow[] = await getListingCategories();
  const chain: CategoryRow[] = [];
  let current = all.find(c => c.id === categoryId);
  while (current && !chain.includes(current)) {
    chain.unshift(current);
    const parent = current.parent_id;
    current = all.find(c => c.id === parent);
  }
  return chain;
}

async function fetchRelatedProductsUncached(
  categoryId: string | null,
): Promise<RelatedProductRow[]> {
  if (!categoryId) return [];
  const supabase = tryCreateSupabase();
  if (!supabase) return [];
  const res: { data: RelatedProductRow[] | null; error: any } = await supabase
    .from('products')
    .select('id,name,slug,price,base_price,retail_price,images,stock_quantity,is_featured,total_sales')
    .eq('is_active', true)
    .eq('approval_status', 'approved')
    .eq('category_id', categoryId)
    .order('created_at', { ascending: false })
    .limit(11);
  return (res.data || []) as RelatedProductRow[];
}

const fetchProduct = cache(unstable_cache(fetchProductUncached, ['product-by-slug-v3'], { revalidate: 300 }));
const fetchCategoryChain = unstable_cache(fetchCategoryChainUncached, ['category-chain-v3'], {
  revalidate: 300,
});
const fetchRelatedProducts = unstable_cache(fetchRelatedProductsUncached, ['related-by-category-v4'], {
  revalidate: 300,
});

function firstImage(images: any): string | null {
  if (!images) return null;
  if (Array.isArray(images)) return images.find(Boolean) ?? null;
  if (typeof images === 'string') {
    const s = images.trim();
    if (s.startsWith('[')) {
      try {
        const arr = JSON.parse(s);
        if (Array.isArray(arr)) return arr.find(Boolean) ?? null;
      } catch {}
    }
    if (s.includes(',')) return s.split(',').map((x) => x.trim()).find(Boolean) ?? null;
    return s || null;
  }
  return null;
}

export async function generateMetadata({
  params,
}: {
  params: { slug: string };
}): Promise<Metadata> {
  const product = await fetchProduct(params.slug);
  if (!product) return { title: 'Product not found', robots: { index: false, follow: false } };

  const img = firstImage(product.images);
  const { title, description: desc } = productCopy(product);
  const keywords = (product.seo_keywords || '')
    .split(',')
    .map((k) => k.trim())
    .filter(Boolean);
  return {
    title: { absolute: title },
    description: desc,
    keywords: keywords.length ? keywords : undefined,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title,
      description: desc || undefined,
      images: img ? [{ url: img }] : undefined,
      url: `/products/${product.slug}`,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description: desc || undefined,
      images: img ? [img] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: { slug: string } }) {
  const product = await fetchProduct(params.slug);
  if (!product) notFound();
  try {

    const [categoryChain, related] = await Promise.all([
      product.category_id ? fetchCategoryChain(product.category_id) : Promise.resolve([] as CategoryRow[]),
      fetchRelatedProducts(product.category_id),
    ]);

    const url = `${getSiteUrl()}/products/${product.slug}`;
    const img = firstImage(product.images);
    const price = Number(product.price ?? product.base_price ?? 0);
    const availability =
      (product.stock_quantity ?? 0) > 0
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock';

    const jsonLd = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: productCopy(product).description,
      sku: product.sku || undefined,
      image: img ? [img] : undefined,
      url,
      category: categoryChain.length
        ? categoryChain.map((c) => c.name).join(' > ')
        : undefined,
      color: product.color_name || undefined,
      offers: price > 0 ? {
        '@type': 'Offer',
        url,
        priceCurrency: 'BDT',
        price,
        availability,
        seller: { '@type': 'Organization', name: 'Spraxe' },
      } : undefined,
    };

    const breadcrumbLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: `${getSiteUrl()}/` },
        { '@type': 'ListItem', position: 2, name: 'Products', item: `${getSiteUrl()}/products` },
        ...categoryChain.map((c, idx) => ({
          '@type': 'ListItem',
          position: 3 + idx,
          name: c.name,
          item: c.slug ? `${getSiteUrl()}/${encodeURIComponent(c.slug)}` : `${getSiteUrl()}/products`,
        })),
        {
          '@type': 'ListItem',
          position: 3 + categoryChain.length,
          name: product.name,
          item: `${getSiteUrl()}/products/${product.slug}`,
        },
      ],
    };

    return (
      <>
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: jsonLdText(jsonLd) }}
        />
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: jsonLdText(breadcrumbLd) }}
        />

        <ProductDetailClient
          params={params}
          initialProduct={product as any}
          initialCategoryChain={categoryChain as any}
          initialRelated={related.filter(item => item.id !== product.id).slice(0, 10) as any}
        />
      </>
    );
  } catch (e) {
    console.error('[product-detail] server render failed', e);
    return (
      <div className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="text-2xl font-semibold">Product unavailable</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We couldn&apos;t load this product right now. Please try again.
        </p>
      </div>
    );
  }
}
