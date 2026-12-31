import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getFilteredProducts } from '@/lib/listing-data.server';
import { Header } from '@/components/layout/header';
import { Footer } from '@/components/layout/footer';
import { SafeImage } from '@/components/ui/safe-image';

type Props = { params: { brand: string }; searchParams: { page?: string } };

function listing({params,searchParams}: Props) {
  const brand = params.brand.trim();
  const page = Number(searchParams.page ?? '1');
  if (!brand || brand.length > 100 || /[/,]/.test(brand) || !Number.isSafeInteger(page) || page < 1 || page > 10000) notFound();
  const path = '/brands/' + encodeURIComponent(brand);
  const link = (index: number) => path + (index === 1 ? '' : '?page=' + index);
  return {brand, page, link};
}

export function generateMetadata(props: Props): Metadata {
  const {brand,page,link} = listing(props);
  return {
    title: brand + ' products in Bangladesh' + (page > 1 ? ' · Page ' + page : ''),
    description: 'Compare prices and availability of ' + brand + ' products in Bangladesh at Spraxe.',
    alternates: { canonical: link(page) },
  };
}

export default async function BrandPage(props: Props) {
  const {brand,page,link} = listing(props);
  const {products,count} = await getFilteredProducts({ suppliers:[brand],page,perPage:24 });
  if (!products.length) notFound();
  return <div className="flex min-h-screen flex-col bg-slate-50">
    <Header />
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">
      <Link className="text-sm text-blue-800 hover:underline" href="/">← Home</Link>
      <div className="mb-6 mt-4 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-bold">{brand}</h1><p className="text-sm text-slate-600">{count} products</p></div>
        <Link className="rounded-full border bg-white px-4 py-2 text-sm font-semibold" href={'/products?suppliers='+encodeURIComponent(brand)}>Filter and sort</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {products.map(product => <Link key={product.id} href={'/products/'+product.slug} prefetch={false}
          className="rounded-xl border bg-white p-3 hover:shadow-md">
          <div className="relative mb-3 aspect-square">
            {product.images?.[0] && <SafeImage src={product.images[0]} alt="" fill sizes="(max-width:640px) 46vw, (max-width:1024px) 31vw, 210px" className="object-contain"/>}
          </div>
          <h2 className="line-clamp-2 text-sm font-medium">{product.name}</h2>
          <p className="mt-2 font-bold text-blue-900">৳{Number(product.price).toLocaleString('en-BD')}</p>
          {product.stock_quantity<=0 && <p className="text-xs text-rose-800">Out of stock</p>}
        </Link>)}
      </div>
      <nav aria-label="Brand pages" className="mt-6 flex justify-center gap-6 text-blue-900">
        {page>1 && <Link href={link(page-1)}>Previous</Link>}
        {count>24 && <span>Page {page} of {Math.ceil(count/24)}</span>}
        {page*24<count && <Link href={link(page+1)}>Next</Link>}
      </nav>
    </main>
    <Footer />
  </div>;
}
