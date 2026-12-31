import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'About Spraxe Bangladesh',
  description: 'Learn about Spraxe, the products we offer and how we serve shoppers in Bangladesh.',
  alternates: { canonical: '/about' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
