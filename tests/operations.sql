-- Run only on an empty disposable PostgreSQL database from the repository root.
create schema auth;
create role authenticated;
create role service_role;
create role anon;
create function auth.uid() returns uuid language sql as $$select null::uuid$$;
create schema spraxe_private;
create table spraxe_private.staff(user_id uuid, permissions text[]);
create table auth.users(id uuid,email text);
create function public.my_admin_features() returns text[] language sql as $$select array[current_setting('test.feature',true)]$$;
create table orders(id uuid primary key default gen_random_uuid(),user_id uuid,order_number text,total numeric,status text,payment_status text,created_at timestamptz default now());
create table profiles(id uuid,full_name text);
create table products(id uuid primary key default gen_random_uuid(),stock_quantity int,price numeric,name text,is_active bool default true);
create table support_tickets(status text);
create table cart_items(product_id uuid,user_id uuid,quantity int,updated_at timestamptz,created_at timestamptz);
\i supabase/migrations/20260809140000_operations.sql
insert into orders(order_number,total,status) values('ORD-1',200,'delivered'),('ORD-2',200,'pending');
insert into products(stock_quantity,price,name) values(2,50,'Blue'),(3,60,'Red');
insert into cart_items select id,'00000000-0000-0000-0000-000000000001',3,now()-interval '25 hours',now()-interval '26 hours' from products;
insert into spraxe_private.staff values(gen_random_uuid(),array['orders']);
grant select on public.products to authenticated;
set role authenticated;
set test.feature='orders';
do $$
begin
  begin
    perform operations_summary('day');
    raise check_violation;
  exception when insufficient_privilege then null; end;
  begin
    perform operations_update('lookup','{"number":"ORD-1"}');
    raise check_violation;
  exception when insufficient_privilege then null; end;
  assert not has_function_privilege('authenticated','public.track_fulfilment(uuid)','execute');
end $$;
set test.feature='access';
do $$
declare
  batch jsonb; stage_name text; period_name text; summary jsonb;
begin
  perform operations_update('cost',jsonb_build_object('kind','Expense','amount',50,'spent_on',now() at time zone 'Asia/Dhaka','memo','Utilities'));
  select jsonb_agg(x) into batch from (select id,stock_quantity old_qty,price old_price,3 qty,70 price from public.products)x;
  perform operations_update('products',batch);
  begin
    perform operations_update('products',batch);
    raise check_violation;
  exception when raise_exception then null; end;
  perform operations_update('tracking','{"number":"ORD-1","url":"https://courier.test/1"}');
  begin
    perform operations_update('tracking','{"number":"ORD-1","url":"http://test.invalid/1"}');
    raise data_exception;
  exception when check_violation then null; end;
  begin
    perform operations_update('return','{"number":"ORD-1","stage":"Refunded","refund":40}');
    raise check_violation;
  exception when raise_exception then null; end;
  foreach stage_name in array array['Requested','Accepted','Received','Refunded'] loop
    perform operations_update('return',jsonb_build_object('number','ORD-1','stage',stage_name,'refund',40));
  end loop;
  foreach period_name in array array['day','week','month','year'] loop
    summary:=operations_summary(period_name);
    assert (summary->'chart'->-1->>'sales')::numeric=160;
    assert (summary->'chart'->-1->>'costs')::numeric=50;
    assert (summary->>'cartValue')::numeric=420;
    assert (summary->>'pending')::int=1 and (summary->>'lowCount')::int=2;
    assert (summary->'history') @> '[{"entity":"staff"},{"entity":"fulfilment"}]';
  end loop;
end $$;
reset role;
do $$
begin
  assert (track_fulfilment((select id from public.orders where order_number='ORD-1'))->>'url')='https://courier.test/1';
end $$;
