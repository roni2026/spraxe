begin;
-- Bind every grant to a verified Auth identity, never to a user-editable profile.
create schema if not exists spraxe_private;
revoke all on schema spraxe_private from public, anon, authenticated;
create table spraxe_private.staff (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  permissions text[] not null
);
revoke all on spraxe_private.staff from public, anon, authenticated;

create function spraxe_private.features() returns text[]
language sql immutable set search_path = '' as $$
  select array['orders','customers','sellers','reviews','reports','support','inventory',
               'products','categories','seo','featured','vouchers','blogs']
$$;

create function public.my_admin_features() returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case lower(u.email)
      when 'roni@spraxe.com' then spraxe_private.features() || array['access','sql-runner']
      when 'yeamin@spraxe.com' then spraxe_private.features() || array['access']
      else s.permissions end
    from auth.users u left join spraxe_private.staff s
      on s.user_id = u.id and s.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
  ), '{}'::text[])
$$;

create function public.list_staff_access() returns table(email text, permissions text[])
language plpgsql stable security definer set search_path = '' as $$
begin
  if not ('access' = any(public.my_admin_features())) then
    raise insufficient_privilege;
  end if;
  return query select s.email, s.permissions from spraxe_private.staff s
    join auth.users u on u.id = s.user_id and lower(u.email) = s.email
    where u.deleted_at is null and u.email_confirmed_at is not null order by s.email;
end $$;

create function public.set_staff_access(address text, keys text[]) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  if not ('access' = any(public.my_admin_features())) then raise insufficient_privilege; end if;
  address := lower(trim(address));
  if address in ('roni@spraxe.com', 'yeamin@spraxe.com') then
    raise exception 'Permanent accounts cannot be edited';
  end if;
  if keys is null or not (keys <@ spraxe_private.features()) then
    raise exception 'Invalid feature selection';
  end if;
  select id into target from auth.users where lower(email) = address
    and email_confirmed_at is not null and deleted_at is null;
  if target is null then raise exception 'No verified account found for that email'; end if;
  if cardinality(keys) = 0 then
    delete from spraxe_private.staff where user_id = target;
  else
    insert into spraxe_private.staff values(target,address,keys)
      on conflict(user_id) do update set email = excluded.email, permissions = excluded.permissions;
  end if;
end $$;

-- A customer list needs order counts, not access to order contents.
create function public.staff_order_counts() returns table(customer_id uuid, orders_count bigint)
language sql stable security definer set search_path = '' as $$
  select user_id, count(*) from public.orders
  where 'customers' = any(public.my_admin_features()) group by user_id
$$;

-- Limit SEO changes to the three SEO columns, even for direct API calls.
create function public.staff_edit_seo(kind text, item_id uuid, fields jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not ('seo' = any(public.my_admin_features())) then raise insufficient_privilege; end if;
  if kind is null or kind not in ('product','category') then raise exception 'Invalid item'; end if;
  execute format('update public.%I set
    seo_title = case when $1 ? ''seo_title'' then $1->>''seo_title'' else seo_title end,
    seo_description = case when $1 ? ''seo_description'' then $1->>''seo_description'' else seo_description end,
    seo_keywords = case when $1 ? ''seo_keywords'' then $1->>''seo_keywords'' else seo_keywords end
    where id = $2',case kind when 'category' then 'categories' else 'products' end) using fields,item_id;
end $$;

-- Never allow self-service profile edits to confer admin or approve a seller.
create function spraxe_private.guard_profile() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user not in ('authenticated','anon') then return new; end if;
  if new.role = 'admin' and (tg_op = 'INSERT' or old.role <> 'admin') then
    raise insufficient_privilege;
  end if;
  if new.seller_status in ('approved','rejected') and
    (tg_op = 'INSERT' or old.seller_status is distinct from new.seller_status) and
    not ('sellers' = any(public.my_admin_features())) then raise insufficient_privilege; end if;
  if tg_op = 'UPDATE' and old.id <> auth.uid() and not ('access' = any(public.my_admin_features())) then
    if old.role = 'admin' or new.role not in ('seller',old.role) or
       (to_jsonb(new) - array['role','seller_status','updated_at']) is distinct from
       (to_jsonb(old) - array['role','seller_status','updated_at']) then raise insufficient_privilege; end if;
  end if;
  return new;
end $$;
create trigger staff_profile_guard before insert or update on public.profiles
for each row execute function spraxe_private.guard_profile();

-- Seller applications keep the existing pending submission flow.
drop policy if exists "Sellers can insert products" on public.products;
create policy seller_submissions on public.products for insert to authenticated
with check (seller_id = auth.uid() and approval_status = 'pending' and
  exists (select 1 from public.profiles where id = auth.uid() and role = 'seller'));

-- Product owners may edit their listing, but approval belongs to inventory staff.
create function spraxe_private.guard_approval() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated','anon') and old.approval_status is distinct from new.approval_status
    and not ('inventory' = any(public.my_admin_features())) then raise insufficient_privilege; end if;
  return new;
end $$;
create trigger staff_approval_guard before update of approval_status on public.products
for each row execute function spraxe_private.guard_approval();

-- Retire the previous broad admin policies. Preserve customer and seller policies.
do $$
declare p record; rule record; predicate text;
begin
  for p in select * from pg_policies where schemaname = 'public'
    and policyname like 'Admins can %' and (coalesce(qual,'') || coalesce(with_check,'')) like '%admin%'
    and tablename in ('profiles','orders','order_items','products','product_specs','categories',
      'featured_images','site_settings','discount_codes','blogs','support_tickets','ticket_replies',
      'support_attachments','monthly_reports','invoices','seller_applications','tier_pricing','product_tier_pricing')
  loop
    execute format('drop policy %I on public.%I',p.policyname,p.tablename);
  end loop;
  for rule in select * from (values
    ('profiles','select','customers'),
    ('profiles','select','sellers'),
    ('profiles','update','sellers'),
    ('orders','select','orders'), ('orders','update','orders'), ('order_items','select','orders'),
    ('monthly_reports','all','reports'), ('products','all','inventory'),
    ('product_specs','all','inventory'), ('products','insert','products'),
    ('product_specs','insert','products'), ('categories','all','categories'),
    ('products','select','seo'), ('categories','select','seo'),
    ('featured_images','all','featured'), ('site_settings','all','featured'),
    ('discount_codes','all','vouchers'), ('blogs','all','blogs'),
    ('support_tickets','all','support'), ('ticket_replies','all','support'),
    ('support_attachments','all','support'), ('seller_applications','all','sellers'),
    ('product_tier_pricing','all','inventory'), ('tier_pricing','all','inventory'),
    ('invoices','all','orders'), ('product_reviews','select','reviews'), ('review_replies','select','reviews'),
    ('review_replies','insert','reviews'), ('review_replies','update','reviews')
  ) as rules(tbl,cmd,feature) loop
    if to_regclass('public.' || rule.tbl) is null then continue; end if;
    execute format('alter table public.%I enable row level security',rule.tbl);
    if rule.cmd in ('all','select') and not exists (
      select from pg_policies where schemaname='public' and tablename=rule.tbl and policyname='staff_management'
    ) then
      execute format('create policy staff_management on public.%I for all to authenticated
        using (''access'' = any(public.my_admin_features()))',rule.tbl);
    end if;
    predicate := format('(select public.my_admin_features()) @> array[%L]',rule.feature);
    if rule.tbl = 'site_settings' then
      predicate := predicate || ' and key = ''home_mid_banner''';
    elsif rule.tbl = 'review_replies' and rule.cmd <> 'select' then
      predicate := predicate || ' and admin_id = auth.uid()';
    elsif rule.tbl = 'profiles' and rule.feature = 'sellers' then
      predicate := predicate || ' and (role = ''seller'' or seller_status is not null)';
    elsif rule.tbl = 'products' and rule.feature = 'products' then
      predicate := predicate || ' and seller_id = auth.uid()';
    elsif rule.tbl = 'product_specs' and rule.feature = 'products' then
      predicate := predicate || ' and exists (select 1 from public.products p where p.id = product_id and p.seller_id = auth.uid())';
    end if;
    execute format('create policy %I on public.%I for %s to authenticated %s (%s)',
      'staff_' || rule.feature || '_' || rule.cmd,rule.tbl,rule.cmd,
      case when rule.cmd = 'insert' then 'with check' else 'using' end,predicate);
  end loop;
end $$;

create policy staff_order_contacts on public.profiles for select to authenticated
using (('orders' = any(public.my_admin_features()) and exists
  (select 1 from public.orders o where o.user_id = profiles.id))
  or ('support' = any(public.my_admin_features()) and exists
  (select 1 from public.support_tickets t where t.user_id = profiles.id)));
create policy staff_ticket_orders on public.orders for select to authenticated
using ('support' = any(public.my_admin_features()) and exists
  (select 1 from public.support_tickets t where t.order_id = orders.id));

-- Limit uploads to the feature's configured default bucket.
create policy staff_media on storage.objects for all to authenticated using (
  (bucket_id = 'blog-images' and 'blogs' = any(public.my_admin_features())) or
  (bucket_id = 'feature-image' and 'featured' = any(public.my_admin_features())) or
  (bucket_id = 'product-images' and 'inventory' = any(public.my_admin_features())) or
  (bucket_id = 'support-attachments' and 'support' = any(public.my_admin_features()))
);
create policy staff_product_upload on storage.objects for insert to authenticated
with check (bucket_id = 'product-images' and 'products' = any(public.my_admin_features()));

-- Expose only reporting fields to report readers.
create view public.staff_sales with (security_barrier=true) as
  select id, order_number, created_at, status,
    (to_jsonb(o)->>'total')::numeric as total, (to_jsonb(o)->>'total_amount')::numeric as total_amount,
    payment_method, payment_status
  from public.orders o where 'reports' = any(public.my_admin_features());
create view public.staff_sales_items with (security_barrier=true) as
  select id, order_id, product_id, product_name, quantity, total_price
  from public.order_items where 'reports' = any(public.my_admin_features());
revoke all on public.staff_sales,public.staff_sales_items from public,anon,authenticated;
grant select on public.staff_sales,public.staff_sales_items to authenticated;

do $$
declare f regprocedure;
begin
  for f in select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace
    and proname in ('my_admin_features','set_staff_access','list_staff_access','staff_edit_seo','staff_order_counts','exec_sql')
  loop
    execute format('revoke execute on function %s from public,anon,authenticated',f);
    if f::text not like '%exec_sql(%' then
      execute format('grant execute on function %s to authenticated',f);
    end if;
  end loop;
end $$;
commit;
