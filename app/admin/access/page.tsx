'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { features } from '@/lib/auth/admin';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type Grant = { email: string; permissions: string[] };

export default function StaffAccess() {
  const [rows, setRows] = useState<Grant[]>([]);
  const [email, setEmail] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');
  const [ready, setReady] = useState(false);
  const [filter, setFilter] = useState('');
  const visible = rows.filter(row => row.email.includes(filter.trim().toLowerCase()) ||
    row.permissions.some(key => features[key as keyof typeof features]?.toLowerCase().includes(filter.trim().toLowerCase())));
  const address = email.trim().toLowerCase();
  const existing = rows.find(row => row.email === address);
  const protectedAccount = ['roni@spraxe.com', 'yeamin@spraxe.com'].includes(address);

  async function load() {
    const { data, error } = await supabase.rpc('list_staff_access');
    setReady(!error);
    if (error) setMessage('Could not load staff permissions. Refresh to retry.');
    else setRows(data ?? []);
    setBusy(false);
  }
  useEffect(() => { void load(); }, []);

  function edit(value: string) {
    setEmail(value);
    setSelected(rows.find(row => row.email === value.trim().toLowerCase())?.permissions ?? []);
    setMessage('');
  }

  async function save(keys: string[]) {
    if (!ready || !address || busy || protectedAccount) return;
    if (!keys.length && !window.confirm('Remove all staff access for ' + address + '?')) return;
    setBusy(true);
    const { error } = await supabase.rpc('set_staff_access', { address, keys });
    if (error) {
      setMessage(error.message);
      setBusy(false);
      return;
    }
    setMessage((keys.length ? 'Saved permissions for ' : 'Removed access for ') + address);
    setEmail('');
    setSelected([]);
    await load();
  }

  return <main className="mx-auto max-w-3xl space-y-6 px-5 py-10">
    <Link href="/admin" className="text-sm underline">← Admin dashboard</Link>
    <h1 className="text-3xl font-bold">Staff permissions</h1>
    <p className="text-sm text-slate-600">Roni (developer) and Yeamin (owner) always manage staff. Only Roni can run SQL. Staff must first register and verify their email.</p>
    <form className="space-y-5 rounded-2xl border bg-white p-6" onSubmit={e => { e.preventDefault(); void save(selected); }}>
      <label className="block font-medium">Staff email
        <Input className="mt-2" required type="email" value={email} disabled={!ready || busy} onChange={e => edit(e.target.value)} placeholder="name@example.com" />
      </label>
      {protectedAccount && <p>This account has permanent access.</p>}
      <fieldset disabled={!ready || busy || protectedAccount} className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-3 font-medium">Allowed features</legend>
        {Object.entries(features).map(([key, label]) =>
          <label key={key} className="flex items-center gap-3 rounded-lg border p-3">
            <input type="checkbox" checked={selected.includes(key)} onChange={e => setSelected(e.target.checked ? [...selected, key] : selected.filter(k => k !== key))} />
            {label}
          </label>)}
      </fieldset>
      <div className="flex flex-wrap gap-3">
        <Button disabled={!ready || !selected.length || busy || protectedAccount}>{existing ? 'Save changes' : 'Grant access'}</Button>
        {existing && <Button type="button" variant="destructive" disabled={busy} onClick={() => save([])}>Revoke all</Button>}
      </div>
      <p role="status" className="text-sm">{busy ? 'Updating…' : message}</p>
    </form>
    <h2 className="text-xl font-semibold">Current staff ({rows.length})</h2>
    {!!rows.length && <Input type="search" aria-label="Find staff" placeholder="Search by email or feature" value={filter} onChange={e => setFilter(e.target.value)} />}
    {!!rows.length && !visible.length && <p>No matching staff.</p>}
    {ready && !rows.length && <p>No staff permissions granted yet.</p>}
    {visible.map(row => <button type="button" key={row.email} disabled={busy} className="block w-full rounded-xl border p-4 text-left hover:border-blue-500" onClick={() => { edit(row.email); window.scrollTo(0, 0); }}>
      <strong>{row.email}</strong> · Edit
      <span className="mt-1 block text-sm text-slate-600">{row.permissions.map(k => features[k as keyof typeof features]).join(', ')}</span>
    </button>)}
  </main>;
}
