'use client';

import { useLocale } from '@/components/locale-provider';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCart } from '@/lib/cart/cart-context';
import { SafeImage } from '@/components/ui/safe-image';
import { Button } from '@/components/ui/button';
import { Truck, RefreshCw, PackageCheck } from 'lucide-react';

const key = 'spraxe:stock-watch';
function watches(): string[] {
  try {
    const entries = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(entries) ? entries.filter(id => typeof id === 'string').slice(0, 30) : [];
  } catch { return []; }
}

export function WatchStock({ id }: { id: string }) {
  const { t } = useLocale();
  const [active,setActive] = useState(false);
  const [error,setError] = useState(false);
  useEffect(()=>setActive(watches().includes(id)),[id]);
  function toggle() {
    try {
      const next = watches().filter(i => i!==id);
      if (!active) next.unshift(id);
      localStorage.setItem(key, JSON.stringify(next.slice(0,30)));
      setActive(!active);
    } catch { setError(true); }
  }
  return <div className="mt-2 text-sm">
    <Button variant="outline" type="button" aria-pressed={active} onClick={toggle}>
      {active ? t("Stop watching") : t("Notify me when available")}
    </Button>
    <p className="mt-1" role="status">{error ? t("Allow browser storage to save alerts.") : t("Stock alerts appear on the homepage when you return on this device.")}</p>
  </div>;
}

export function StockAlerts() {
  const { t } = useLocale();
  const [rows,setRows] = useState<{id:string;name:string;slug:string}[]>([]);
  useEffect(()=>{
    let active = true;
    async function check() {
      const ids = watches();
      if (!ids.length) return;
      const { supabase } = await import('@/lib/supabase/client');
      const {data} = await supabase.from('products').select('id,name,slug').in('id', ids)
        .eq('is_active',true).eq('approval_status','approved').gt('stock_quantity',0);
      if (active) setRows(data || []);
    }
    void check();
    window.addEventListener('focus',check);
    return ()=>{active=false; window.removeEventListener('focus',check);};
  },[]);
  if (!rows.length) return null;
  return <aside role="status" className="mx-auto w-full max-w-7xl space-y-2 bg-emerald-50 p-4 text-sm text-emerald-950">
    <strong>{t("Back in stock")}</strong>
    {rows.map(p=><div key={p.id} className="flex justify-between gap-4">
      <Link className="underline" href={'/products/'+p.slug}>{p.name}</Link>
      <button onClick={()=>{
        try { localStorage.setItem(key,JSON.stringify(watches().filter(id=>id!==p.id))); } catch {}
        setRows(prev=>prev.filter(r=>r.id!==p.id));
      }}>{t("Dismiss")}</button>
    </div>)}
  </aside>;
}

export function ShoppingLinks() {
  const { t } = useLocale();
  return <nav aria-label={t("Shopping help")} className="mx-auto flex w-full max-w-7xl justify-around gap-2 px-3 pb-4 text-center text-xs text-blue-950 md:text-sm">
    <Link href="/faq" prefetch={false} className="flex flex-col items-center gap-1 hover:underline sm:flex-row"><Truck size={18}/>{t("Delivery & payment")}</Link>
    <Link href="/returns" prefetch={false} className="flex flex-col items-center gap-1 hover:underline sm:flex-row"><RefreshCw size={18}/>{t("Returns policy")}</Link>
    <Link href="/track-order" prefetch={false} className="flex flex-col items-center gap-1 hover:underline sm:flex-row"><PackageCheck size={18}/>{t("Track order")}</Link>
  </nav>;
}

type Pair = {id:string;name:string;price:number;images:string[];slug:string};

export function Together({product}: {product: Pair}) {
  const { t } = useLocale();
  const { addToCart,items } = useCart();
  const [pairs,setPairs] = useState<Pair[]>([]);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  useEffect(()=>{
    let active=true;
    async function load(){
      const { supabase } = await import('@/lib/supabase/client');
      const { data: ids } = await supabase.rpc('storefront_pairs',{product:product.id});
      if (!active || !ids?.length) return;
      const {data} = await supabase.from('products').select('id,name,slug,images,price')
        .in('id',ids).eq('is_active',true).eq('approval_status','approved')
        .is('size_chart',null).gt('stock_quantity',0);
      if (active && data) setPairs(data);
    }
    void load();
    return ()=>{active=false;};
  },[product.id]);
  async function add(pair: Pair) {
    setBusy(true);
    try {
      for (const id of [product.id,pair.id]) {
        if (!items.some(item=>item.product_id===id)) await addToCart(id,1);
      }
      setMessage('Both products are in your cart.');
    } catch {setMessage('Could not add both products. Check your cart before trying again.');}
    finally {setBusy(false);}
  }
  if (!pairs.length) return null;
  return <section className="rounded-2xl border bg-slate-50 p-5">
    <h2 className="mb-3 text-xl font-bold">{t("Frequently bought together")}</h2>
    <p className="text-sm">Pair {product.name} with one of these items.</p>
    {pairs.map(pair=><div key={pair.id} className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3">
      <Link className="flex flex-1 items-center gap-3 font-medium hover:underline" href={'/products/'+pair.slug}>
        {pair.images?.[0] && <SafeImage alt="" width={60} height={60} src={pair.images[0]}/>}
        {pair.name}
      </Link>
      <span>{t("Pair total ৳")}{(Number(product.price)+Number(pair.price)).toLocaleString('en-BD')}</span>
      <Button disabled={busy} onClick={()=>add(pair)}>{t("Add both")}</Button>
    </div>)}
    {message && <p role="status" className="mt-3 text-sm">{message} <Link className="underline" href="/cart">{t("View cart")}</Link></p>}
  </section>;
}

export function Spotlight({end,children}: {end: string;children: React.ReactNode}) {
  const { t } = useLocale();
  const [seconds,setSeconds] = useState(0);
  useEffect(()=>{
    const time = Date.parse(end);
    if (!Number.isFinite(time)) return;
    const update=()=>setSeconds(Math.max(0,Math.ceil((time-Date.now())/1000)));
    update();
    const timer = window.setInterval(()=>{
      update();
      if (Date.now()>=time) window.clearInterval(timer);
    },1000);
    return ()=>window.clearInterval(timer);
  },[end]);
  if (!seconds) return null;
  const clock = [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
  return <section className="mx-auto w-full max-w-7xl px-3 py-5">
    <div className="rounded-2xl bg-amber-50 p-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-amber-950">{t("Flash sale spotlight")}</h2>
        <span className="rounded-lg bg-amber-950 px-3 py-2 text-sm tabular-nums text-white">{t("Spotlight ends in")} {clock}</span>
      </div>
      {children}
    </div>
  </section>;
}
