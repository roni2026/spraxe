begin;
-- Operations is reserved for management. No direct client access to internal tables.
create table spraxe_private.cost_entries (
 id uuid primary key default gen_random_uuid(), spent_on date not null,
 kind text not null check(kind in ('Goods','Expense')), memo text not null check(length(memo) between 1 and 120),
 amount numeric(14,2) not null check(amount>0 and amount<1000000000000)
);
create table spraxe_private.fulfilment (
 order_id uuid primary key references public.orders(id) on delete cascade,
 courier_url text check(length(courier_url)<=1000 and courier_url ~ '^https://[a-zA-Z0-9.-]+/[^[:space:]]*$'),
 stage text not null default 'None' check(stage in ('None','Requested','Accepted','Received','Replaced','Refunded','Declined')),
 refund numeric(14,2) not null default 0 check(refund>=0), updated_at timestamptz not null default now()
);
create table spraxe_private.activity (
 id bigint generated always as identity primary key, at_time timestamptz not null default now(),
 actor uuid, entity text not null, event text not null, target text, old_values jsonb,new_values jsonb
);
alter table spraxe_private.cost_entries enable row level security;
alter table spraxe_private.fulfilment enable row level security;
alter table spraxe_private.activity enable row level security;
revoke all on spraxe_private.cost_entries, spraxe_private.fulfilment, spraxe_private.activity from public,anon,authenticated;
-- Explicit field allowlist avoids logging addresses, transaction codes or tracking URLs.
create function spraxe_private.record_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 before_row jsonb:=to_jsonb(old); after_row jsonb:=to_jsonb(new);
 item jsonb:=coalesce(after_row,before_row); prior jsonb; current_values jsonb;
 fields text[]:=array['status','payment_status','price','stock_quantity','is_active','advance_verified_at','permissions','stage','refund','amount','kind'];
begin
 select jsonb_object_agg(key,value) into prior from jsonb_each(before_row) where key=any(fields);
 select jsonb_object_agg(key,value) into current_values from jsonb_each(after_row) where key=any(fields);
 if tg_op='UPDATE' and prior is not distinct from current_values and tg_table_name<>'fulfilment' then return null; end if;
 insert into spraxe_private.activity(actor,entity,event,target,old_values,new_values)
 values(auth.uid(),tg_table_name,tg_op,coalesce(item->>'order_number',item->>'name',item->>'order_id',item->>'id',item->>'user_id'),prior,current_values);
 return null;
end $$;
create trigger order_activity after insert or update or delete on public.orders for each row execute function spraxe_private.record_change();
create trigger stock_activity after insert or update or delete on public.products for each row execute function spraxe_private.record_change();
create trigger access_activity after insert or update or delete on spraxe_private.staff for each row execute function spraxe_private.record_change();
create trigger cost_activity after insert or update or delete on spraxe_private.cost_entries for each row execute function spraxe_private.record_change();
create trigger delivery_activity after insert or update or delete on spraxe_private.fulfilment for each row execute function spraxe_private.record_change();

create function public.track_fulfilment(lookup_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('url',f.courier_url,'stage',coalesce(f.stage,'None'),'refund',coalesce(f.refund,0),
   'advance_verified', (to_jsonb(o)->>'advance_verified_at') is not null)
 from public.orders o left join spraxe_private.fulfilment f on f.order_id=o.id where o.id=lookup_id
$$;
revoke all on function public.track_fulfilment(uuid) from public,anon,authenticated;
grant execute on function public.track_fulfilment(uuid) to service_role;

create function public.operations_summary(period text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 today date:=(now() at time zone 'Asia/Dhaka')::date;
 start_day date;
begin
 if not coalesce('access'=any(public.my_admin_features()),false) then raise insufficient_privilege; end if;
 start_day:=case period when 'day' then today-13 when 'week' then date_trunc('week',today)::date-77
   when 'month' then (date_trunc('month',today)-interval '11 months')::date
   when 'year' then (date_trunc('year',today)-interval '4 years')::date end;
 if start_day is null then raise exception 'Invalid interval'; end if;
 return (
 with sales as (
   select o.user_id, o.order_number, o.total-coalesce(f.refund,0) amount,
     date_trunc(period,o.created_at at time zone 'Asia/Dhaka')::date d
   from public.orders o left join spraxe_private.fulfilment f on f.order_id=o.id
   where o.status='delivered' and o.created_at>=start_day::timestamp at time zone 'Asia/Dhaka'
 ), totals as (
   select d,sum(amount) as sales,count(*) as orders from sales group by d
 ), costs as (
   select date_trunc(period,spent_on::timestamp)::date d,sum(amount) as costs
   from spraxe_private.cost_entries where spent_on between start_day and today group by 1
 ), chart as (
   select g::date d,coalesce(t.sales,0) sales,coalesce(t.orders,0) orders,coalesce(c.costs,0) costs
   from generate_series(start_day::timestamp,today::timestamp,('1 '||period)::interval) g
   left join totals t on t.d=g::date left join costs c on c.d=g::date
 ), buyers as (
   select user_id,count(*) purchases,sum(amount) spent from sales where user_id is not null group by user_id
 ), carts as (
   select c.user_id, max(coalesce(c.updated_at,c.created_at)) last_change,sum(c.quantity*p.price) value
   from public.cart_items c join public.products p on p.id=c.product_id where c.user_id is not null
   group by c.user_id having max(coalesce(c.updated_at,c.created_at)) < now()-interval '24 hours'
 ), stock as (
   select name,stock_quantity from public.products where is_active and stock_quantity<=5
 )
 select jsonb_build_object(
   'chart',(select jsonb_agg(chart order by d) from chart),
   'customers',(select count(*) from buyers),'repeat',(select count(*) from buyers where purchases>1),
   'leaders',(select jsonb_agg(x) from (select p.full_name,b.purchases,b.spent from buyers b left join public.profiles p on p.id=b.user_id order by spent desc limit 10)x),
   'cartCount',(select count(*) from carts),'cartValue',(select coalesce(sum(value),0) from carts),
   'carts',(select jsonb_agg(x) from (select p.full_name,c.last_change,c.value from carts c left join public.profiles p on p.id=c.user_id order by c.value desc limit 10)x),
   'lowCount',(select count(*) from stock),
   'low',(select jsonb_agg(x) from (select * from stock order by stock_quantity,name limit 20)x),
   'pending',(select count(*) from public.orders where status='pending'),
   'support',(select count(*) from public.support_tickets where status in ('open','in_progress')),
   'cases',(select jsonb_agg(x) from (select o.order_number,f.stage from spraxe_private.fulfilment f join public.orders o on o.id=f.order_id where f.stage in ('Requested','Accepted','Received') order by f.updated_at limit 30)x),
   'expenses',(select jsonb_agg(x) from (select * from spraxe_private.cost_entries where spent_on between start_day and today order by spent_on desc,id limit 30)x),
   'history',(select jsonb_agg(x) from (select a.*,u.email from spraxe_private.activity a left join auth.users u on u.id=a.actor order by a.id desc limit 100)x)
 ));
end $$;

create function public.operations_update(action text, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 item record; sale public.orders%rowtype; delivery spraxe_private.fulfilment%rowtype; next_stage text; refund_amount numeric;
begin
 if not coalesce('access'=any(public.my_admin_features()),false) then raise insufficient_privilege; end if;
 if action='cost' then
   if (payload->>'spent_on')::date>(now() at time zone 'Asia/Dhaka')::date then raise exception 'Future cost'; end if;
   insert into spraxe_private.cost_entries(spent_on,kind,memo,amount)
     values((payload->>'spent_on')::date,payload->>'kind',trim(payload->>'memo'),(payload->>'amount')::numeric);
 elsif action='remove-cost' then
   delete from spraxe_private.cost_entries where id=(payload->>'id')::uuid;
 elsif action='products' then
   if jsonb_array_length(payload) not between 1 and 50 then raise exception 'Select 1 to 50 products'; end if;
   for item in select * from jsonb_to_recordset(payload) as x(id uuid,price numeric,qty int,old_price numeric,old_qty int) order by id loop
     update public.products p set price=item.price, stock_quantity=item.qty
     where p.id=item.id and p.stock_quantity=item.old_qty and p.price=item.old_price
       and item.price between 0.01 and 99999999 and item.qty between 0 and 9999999;
     if not found then raise exception 'Stock or prices changed. Search again.'; end if;
   end loop;
 elsif action in ('lookup','tracking','return') then
   select * into sale from public.orders where order_number=trim(payload->>'number') for update;
   if not found then raise exception 'Order not found'; end if;
   select * into delivery from spraxe_private.fulfilment where order_id=sale.id;
   if action='tracking' then
     insert into spraxe_private.fulfilment(order_id,courier_url) values(sale.id,nullif(trim(payload->>'url'),''))
     on conflict(order_id) do update set courier_url=excluded.courier_url,updated_at=now() returning * into delivery;
   elsif action='return' then
     next_stage:=payload->>'stage';
     if not coalesce(case coalesce(delivery.stage,'None')
       when 'None' then next_stage='Requested' and sale.status in ('delivered','refund_requested')
       when 'Requested' then next_stage in ('Accepted','Declined')
       when 'Accepted' then next_stage='Received'
       when 'Received' then next_stage in ('Replaced','Refunded')
       else false end,false) then raise exception 'Invalid return stage'; end if;
     refund_amount:=case when next_stage='Refunded' then (payload->>'refund')::numeric(14,2) else 0 end;
     if next_stage='Refunded' and not coalesce(refund_amount>0 and refund_amount<=sale.total,false) then raise exception 'Invalid refund'; end if;
     insert into spraxe_private.fulfilment(order_id,stage,refund) values(sale.id,next_stage,refund_amount)
     on conflict(order_id) do update set stage=excluded.stage,refund=excluded.refund,updated_at=now() returning * into delivery;
     if next_stage='Refunded' and refund_amount=sale.total then
       update public.orders set payment_status='refunded',status='refunded' where id=sale.id returning * into sale;
     end if;
   end if;
   return jsonb_build_object('number',sale.order_number,'status',sale.status,'total',sale.total,'url',delivery.courier_url,'stage',coalesce(delivery.stage,'None'),'refund',delivery.refund);
 else raise exception 'Unknown action'; end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.operations_summary(text),public.operations_update(text,jsonb) from public,anon;
grant execute on function public.operations_summary(text),public.operations_update(text,jsonb) to authenticated;
commit;
