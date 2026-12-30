'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { features, featureLink } from '@/lib/auth/admin';
import { useAuth } from '@/lib/auth/auth-context';

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user, permissions, loading, profile } = useAuth();
  const path = usePathname().replace(/\/$/, '');
  if (loading || (user && !permissions)) return <p className="p-8">Checking access…</p>;
  if (!user) return <Link className="block p-8 underline" href="/login">Sign in to continue</Link>;
  const keys = permissions ?? [];
  if (path === '/admin/products/new' && profile?.id === user.id && profile.role === 'seller') return children;
  const home = path === '/admin';
  const allowed = keys.some(key => path === featureLink(key) ||
    (key === 'support' && /^\/admin\/support\/[^/]+$/.test(path)));
  if ((home && keys.includes('access')) || allowed) return children;

  return <main className="mx-auto max-w-3xl px-6 py-12">
    <Link href="/" className="text-sm underline">Back to store</Link>
    <h1 className="my-5 text-3xl font-semibold">Staff workspace</h1>
    {(!home || !keys.length) && <p className="mb-5">This account does not have access to that page.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      {Object.entries(features).filter(([key]) => keys.includes(key)).map(([key, label]) =>
        <Link className="rounded-xl border bg-white p-5 font-medium hover:border-blue-500" key={key} href={featureLink(key)}>{label} →</Link>)}
    </div>
  </main>;
}
