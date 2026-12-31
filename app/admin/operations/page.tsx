'use client';

import Link from 'next/link';
import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase/client';
import { Activity, ArrowUpRight, Bell, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Point = { d: string; sales: number; orders: number; costs: number };
type Expense = { id: string; spent_on: string; memo: string; kind: string; amount: number };
type EventRow = { id: number; at_time: string; email: string | null; actor: string | null;
  entity: string; event: string; target: string; old_values: Record<string, unknown>; new_values: Record<string, unknown> };
type Summary = {
  chart: Point[]; lowCount: number; pending: number; support: number; customers: number;
  repeat: number; cartCount: number; cartValue: number;
  carts: {full_name: string; last_change: string; value: number}[] | null;
  leaders: {full_name: string; purchases: number; spent: number}[] | null;
  expenses: Expense[] | null; history: EventRow[] | null;
  cases: {order_number: string; stage: string}[] | null;
  low: {name: string; stock_quantity: number}[] | null;
};
type Delivery = {number: string; status: string; stage: string; url: string | null; total: number; refund: number};
type Product = {id: string; name: string; price: number; stock_quantity: number; sku: string | null};
type Edit = {price: string; qty: string};
const format = new Intl.NumberFormat('en-BD', {maximumFractionDigits: 2});
const money = (n: number) => '৳' + format.format(n);
const day = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Dhaka' });
const instant = (d:string) => new Date(d).toLocaleString('en-GB', {timeZone: 'Asia/Dhaka', dateStyle:'medium', timeStyle:'short'});
const field = 'rounded-lg border border-slate-300 bg-white px-3 py-2 min-w-0 text-sm focus:ring-2 focus:ring-blue-500';
const card = 'rounded-2xl border bg-white p-4 sm:p-6 shadow-sm space-y-4 min-w-0';
const heading = 'font-semibold text-lg text-slate-950';
const tabs = ['Overview','Costs','Products','Delivery & returns','Activity'] as const;
const stages: Record<string,string[]> = {
  None: ['Requested'], Requested: ['Accepted','Declined'], Accepted: ['Received'], Received: ['Replaced','Refunded'],
};
const labels: Record<string,string> = {Requested:'Log return request',Accepted:'Accept return',Declined:'Decline return',
  Received:'Confirm goods received', Replaced:'Record replacement', Refunded:'Record completed refund'};
const details = (values: EventRow['new_values']) => Object.entries(values || {}).map(([k,v]) =>
  k.replaceAll('_',' ') + ' ' + (Array.isArray(v) ? v.join(', ') : String(v))).join(' · ');

export default function Operations() {
  const [tab, setTab] = useState<typeof tabs[number]>('Overview');
  const [period,setPeriod] = useState('day');
  const [data,setData] = useState<Summary>();
  const [loading,setLoading] = useState(true);
  const [problem,setProblem] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [number,setNumber] = useState('');
  const [order,setOrder] = useState<Delivery>();
  const [url,setUrl] = useState('');
  const [refund,setRefund] = useState('');
  const [query,setQuery] = useState('');
  const [rows,setRows] = useState<Product[]>([]);
  const [edits,setEdits] = useState<Record<string,Edit>>({});
  const [searched,setSearched] = useState(false);
  const [filter,setFilter] = useState('');
  const latest = useRef(0);
  const refresh = useCallback(async () => {
    const stamp = ++latest.current;
    setLoading(true);
    try {
      const {data: result,error} = await supabase.rpc('operations_summary',{period});
      if (latest.current !== stamp) return;
      if (error || !Array.isArray(result?.chart)) {
        setProblem(error?.code==='PGRST202' ? 'Operations needs the Supabase operations migration. Other admin tools remain available.'
          : 'Cannot load operations. Check your connection and management access.');
        setData(undefined);
      } else {
        setData(result);
        setProblem('');
      }
    } catch {
      if (latest.current===stamp) setProblem('Could not connect. Try refreshing.');
    } finally {
      if (latest.current===stamp) setLoading(false);
    }
  },[period]);
  useEffect(()=>{ void refresh(); },[refresh]);

  async function update(action:string,payload:object) {
    if (busy) return;
    setBusy(true); setNotice('');
    try {
      const {data: result,error} = await supabase.rpc('operations_update',{action,payload});
      if (error || !result) {
        setNotice(error?.code==='P0001' ? error.message : 'Could not save. Check the values and try again.');
        return;
      }
      if (result.number) {
        setOrder(result); setUrl(result.url || ''); setNumber(result.number); setRefund('');
      }
      if (action!=='lookup') {
        setNotice('Saved.');
        await refresh();
      }
      return true;
    } catch { setNotice('Connection interrupted. Refresh before retrying.'); }
    finally { setBusy(false); }
  }

  async function findProducts() {
    setBusy(true); setNotice(''); setEdits({}); setRows([]); setSearched(false);
    try {
      const q=query.trim().replace(/[^\p{L}\p{N} .-]/gu,'');
      let request=supabase.from('products').select('id,name,price,stock_quantity,sku').order('stock_quantity').order('id').limit(50);
      if(q) request=request.or('name.ilike.*'+q+'*,sku.ilike.*'+q+'*');
      const {data: list,error}=await request;
      if(error) throw error;
      setRows(list || []); setSearched(true);
    } catch { setNotice('Product search unavailable. Try again.'); }
    finally { setBusy(false); }
  }

  function lookup(n:string){
    setTab('Delivery & returns'); setOrder(undefined); setNumber(n);
    void update('lookup',{number:n.trim().toUpperCase()});
  }
  const totals = (data?.chart || []).reduce((s,p)=>({sales:s.sales+p.sales,costs:s.costs+p.costs,orders:s.orders+p.orders}),
    {sales:0,costs:0,orders:0});
  const peak=Math.max(1,...(data?.chart || []).flatMap(p=>[p.sales,p.costs]));
  const modified=rows.filter(row=>edits[row.id] && (Number(edits[row.id].price)!==Number(row.price) ||
    Number(edits[row.id].qty)!==row.stock_quantity || edits[row.id].qty===''));

  return <main className="min-h-screen bg-slate-50 text-sm text-slate-700">
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-7 md:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-3xl font-bold tracking-tight text-slate-950">Store operations</h1>
          <p className="mt-1">Management workspace · Bangladesh time</p></div>
        <div className="flex gap-2">
          <select aria-label="Reporting period" value={period} disabled={busy || loading} className={field}
            onChange={e=>{setData(undefined);setPeriod(e.target.value);}}>
            <option value="day">14 days</option><option value="week">12 weeks</option>
            <option value="month">12 months</option><option value="year">5 years</option>
          </select>
          <Button variant="outline" disabled={busy || loading} onClick={()=>void refresh()}>
            <RefreshCw className="mr-2 h-4 w-4"/>Refresh
          </Button>
        </div>
      </div>
      <nav className="flex flex-wrap gap-1 border-b" aria-label="Operations">
        {tabs.map(name=><button key={name} disabled={busy} aria-pressed={name===tab}
          onClick={()=>{setTab(name); setNotice('');}}
          className="border-b-2 border-transparent px-3 py-3 font-medium aria-pressed:border-blue-700 aria-pressed:text-blue-800 hover:bg-slate-100">{name}</button>)}
      </nav>
      {problem && <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4">{problem}</p>}
      {loading && <p role="status">Updating operations…</p>}
      {notice && <p role="status" className="rounded-xl bg-blue-50 p-4 text-blue-950">{notice}</p>}
      {data && tab==='Overview' && <>
        <section className="rounded-2xl bg-slate-950 p-5 text-white">
          <h2 className="mb-3 flex items-center gap-2 font-semibold"><Bell className="h-4 w-4"/>Needs attention</h2>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {[[data.pending,'Pending orders','/admin/orders'],[data.support,'Open tickets','/admin/support'],
              [data.lowCount,'Low stock','/admin/inventory'],[data.cartCount,'Inactive carts','#carts']].map(([count,title,href])=>
              <Link key={title} href={String(href)} className="rounded-xl bg-white/10 p-3 hover:bg-white/20">
                <ArrowUpRight className="float-right h-4 w-4"/><strong className="block text-xl">{count}</strong>{title}</Link>)}
          </div>
        </section>
        <section className={card}>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[['Delivered sales',money(totals.sales)],['Orders',totals.orders],['Recorded costs',money(totals.costs)],
              ['Estimated profit',money(totals.sales-totals.costs)]].map(([label,value])=>
              <div key={label}>{label}<div className="break-words text-xl font-semibold text-slate-950">{value}</div></div>)}
          </div>
          <div className="overflow-x-auto">
            <div className="flex gap-2" style={{minWidth:data.chart.length*70}}>
              {data.chart.map(p=><div key={p.d} className="flex-1 text-center text-xs">
                <div className="flex h-40 items-end justify-center gap-1 border-b">
                  <span className="w-5 rounded-t bg-blue-700" style={{height:100*p.sales/peak+'%'}}/>
                  <span className="w-5 rounded-t bg-amber-500" style={{height:100*p.costs/peak+'%'}}/>
                </div>
                <p className="my-1 font-medium">{period==='year'?p.d.slice(0,4):period==='month'?p.d.slice(0,7):p.d.slice(5)}</p>
                <p className="text-blue-800">{money(p.sales)}</p><p className="text-amber-800">{money(p.costs)}</p>
              </div>)}
            </div>
          </div>
          <p><span className="text-blue-800">Sales</span> by order date, including delivery and less recorded returns.
            {' '}<span className="text-amber-800">Costs</span> include only goods and expenses you enter. Record both for an accurate estimate.</p>
        </section>
        <div className="grid gap-4 md:grid-cols-2">
          <section className={card}><h2 className={heading}>Customer spending</h2>
            <p>{data.customers} registered buyers · {data.repeat} repeat buyers in this period</p>
            {data.leaders?.map((c,i)=><div key={i} className="flex justify-between gap-2">
              <span>{c.full_name || 'Customer'} · {c.purchases} orders</span><strong>{money(c.spent)}</strong></div>)}</section>
          <section className={card} id="carts"><h2 className={heading}>Inactive carts · {money(data.cartValue)}</h2>
            <p>Signed-in carts unchanged for 24 hours. Top ten by current value.</p>
            {data.carts?.map((c,i)=><div key={i} className="flex justify-between gap-2">
              <span>{c.full_name || 'Customer'} · {instant(c.last_change)}</span><strong>{money(c.value)}</strong></div>)}</section>
          <section className={card}><h2 className={heading}>Low stock</h2>
            <p>Up to 20 active products with five or fewer units.</p>
            {data.low?.map((p,i)=><div key={i} className="flex justify-between gap-2"><span>{p.name}</span><strong>{p.stock_quantity}</strong></div>) || <p>No low stock.</p>}</section>
          <section className={card}><h2 className={heading}>Open returns</h2>
            {data.cases?.map(c=><button key={c.order_number} disabled={busy} className="block text-blue-800 underline" onClick={()=>lookup(c.order_number)}>
              {c.order_number} · {c.stage}</button>) || <p>No open returns.</p>}</section>
        </div>
      </>}
      {data && tab==='Costs' && <section className={card}>
        <h2 className={heading}>Record a cost</h2>
        <form className="flex flex-wrap gap-2" onSubmit={async e=>{
          e.preventDefault(); const form=e.currentTarget;
          if(await update('cost',Object.fromEntries(new FormData(form)))) form.reset();
        }}>
          <input aria-label="Cost date" className={field} name="spent_on" type="date" defaultValue={day()} required max={day()}/>
          <select aria-label="Cost type" className={field} name="kind"><option>Goods</option><option>Expense</option></select>
          <input aria-label="Cost description" className={field+' grow'} name="memo" maxLength={120} placeholder="Description" required/>
          <input aria-label="Cost in taka" className={field} name="amount" type="number" min="0.01" step="0.01" placeholder="Amount in ৳" required/>
          <Button disabled={busy}>Add cost</Button>
        </form>
        <p>Latest 30 entries in this reporting period. Use Goods for the purchase cost of products sold.</p>
        {data.expenses?.map(e=><div key={e.id} className="flex flex-wrap items-center gap-3 border-t pt-3">
          <span className="grow">{e.spent_on} · {e.kind} · {e.memo}</span><strong>{money(e.amount)}</strong>
          <button disabled={busy} className="text-red-700" onClick={()=>{if(confirm('Remove this cost entry?'))void update('remove-cost',{id:e.id});}}>Remove</button></div>)}
      </section>}
      {data && tab==='Products' && <section className={card}>
        <h2 className={heading}>Bulk product editor</h2>
        <form className="flex gap-2" onSubmit={e=>{e.preventDefault(); if(!modified.length || confirm('Discard unsaved changes?')) void findProducts();}}>
          <input className={field+' grow'} value={query} onChange={e=>setQuery(e.target.value)} aria-label="Product name or SKU" placeholder="Name or SKU · leave blank for lowest stock"/>
          <Button disabled={busy}>Search</Button>
        </form>
        {searched && <form className="space-y-3" onSubmit={async e=>{
          e.preventDefault();
          if(!modified.length || !confirm('Save price and stock changes for '+modified.length+' products?'))return;
          const payload=modified.map(p=>({id:p.id,old_qty:p.stock_quantity,old_price:p.price,qty:Number(edits[p.id].qty),price:Number(edits[p.id].price)}));
          if(await update('products',payload)) { setEdits({});setRows([]);setSearched(false); }
        }}>
          <p>{rows.length} results · First 50 matches by stock. Saving checks that prices and stock have not changed.</p>
          {rows.map(p=>{
            const values=edits[p.id] || {price:String(p.price),qty:String(p.stock_quantity)};
            return <div key={p.id} className="grid items-center gap-2 border-t pt-2 sm:grid-cols-[1fr_9rem_9rem]">
              <span>{p.name} · {p.sku}</span>
              {(['price','qty'] as const).map(k=><label key={k}>{k==='price'?'Price ৳':'Stock'}
                <input className={field+' w-full'} type="number" step={k==='price'?'0.01':'1'} min={k==='price'?0.01:0}
                  value={values[k]} required disabled={busy} onChange={e=>setEdits({...edits,[p.id]:{...values,[k]:e.target.value}})}/></label>)}
            </div>;
          })}
          <Button disabled={!modified.length || busy}>Save {modified.length} changes</Button>
        </form>}
      </section>}
      {data && tab==='Delivery & returns' && <section className={card}>
        <h2 className={heading}>Find an order</h2>
        <form className="flex gap-2" onSubmit={e=>{e.preventDefault();lookup(number);}}>
          <input className={field+' grow'} required disabled={busy} value={number} onChange={e=>{setNumber(e.target.value);setOrder(undefined);}} placeholder="Order number" aria-label="Order number"/>
          <Button disabled={busy}>Look up</Button>
        </form>
        {order && <>
          <p className="font-semibold">{order.number} · {order.status} · {money(order.total)}</p>
          <form className="space-y-2" onSubmit={e=>{e.preventDefault();void update('tracking',{number:order.number,url:url.trim()});}}>
            <label className="block">Courier tracking link · visible to the customer. Clear to remove.
              <input type="url" value={url} pattern="https://.+" maxLength={1000} className={field+' mt-2 w-full'} placeholder="https://courier.example/track/123"
                onChange={e=>setUrl(e.target.value)}/></label>
            <Button disabled={busy || (order.url || '')===url}>Save link</Button>
          </form>
          <h3 className={heading}>Return · {order.stage}</h3>
          {order.refund>0 && <p>{money(order.refund)} recorded.</p>}
          {order.stage==='Received' && <>
            <p>Record a refund only after sending the money. This does not transfer funds or restock goods.</p>
            <input aria-label="Amount already refunded" type="number" placeholder="Refund in ৳" min="0.01" max={order.total}
              step="0.01" className={field} value={refund} onChange={e=>setRefund(e.target.value)}/>
          </>}
          <div className="flex flex-wrap gap-2">
            {(order.stage!=='None' || ['delivered','refund_requested'].includes(order.status)) &&
              stages[order.stage]?.map(stage=><Button key={stage} disabled={busy || (stage==='Refunded' && !(Number(refund)>0 && Number(refund)<=order.total))}
                onClick={()=>{if(confirm(labels[stage]+' for '+order.number+'?')) void update('return',{number:order.number,stage,refund});}}>{labels[stage]}</Button>)}
          </div>
        </>}
      </section>}
      {data && tab==='Activity' && <section className={card}>
        <h2 className={heading}><Activity className="mr-2 inline h-5 w-5"/>Recent changes</h2>
        <input className={field+' w-full'} value={filter} onChange={e=>setFilter(e.target.value)} aria-label="Filter activity" placeholder="Filter latest 100 events by email, order number, product or action"/>
        {data.history?.filter(e=>[e.email,e.entity,e.target,e.event].join(' ').toLowerCase().includes(filter.trim().toLowerCase())).map(e=>
          <div key={e.id} className="space-y-1 break-words border-t pt-3">
            <strong>{e.entity} · {e.target} · {e.event}</strong>
            <p>{instant(e.at_time)} · {e.email || e.actor || 'System'}</p>
            <p>{details(e.old_values)} {e.old_values && '→'} {details(e.new_values)}</p>
          </div>)}
      </section>}
    </div>
  </main>;
}
