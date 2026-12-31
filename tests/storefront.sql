-- Use an isolated disposable database. Fixtures represent a single pair sold three times.
create role authenticated; create role anon;
create function public.my_admin_features() returns text[] language sql as $$ select array['featured'] $$;
create table orders(id uuid,status text,created_at timestamptz);
create table order_items(order_id uuid,product_id uuid,quantity int);
create table products(id uuid,name text,slug text,price numeric,retail_price numeric,images text[],category_id uuid,stock_quantity int,color_group_id uuid,color_name text,supplier_name varchar(70),is_active boolean,approval_status text);
\i supabase/migrations/20260809150000_storefront.sql
insert into products values(gen_random_uuid(),'a','a',30,50,'{}',null,3,null,null,'Brand',true,'approved'),(gen_random_uuid(),'b','b',45,55,'{}',null,5,null,null,'Brand',true,'approved');
insert into orders select gen_random_uuid(),'delivered',now() from generate_series(1,3);
insert into order_items select o.id,p.id,1 from orders o cross join products p;
set role authenticated;
update public.storefront_settings set campaign_start=now()-interval '2 hours',campaign_end=now()+interval '1 hour', campaign_slugs=array['a'];
reset role;
do $$ begin
assert jsonb_array_length(storefront_snapshot()->'deals')=1;
assert jsonb_array_length(storefront_snapshot()->'trending')=2;
assert (select count(*) from storefront_pairs((select id from products limit 1)))=1;
assert not has_table_privilege('anon','public.storefront_settings','update');
delete from orders where id=(select id from orders limit 1);
assert (select count(*) from storefront_pairs((select id from products limit 1)))=0;
update storefront_settings set campaign_end=now()-interval '1 minute';
assert storefront_snapshot()->'deals'='null'::jsonb;
end $$;
set role anon;
select storefront_snapshot();
