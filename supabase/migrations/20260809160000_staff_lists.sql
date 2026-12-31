begin;
create function public.staff_orders_page(term text, state_filter text, ordering text, page_num int)
returns jsonb language sql stable security invoker set search_path='' as $$
 with matched as (
   select o.id,o.order_number,o.user_id,o.status,o.customer_name,o.total,o.total_amount,o.created_at,
     o.contact_number,o.payment_method,o.payment_status,o.payment_trx_id,o.advance_verified_at,o.shipping_cost,
     jsonb_build_object('full_name',p.full_name,'email',p.email,'phone',p.phone) profiles
   from public.orders o left join public.profiles p on p.id=o.user_id
   where 'orders'=any(public.my_admin_features()) and (state_filter='all' or o.status=state_filter)
   and (term='' or strpos(lower(concat_ws(' ',o.order_number,o.customer_name,p.full_name,p.email,p.phone,
      o.contact_number,o.payment_method,o.payment_trx_id)),lower(term))>0)
 ), page as (
   select * from matched order by
     case when ordering='highest' then total end desc,
     case when ordering='lowest' then total end asc,
     case when ordering='oldest' then created_at end asc,
     created_at desc,id limit 40 offset greatest(page_num,0)*40
 )
 select jsonb_build_object(
   'rows',coalesce((select jsonb_agg(to_jsonb(page)||jsonb_build_object('order_items',coalesce(
    (select jsonb_agg(jsonb_build_object('id',i.id,'product_name',i.product_name,'quantity',i.quantity,
      'size',i.size,'color_name',i.color_name)) from public.order_items i where i.order_id=page.id),'[]'))) from page),'[]'),
   'totalOrders',count(*),'pending',count(*) filter(where status='pending'),
   'processing',count(*) filter(where status='processing'),
   'revenue',coalesce(sum(total) filter(where status='delivered'),0)
 ) from matched
$$;
create function public.staff_customers_page(term text,page_num int)
returns jsonb language sql stable security definer set search_path='' as $$
 with matched as (
  select id,email,full_name,phone,role,created_at from public.profiles
  where 'customers'=any(public.my_admin_features()) and role='customer'
    and (term='' or strpos(lower(concat_ws(' ',full_name,email,phone)),lower(term))>0)
 ), page as (select * from matched order by created_at desc,id limit 40 offset greatest(page_num,0)*40)
 select jsonb_build_object('total', (select count(*) from matched),'rows',coalesce(jsonb_agg(
   to_jsonb(page)||jsonb_build_object('total_orders',(select count(*) from public.orders o where o.user_id=page.id))
 ),'[]')) from page
$$;
create function public.staff_delivered_total() returns numeric language sql stable security invoker set search_path='' as $$
 select coalesce(sum(total),0) from public.orders where status='delivered' and 'orders'=any(public.my_admin_features())
$$;
create function public.staff_top_sales() returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(s),'[]') from (
  select max(i.product_name) product_name,sum(i.quantity) units,sum(i.total_price) revenue,count(distinct o.id) orders
  from public.orders o join public.order_items i on i.order_id=o.id
  where o.status='delivered' and o.created_at>=now()-interval '30 days' and 'orders'=any(public.my_admin_features())
  group by coalesce(i.product_id::text,i.product_name)
 ) s
$$;
revoke all on function public.staff_orders_page(text,text,text,int),public.staff_customers_page(text,int),public.staff_delivered_total(),public.staff_top_sales() from public,anon;
grant execute on function public.staff_orders_page(text,text,text,int),public.staff_customers_page(text,int),public.staff_delivered_total(),public.staff_top_sales() to authenticated;
commit;
