#!/usr/bin/env bash
# Restore into a disposable, isolated Supabase clone with matching Auth users.
# The database role must have no privileges in production.
set -euo pipefail
umask 077
: "${RESTORE_TEST_SERVICE:?Missing isolated restore target}"
: "${AGE_IDENTITY_FILE:?Missing offline recovery identity}"
export PGSERVICE="$RESTORE_TEST_SERVICE" PGSSLMODE=verify-full
target=$(psql -XAt -v ON_ERROR_STOP=1 -c 'select current_database()')
[[ "$target" == spraxe_restore_test_* ]] || exit 1
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
age -d -i "$AGE_IDENTITY_FILE" -o "$work/store.dump" "$1"
pg_restore --no-owner --no-acl --exit-on-error --single-transaction --dbname="$target" "$work/store.dump"
psql -X -v ON_ERROR_STOP=1 <<'SQL'
select count(*) as products from public.products;
select count(*) as orders from public.orders;
do $$ begin
 if exists(select from public.order_items i left join public.orders o on o.id=i.order_id where o.id is null)
 then raise exception 'Orphan order items'; end if;
end $$;
SQL
