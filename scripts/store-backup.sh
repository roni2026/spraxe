#!/usr/bin/env bash
# Daily scheduled job on the private backup host. Never store keys in the repo.
set -euo pipefail
umask 077
: "${PGSERVICE:?Use a read-only PostgreSQL service with TLS and a protected passfile}"
: "${STORE_BACKUP_DIR:?Use a private persistent backup volume}"
: "${AGE_RECIPIENT:?Provide a public recovery recipient}"
export PGSSLMODE=verify-full
mkdir -p "$STORE_BACKUP_DIR"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
stamp=$(date -u +%Y%m%dT%H%M%SZ)
name="spraxe-$stamp.dump.age"
# These schemas exclude managed Auth, Storage objects and other provider data.
pg_dump --no-owner --no-acl --format=custom --schema=public --schema=spraxe_private -f "$work/store.dump"
pg_restore --list "$work/store.dump" >"$work/manifest"
for table in orders order_items products; do
  grep -q "TABLE DATA public $table " "$work/manifest"
done
# Read and decompress every data block before publishing an encrypted archive.
pg_restore --exit-on-error --file=/dev/null "$work/store.dump"
age -r "$AGE_RECIPIENT" -o "$work/$name" "$work/store.dump"
install -m 600 "$work/$name" "$STORE_BACKUP_DIR/.$name.partial"
mv "$STORE_BACKUP_DIR/.$name.partial" "$STORE_BACKUP_DIR/$name"
