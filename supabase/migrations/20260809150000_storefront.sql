begin;

create table public.storefront_settings (
  id smallint primary key default 1 check (id = 1),
  sections text[] not null default array['flash','arrivals','trending','recommended','best','featured'],
  hidden text[] not null default '{}',
  campaign_start timestamptz,
  campaign_end timestamptz,
  campaign_slugs text[] not null default '{}',
  check (cardinality(sections) <= 12 and cardinality(hidden) <= 12 and cardinality(campaign_slugs) <= 12),
  check ((campaign_start is null and campaign_end is null) or
         (campaign_start is not null and campaign_end is not null and campaign_start < campaign_end))
);
insert into public.storefront_settings default values;
alter table public.storefront_settings enable row level security;
revoke all on public.storefront_settings from public, anon, authenticated;
grant select, update on public.storefront_settings to authenticated;
create policy storefront_management on public.storefront_settings for all to authenticated
  using ('featured'=any(public.my_admin_features())) with check ('featured'=any(public.my_admin_features()));

-- Expose only public merchandising data and aggregate product rankings.
create function public.storefront_snapshot() returns jsonb
language sql stable security definer set search_path = '' as $$
  with popular as (
    select oi.product_id,sum(oi.quantity) as units
    from public.orders o join public.order_items oi on oi.order_id=o.id
    where o.status='delivered' and o.created_at >= now()-interval '30 days'
    group by oi.product_id order by units desc,oi.product_id limit 24
  ), eligible as (
    select p.id,p.name,p.slug,p.price,p.retail_price,p.images,p.category_id,p.stock_quantity,
           p.color_group_id,p.color_name,p.supplier_name
    from public.products p
    where p.is_active and p.approval_status='approved' and p.stock_quantity>0
  )
  select jsonb_build_object(
   'sections',s.sections,'hidden',s.hidden,
   'brands',(select jsonb_agg(name order by name) from
     (select distinct supplier_name as name from eligible where color_name is null and trim(supplier_name) <> ''
      and position(',' in supplier_name)=0 order by name limit 60) b),
   'trending',(select jsonb_agg(to_jsonb(t)) from
     (select p.* from popular z join eligible p on p.id=z.product_id order by z.units desc,p.id limit 8) t),
   'ends',s.campaign_end,
   'deals',case when now()>=s.campaign_start and now()<s.campaign_end then
     (select jsonb_agg(to_jsonb(p) order by array_position(s.campaign_slugs,p.slug::text))
      from eligible p where p.slug=any(s.campaign_slugs) and p.price>0 and p.retail_price>p.price) end
  ) from public.storefront_settings s where s.id=1
$$;

-- Suppress rare pairings. No customer, revenue or order identifiers leave this function.
create function public.storefront_pairs(product uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select b.product_id
  from public.order_items a join public.orders o on a.order_id=o.id
  join public.order_items b on b.order_id=o.id and b.product_id<>a.product_id
  join public.products p on p.id=b.product_id
  join public.products source on source.id=a.product_id
  where a.product_id=product and o.status='delivered' and o.created_at>=now()-interval '180 days'
    and source.is_active and source.approval_status='approved'
    and p.is_active and p.approval_status='approved' and p.stock_quantity>0
  group by b.product_id having count(distinct o.id)>=3
  order by count(distinct o.id) desc,b.product_id limit 3
$$;
revoke all on function public.storefront_snapshot(),public.storefront_pairs(uuid) from public;
grant execute on function public.storefront_snapshot(),public.storefront_pairs(uuid) to anon,authenticated;
commit;
