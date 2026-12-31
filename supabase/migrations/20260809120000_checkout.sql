begin;
-- Only the checkout server may submit validated orders.
create table spraxe_private.checkout_requests(
  request_id uuid primary key, fingerprint text not null,
  order_id uuid references public.orders(id) on delete set null, created_at timestamptz default now()
);
alter table spraxe_private.checkout_requests enable row level security;
revoke all on spraxe_private.checkout_requests from public, anon, authenticated;
create function public.checkout_receipt(request_key uuid, signature text)
returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object('id',o.id,'order_number',o.order_number,'replayed',true)
 from spraxe_private.checkout_requests r join public.orders o on o.id=r.order_id
 where r.request_id=request_key and r.fingerprint=signature
$$;
create function public.submit_checkout(request_key uuid, signature text, details jsonb, lines jsonb, voucher jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 receipt jsonb; item record; placed public.orders%rowtype; d public.orders%rowtype;
begin
 insert into spraxe_private.checkout_requests(request_id,fingerprint) values(request_key,signature)
 on conflict do nothing;
 if not found then
   receipt:=public.checkout_receipt(request_key,signature);
   if receipt is null then raise exception 'Checkout details changed'; end if;
   return receipt;
 end if;
 d:=jsonb_populate_record(null::public.orders,details);
 -- Limit repeated completed submissions across application instances.
 if d.contact_number is not null then
   perform pg_advisory_xact_lock(1,hashtext(d.contact_number));
   if (select count(*) from spraxe_private.checkout_requests r join public.orders o on o.id=r.order_id
       where r.created_at>now()-interval '10 minutes' and o.contact_number=d.contact_number)>=20 then
     raise exception 'Checkout rate limit';
   end if;
 end if;
 if jsonb_array_length(lines)<1 then raise exception 'Empty order'; end if;
 for item in select product_id, sum(quantity)::int as qty, min(unit_price) as price
   from jsonb_populate_recordset(null::public.order_items,lines)
   group by product_id order by product_id
 loop
   update public.products set stock_quantity=stock_quantity-item.qty
   where id=item.product_id and is_active and approval_status='approved'
     and stock_quantity>=item.qty and item.qty>0 and price=item.price;
   if not found then raise exception 'Availability or price changed'; end if;
 end loop;
 if d.discount_code is not null then
   update public.discount_codes v set current_uses=coalesce(current_uses,0)+1
   where code=d.discount_code and is_active and (valid_from is null or valid_from<=now())
     and (valid_until is null or valid_until>=now()) and coalesce(min_purchase,0)<=d.subtotal
     and (coalesce(max_uses,0)=0 or coalesce(current_uses,0)<max_uses)
     and discount_type::text=voucher->>'discount_type' and discount_value=(voucher->>'discount_value')::numeric;
   if not found then raise exception 'Voucher changed'; end if;
 end if;
 if d.payment_trx_id is not null then
   perform pg_advisory_xact_lock(hashtext(upper(d.payment_trx_id)));
   if exists(select from public.orders where upper(payment_trx_id)=upper(d.payment_trx_id)) then
     raise exception 'Transaction already submitted';
   end if;
 end if;
 insert into public.orders(user_id,order_number,status,subtotal,discount,shipping_cost,total,tax_amount,
  discount_code,discount_amount,total_amount,delivery_location,contact_number,shipping_address,customer_name,
  notes,payment_method,payment_status,payment_trx_id)
 values(d.user_id,d.order_number,d.status,d.subtotal,d.discount,d.shipping_cost,d.total,d.tax_amount,
  d.discount_code,d.discount_amount,d.total_amount,d.delivery_location,d.contact_number,d.shipping_address,d.customer_name,
  d.notes,d.payment_method,d.payment_status,d.payment_trx_id) returning * into placed;
 insert into public.order_items(order_id,product_id,product_name,product_sku,quantity,unit_price,total_price,size,color_name)
 select placed.id,product_id,product_name,product_sku,quantity,unit_price,total_price,size,color_name
 from jsonb_populate_recordset(null::public.order_items,lines);
 update spraxe_private.checkout_requests set order_id=placed.id where request_id=request_key;
 return jsonb_build_object('id',placed.id,'order_number',placed.order_number,'replayed',false);
end $$;
revoke all on function public.checkout_receipt(uuid,text), public.submit_checkout(uuid,text,jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.checkout_receipt(uuid,text), public.submit_checkout(uuid,text,jsonb,jsonb,jsonb) to service_role;
-- All storefront writes go through the checkout server, including guest orders.
revoke insert on public.orders,public.order_items from public,anon,authenticated;
create index checkout_recent on spraxe_private.checkout_requests(created_at);
create unique index checkout_by_order on spraxe_private.checkout_requests(order_id);

-- Only restore units reserved here, before dispatch. Returns require inspection.
create function spraxe_private.cancel_reservation() returns trigger
language plpgsql security definer set search_path='' as $$
declare item record;
begin
 if not exists(select from spraxe_private.checkout_requests where order_id=old.id) then return new; end if;
 if old.status='cancelled' and new.status is distinct from old.status then
   raise exception 'Create a new order for a cancelled reservation';
 end if;
 if new.status='cancelled' and old.status in ('pending','confirmed','processing') then
   for item in select product_id,sum(quantity) as qty from public.order_items
     where order_id=old.id group by product_id order by product_id
   loop
     update public.products set stock_quantity=stock_quantity+item.qty where id=item.product_id;
   end loop;
 end if;
 return new;
end $$;
create trigger release_reservation after update of status on public.orders
for each row execute function spraxe_private.cancel_reservation();
commit;
