import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Customer Support',
  description: 'Get help with a Spraxe order or contact our support team.',
  alternates: { canonical: '/support' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
