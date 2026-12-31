import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Featured Products in Bangladesh',
  description: 'Browse featured products selected by Spraxe and compare current prices in Bangladesh.',
  alternates: { canonical: '/featured' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
