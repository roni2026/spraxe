-- Run only on an isolated test database after migrations, with a Supabase-style auth.uid().
begin;
grant select, insert, update, delete on public.categories,public.blogs,public.profiles,
  public.orders,public.order_items,public.support_tickets,public.site_settings to authenticated;
insert into auth.users(id,email,email_confirmed_at) values
 ('00000000-0000-4000-8000-000000000001','roni@spraxe.com',now()),
 ('00000000-0000-4000-8000-000000000002','yeamin@spraxe.com',now()),
 ('00000000-0000-4000-8000-000000000003','staff@example.com',now()),
 ('00000000-0000-4000-8000-000000000004','pending@example.com',null);
insert into public.profiles(id,full_name) values('00000000-0000-4000-8000-000000000003','Staff') on conflict do nothing;
set local role authenticated;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
do $$ begin
  assert not has_function_privilege('anon', 'public.set_staff_access(text,text[])', 'execute');
  assert not has_schema_privilege('authenticated','spraxe_private','usage');
  assert 'sql-runner' = any(public.my_admin_features());
  assert 'access' = any(public.my_admin_features());
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
do $$ begin
  assert not ('sql-runner' = any(public.my_admin_features()));
  begin
    perform public.set_staff_access('roni@spraxe.com','{}');
    raise exception 'developer was editable';
  exception when raise_exception then assert sqlerrm = 'Permanent accounts cannot be edited'; end;
  begin
    perform public.set_staff_access('pending@example.com','{orders}');
    raise exception 'unverified account accepted';
  exception when raise_exception then assert sqlerrm = 'No verified account found for that email'; end;
  begin
    perform public.set_staff_access('staff@example.com','{access}');
    raise exception 'management grant accepted';
  exception when raise_exception then assert sqlerrm = 'Invalid feature selection'; end;
  perform public.set_staff_access(' STAFF@example.com ','{categories}');
  assert (select count(*) from public.list_staff_access()) = 1;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
do $$ begin
  assert public.my_admin_features() = array['categories'];
  begin
    perform public.list_staff_access();
    raise exception 'permission list was exposed';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.blogs(title,slug,content) values ('Denied','denied','Denied');
    raise exception 'cross-feature write accepted';
  exception when insufficient_privilege then null; end;
  insert into public.categories(name,slug) values('Granted','granted');
  begin
    perform public.set_staff_access('staff@example.com','{orders}');
    raise exception 'staff delegated permissions';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set role='admin' where id=auth.uid();
    raise exception 'profile promotion accepted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.staff_edit_seo('category',null,'{}');
    raise exception 'SEO access accepted';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
select public.set_staff_access('staff@example.com','{seo}');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
select public.staff_edit_seo('category',id,'{"seo_title":"Edited","name":"Ignored"}')
  from public.categories where slug='granted';
do $$ begin
  assert exists(select 1 from public.categories where name='Granted' and seo_title='Edited');
  update public.categories set name='Denied' where slug='granted';
  assert not found;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
select public.set_staff_access('staff@example.com','{featured,blogs}');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
insert into public.blogs(title,slug,content) values ('Allowed','allowed','Allowed');
insert into public.site_settings(key,value) values ('home_mid_banner','{}')
  on conflict(key) do update set value = excluded.value;
do $$ begin
  begin
    insert into public.site_settings(key,value) values ('staff_unrelated','{}');
    raise exception 'unrelated setting was writable';
  exception when insufficient_privilege then null; end;
end $$;
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';
select public.set_staff_access('staff@example.com','{}');
set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000003';
do $$ begin
  assert public.my_admin_features() = '{}'::text[];
  begin
    insert into public.categories(name,slug) values('Revoked','revoked');
    raise exception 'revocation failed';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
