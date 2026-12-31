export function Pager({page,total,change}:{page:number;total:number;change:(value:number)=>void}) {
  return <nav aria-label="Results" className="mb-4 flex items-center gap-4 text-sm">
    <button className="rounded-lg border bg-white p-2 disabled:opacity-40" disabled={!page} onClick={()=>change(page-1)}>Previous</button>
    <span>{total} results · Page {page+1} of {Math.max(1,Math.ceil(total/40))}</span>
    <button className="rounded-lg border bg-white p-2 disabled:opacity-40" disabled={(page+1)*40>=total} onClick={()=>change(page+1)}>Next</button>
  </nav>
}
