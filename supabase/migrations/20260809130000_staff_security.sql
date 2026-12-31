begin;
create or replace function public.my_admin_features() returns text[]
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select case when coalesce(auth.jwt()->>'aal','aal1') <> 'aal2'
      and exists(select from auth.mfa_factors f where f.user_id=u.id and f.status='verified' and f.factor_type='totp')
      and (s.user_id is not null or lower(u.email) in ('roni@spraxe.com','yeamin@spraxe.com'))
      then array['mfa-required']
      else case lower(u.email)
      when 'roni@spraxe.com' then spraxe_private.features() || array['access','sql-runner']
      when 'yeamin@spraxe.com' then spraxe_private.features() || array['access']
      else s.permissions end end
    from auth.users u left join spraxe_private.staff s
      on s.user_id = u.id and s.email = lower(u.email)
    where u.id = auth.uid() and u.email_confirmed_at is not null
      and u.deleted_at is null and (u.banned_until is null or u.banned_until <= now())
  ), '{}'::text[])
$$;

-- A deposit is distinct from full payment. Only order staff can confirm receipt.
alter table public.orders add column if not exists advance_verified_at timestamptz;
alter table public.orders add column if not exists advance_verified_by uuid;
create function spraxe_private.guard_deposit() returns trigger language plpgsql set search_path='' as $$
begin
 if old.payment_method='bKash delivery advance + COD' then
   if new.payment_method is distinct from old.payment_method or new.payment_trx_id is distinct from old.payment_trx_id
      or new.shipping_cost is distinct from old.shipping_cost then raise exception 'Advance details cannot change'; end if;
   if new.advance_verified_at is distinct from old.advance_verified_at then
     if not ('orders'=any(public.my_admin_features())) then raise insufficient_privilege; end if;
     new.advance_verified_at:=now(); new.advance_verified_by:=auth.uid();
   else new.advance_verified_by:=old.advance_verified_by;
   end if;
   if new.status not in ('pending','cancelled','canceled') and new.advance_verified_at is null then
     raise exception 'Verify the delivery charge before processing';
   end if;
 end if;
 return new;
end $$;
create trigger verify_delivery_charge before update on public.orders
for each row execute function spraxe_private.guard_deposit();
commit;
