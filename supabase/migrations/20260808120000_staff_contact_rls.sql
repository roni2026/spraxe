begin;

-- Break the profiles -> orders/tickets -> profiles policy cycle.
-- Only return a permission-scoped boolean. Run as the migration owner.
create or replace function spraxe_private.can_read_contact(contact_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select ('orders' = any(public.my_admin_features()) and exists
    (select 1 from public.orders o where o.user_id = contact_id))
    or ('support' = any(public.my_admin_features()) and exists
    (select 1 from public.support_tickets t where t.user_id = contact_id))
$$;

create or replace function spraxe_private.can_read_ticket_order(target_order uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select 'support' = any(public.my_admin_features()) and exists
    (select 1 from public.support_tickets t where t.order_id = target_order)
$$;

revoke all on function spraxe_private.can_read_contact(uuid),
  spraxe_private.can_read_ticket_order(uuid) from public, anon;
grant execute on function spraxe_private.can_read_contact(uuid),
  spraxe_private.can_read_ticket_order(uuid) to authenticated;

alter policy staff_order_contacts on public.profiles
  using (spraxe_private.can_read_contact(id));
alter policy staff_ticket_orders on public.orders
  using (spraxe_private.can_read_ticket_order(id));

-- Check policy expansion under the application role before committing.
set local role authenticated;
select id from public.profiles limit 0;
select id from public.orders limit 0;
reset role;
commit;
