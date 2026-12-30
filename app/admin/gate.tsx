'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { features, featureLink } from '@/lib/auth/admin';
import { useAuth } from '@/lib/auth/auth-context';

export function AdminGate({ children }: { children: React.ReactNode }) {
  const { user, permissions, loading, profile, accessUnavailable } = useAuth();
  const path = usePathname().replace(/\/$/, '');
  if (loading || (user && !permissions)) return <p className="p-8">Checking access…</p>;
  if (!user) return <Link className="block p-8 underline" href="/login">Sign in to continue</Link>;
  const keys = permissions ?? [];
  if (path === '/admin/products/new' && profile?.id === user.id && profile.role === 'seller') return children;
  if (accessUnavailable) return (
    <main className="mx-auto max-w-lg space-y-4 p-8">
      <h1 className="text-xl font-semibold">We couldn’t check staff permissions</h1>
      <p>Try again in a moment. If this continues, ask the store owner to check the Supabase permissions setup.</p>
      <button className="rounded-lg bg-blue-900 px-4 py-2 text-white" onClick={() => window.location.reload()}>Try again</button>
      <Link className="ml-4 underline" href="/">Back to store</Link>
    </main>
  );
  const home = path === '/admin';
  const allowed = keys.some(key => path === featureLink(key) ||
    (key === 'support' && /^\/admin\/support\/[^/]+$/.test(path)));
  if (home && keys.includes('access')) return children;
  if (allowed) return <>
    <nav aria-label="Staff shortcuts" className="flex gap-4 overflow-x-auto whitespace-nowrap bg-slate-950 px-5 py-3 text-sm text-white">
      <Link href="/admin" className="font-semibold">Workspace</Link>
      {Object.entries(features).filter(([key]) => keys.includes(key)).map(([key, label]) =>
        <Link key={key} prefetch={false} href={featureLink(key)} aria-current={path === featureLink(key) ? 'page' : undefined}
          className="text-slate-300 hover:text-white aria-[current=page]:text-white aria-[current=page]:underline">{label}</Link>)}
      {keys.includes('access') && <Link prefetch={false} href="/admin/access">Staff permissions</Link>}
    </nav>
    {children}
  </>;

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
