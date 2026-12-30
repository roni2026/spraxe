import type { Metadata } from 'next';
import { getListingCategories } from '@/lib/listing-data.server';
import CategoriesPageClient from '@/components/categories/categories-page-client';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'Shop by Category in Bangladesh',
  description: 'Browse power banks, headphones, watches, computer accessories, clothing and home appliances by category at Spraxe.',
  alternates: { canonical: '/categories' },
};

export default async function CategoriesPage() {
  return <CategoriesPageClient initialCategories={await getListingCategories()} />;
}
