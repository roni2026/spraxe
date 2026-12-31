'use client';

import { AdminSecurity } from './security';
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
  if (keys.includes('mfa-required')) return <AdminSecurity challenge />;
  if (path === '/admin/security' && keys.length) return <AdminSecurity />;
  const home = path === '/admin';
  const allowed = (path === '/admin/operations' && keys.includes('access')) ||
    (path === '/admin/storefront' && keys.includes('featured')) || keys.some(key => path === featureLink(key) ||
    (key === 'support' && /^\/admin\/support\/[^/]+$/.test(path)));
  const legacy = keys.includes('legacy-dashboard');
  if (legacy && path === '/admin/access') return (
    <main className="mx-auto max-w-xl space-y-4 p-8">
      <Link href="/admin" className="underline">Back to dashboard</Link>
      <h1 className="text-2xl font-bold">Finish staff permissions setup</h1>
      <p>Supabase could not find the staff permissions function. The database owner needs to apply the staff access migration before anyone can assign permissions.</p>
      <p>Once setup is complete, refresh this page.</p>
      <button className="rounded-lg bg-blue-900 px-4 py-2 text-white" onClick={() => window.location.reload()}>Check again</button>
    </main>
  );
  if (home && (legacy || keys.includes('access'))) return <>
    {legacy && <aside role="status" className="bg-amber-50 px-5 py-3 text-sm text-amber-950">
      Limited admin access. Some data and actions may be unavailable until Supabase setup is complete.{' '}
      <Link className="underline" href="/admin/access">View setup details</Link>
    </aside>}
    {children}
  </>;
  if (allowed) return <>
    <nav aria-label="Staff shortcuts" className="flex gap-4 overflow-x-auto whitespace-nowrap bg-slate-950 px-5 py-3 text-sm text-white">
      <Link href="/admin" className="font-semibold">Workspace</Link>
      {Object.entries(features).filter(([key]) => keys.includes(key)).map(([key, label]) =>
        <Link key={key} prefetch={false} href={featureLink(key)} aria-current={path === featureLink(key) ? 'page' : undefined}
          className="text-slate-300 hover:text-white aria-[current=page]:text-white aria-[current=page]:underline">{label}</Link>)}
      <Link href="/admin/security">Security</Link>
      {keys.includes('featured') && <Link href="/admin/storefront">Homepage</Link>}
      {keys.includes('access') && <Link href="/admin/operations">Operations</Link>}
      {keys.includes('access') && <Link prefetch={false} href="/admin/access">Staff permissions</Link>}
    </nav>
    {children}
  </>;

  return <main className="mx-auto max-w-3xl px-6 py-12">
    <Link href="/" className="text-sm underline">Back to store</Link>
    <h1 className="my-5 text-3xl font-semibold">Staff workspace</h1>
    {(!home || !keys.length) && <p className="mb-5">This account does not have access to that page.</p>}
    {!!keys.length && <Link className="underline" href="/admin/security">Account security</Link>}
    {keys.includes('featured') && <Link className="ml-4 underline" href="/admin/storefront">Homepage settings</Link>}
    <div className="grid gap-3 sm:grid-cols-2">
      {Object.entries(features).filter(([key]) => keys.includes(key)).map(([key, label]) =>
        <Link className="rounded-xl border bg-white p-5 font-medium hover:border-blue-500" key={key} href={featureLink(key)}>{label} →</Link>)}
    </div>
  </main>;
}
