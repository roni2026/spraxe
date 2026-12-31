-- Isolated PostgreSQL smoke test. Use only with an empty disposable database.
create schema spraxe_private;
create role anon;
create role authenticated;
create role service_role;
create table products(id uuid primary key,stock_quantity int,price numeric,is_active boolean,approval_status text);
create table orders(id uuid primary key default gen_random_uuid(),user_id uuid,order_number text,status text,subtotal numeric,discount numeric,shipping_cost numeric,total numeric,tax_amount numeric,discount_code text,discount_amount numeric,total_amount numeric,delivery_location text,contact_number text,shipping_address text,customer_name text,notes text,payment_method text,payment_status text,payment_trx_id text);
create table order_items(order_id uuid,product_id uuid,product_name text,product_sku text,quantity int,unit_price numeric,total_price numeric,size text,color_name text);
create table discount_codes(code text,current_uses int,is_active boolean,valid_from timestamptz,valid_until timestamptz,min_purchase numeric,max_uses int,discount_type text,discount_value numeric);
insert into products values('00000000-0000-4000-8000-000000000001',2,30,true,'approved');
\i supabase/migrations/20260809120000_checkout.sql
do $$
declare
 k uuid:=gen_random_uuid();
 l jsonb:='[{"product_id":"00000000-0000-4000-8000-000000000001","quantity":1,"unit_price":30}]';
 r jsonb;
begin
 r:=submit_checkout(k,'a','{}',l,null);
 assert (submit_checkout(k,'a','{}',l,null)->>'id')=(r->>'id');
 assert (select stock_quantity from products)=1;
 begin
   perform submit_checkout(gen_random_uuid(),'b','{"discount_code":"expired"}',l,null);
   raise check_violation;
 exception when raise_exception then null; end;
 assert (select stock_quantity from products)=1;
 perform submit_checkout(gen_random_uuid(),'c','{}',l,null);
 begin
   perform submit_checkout(gen_random_uuid(),'d','{}',l,null);
   raise check_violation;
 exception when raise_exception then null; end;
 assert (select count(*) from orders)=2;
 assert (select count(*) from order_items)=2;
 assert (select stock_quantity from products)=0;
 update orders set status='pending' where id=(r->>'id')::uuid;
 update orders set status='cancelled' where id=(r->>'id')::uuid;
 update orders set status='cancelled' where id=(r->>'id')::uuid;
 assert (select stock_quantity from products)=1;
 assert not has_function_privilege('authenticated','submit_checkout(uuid,text,jsonb,jsonb,jsonb)','execute');
end $$;
