import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sell on Spraxe',
  description: 'Apply to become a Spraxe seller and manage your product listings and inventory.',
  alternates: { canonical: '/sell' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
