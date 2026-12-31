import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Returns and Refunds',
  description: 'Check return eligibility and learn how to request a replacement or refund from Spraxe.',
  alternates: { canonical: '/returns' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
