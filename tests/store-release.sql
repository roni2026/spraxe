-- Only for an isolated empty PostgreSQL database. Never use on an existing store.
\set ON_ERROR_STOP on
\i tests/checkout.sql

create schema auth;
create function auth.uid() returns uuid language sql as $$select '00000000-0000-4000-8000-000000000001'::uuid$$;
create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('aal',current_setting('test.aal'))$$;
create table auth.mfa_factors(user_id uuid,status text,factor_type text);
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
create table profiles(id uuid,full_name text,phone text,email text,role text,created_at timestamptz);
create table support_tickets(status text);
create table cart_items(product_id uuid,user_id uuid,quantity int,updated_at timestamptz,created_at timestamptz);
alter table products add name text,add slug text,add retail_price numeric,add images text[],add category_id uuid,add color_group_id uuid,add color_name text,add supplier_name text;
alter table orders add created_at timestamptz default now();
alter table order_items add id uuid default gen_random_uuid();

create table spraxe_private.staff(user_id uuid primary key, email text, permissions text[]);
create function spraxe_private.features() returns text[] language sql as $$ select array['orders','customers','featured'] $$;
\i supabase/migrations/20260809130000_staff_security.sql
\i supabase/migrations/20260809140000_operations.sql
\i supabase/migrations/20260809150000_storefront.sql
\i supabase/migrations/20260809160000_staff_lists.sql
set test.aal='aal1';
insert into auth.users values(auth.uid(),'roni@spraxe.com',now(),null,null);
insert into auth.mfa_factors values(auth.uid(),'verified','totp');
do $$ begin
assert public.my_admin_features()=array['mfa-required'];
assert (staff_orders_page('','all','newest',0)->>'totalOrders')::int=0;
perform set_config('test.aal','aal2',true);
assert 'orders'=any(my_admin_features());
assert (staff_orders_page('','all','newest',0)->>'totalOrders')::int=2;
perform staff_customers_page('',0);
perform staff_top_sales(); perform operations_summary('month'); perform storefront_snapshot();
perform staff_delivered_total();
update orders set status='pending',payment_method='bKash delivery advance + COD' where status is distinct from 'cancelled';
begin
update orders set status='processing' where status='pending';
raise check_violation;
exception when raise_exception then null; end;
update orders set advance_verified_at=now();
update orders set status='processing' where status='pending';
assert (track_fulfilment((select id from orders limit 1))->>'advance_verified')::boolean;
assert (select count(*) from spraxe_private.activity)>0;
insert into public.orders(order_number,status,total) select 'sample-'||n,'delivered',10 from generate_series(1,1250) n;
assert staff_delivered_total()=12500;
assert (staff_orders_page('sample-','delivered','newest',31)->>'totalOrders')::int=1250;
assert jsonb_array_length(staff_orders_page('sample-','delivered','newest',31)->'rows')=10;
end $$;
