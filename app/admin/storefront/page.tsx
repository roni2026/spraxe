'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { labels, sections, sectionOrder, type Section } from '@/components/home/storefront';
import { Button } from '@/components/ui/button';

function dhaka(value: string | null) {
  return value ? new Date(Date.parse(value) + 6 * 3600000).toISOString().slice(0, 16) : '';
}

type Settings = {
  sections: Section[];
  hidden: Section[];
  campaign_start: string | null;
  campaign_end: string | null;
  campaign_slugs: string[];
};

export default function StorefrontManager() {
  const [order, setOrder] = useState(sections);
  const [hidden, setHidden] = useState<Section[]>([]);
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [slugs, setSlugs] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('Loading homepage settings…');
  useEffect(() => {
    let active = true;
    void supabase.from('storefront_settings').select('*').eq('id', 1).single().then(({data,error}: {data: Settings | null; error: unknown}) => {
      if (!active) return;
      if (error || !data) {
        setMessage('Could not read settings. Check the storefront migration and your featured images permission.');
        return;
      }
      setOrder(sectionOrder(data.sections));
      setHidden(data.hidden);
      setStart(dhaka(data.campaign_start));
      setEnd(dhaka(data.campaign_end));
      setSlugs(data.campaign_slugs.join('\n'));
      setMessage('');
      setLoaded(true);
    });
    return () => { active = false; };
  }, []);

  function move(index: number, step: number) {
    const next = [...order];
    const [item] = next.splice(index, 1);
    next.splice(index + step, 0, item);
    setOrder(next);
  }

  async function save() {
    const list = Array.from(new Set(slugs.split(/\s+/).filter(Boolean)));
    if (list.length > 12 || list.some(s => /[/?#]/.test(s))) {
      setMessage('Enter up to 12 product slugs, without the website address.');
      return;
    }
    if ((start || end || list.length) && (!start || !end || start >= end || !list.length)) {
      setMessage('Choose a start, a later end and at least one product, or clear all three fields.');
      return;
    }
    setSaving(true);
    try {
      const {error} = await supabase.from('storefront_settings').update({
        sections: order, hidden,
        campaign_start: start ? start + ':00+06:00' : null,
        campaign_end: end ? end + ':00+06:00' : null,
        campaign_slugs: list,
      }).eq('id', 1).select('id').single();
      setMessage(error ? 'Settings could not be saved. Check your permissions and retry.' :
        'Saved. The homepage updates after its five-minute cache refresh.');
    } finally { setSaving(false); }
  }

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 text-slate-900">
    <div className="flex justify-between gap-4 text-sm text-blue-800">
      <Link href="/admin/featured">Manage banners</Link><Link href="/">View store →</Link>
    </div>
    <h1 className="text-3xl font-bold">Homepage manager</h1>
    {loaded && <>
      <section className="rounded-2xl border bg-white p-5">
        <h2 className="text-lg font-semibold">Product sections</h2>
        <p className="mb-4 text-sm text-slate-600">Choose what appears below the category grid. Sections with no eligible products may be hidden.</p>
        {order.map((key,i) => <div key={key} className="flex items-center gap-2 border-t py-3">
          <label className="flex flex-1 items-center gap-3"><input type="checkbox" checked={!hidden.includes(key)}
            onChange={e => setHidden(e.target.checked ? hidden.filter(h=>h!==key) : [...hidden,key])}/>{labels[key]}</label>
          <Button variant="outline" disabled={!i} aria-label={'Move up '+labels[key]} onClick={()=>move(i,-1)}>↑</Button>
          <Button variant="outline" disabled={i===order.length-1} aria-label={'Move down '+labels[key]} onClick={()=>move(i,1)}>↓</Button>
        </div>)}
      </section>
      <section className="space-y-4 rounded-2xl border bg-white p-5">
        <h2 className="text-lg font-semibold">Flash sale spotlight</h2>
        <p className="text-sm text-slate-600">Only approved items in stock with a price below retail appear. The timer ends the spotlight. Change actual prices in inventory.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Starts in Dhaka<input type="datetime-local" className="mt-1 block w-full rounded border p-2" value={start} onChange={e=>setStart(e.target.value)}/></label>
          <label>Ends in Dhaka<input type="datetime-local" className="mt-1 block w-full rounded border p-2" value={end} onChange={e=>setEnd(e.target.value)}/></label>
        </div>
        <label className="block">Product slugs, one per line<textarea rows={4} className="mt-1 block w-full rounded border p-3" placeholder="hy320-android-projector" value={slugs} onChange={e=>setSlugs(e.target.value)}/></label>
        <button type="button" className="text-sm text-blue-800 underline" onClick={()=>{setStart('');setEnd('');setSlugs('');}}>Clear campaign</button>
      </section>
      <Button disabled={saving} onClick={save}>{saving ? 'Saving…' : 'Save homepage'}</Button>
    </>}
    <p role="status" className="text-sm">{message}</p>
  </main>;
}
