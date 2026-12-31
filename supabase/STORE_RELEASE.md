# Store operations release

## Activation

The GitHub release and the database rollout are separate. The store needs the existing staff access and contact policy repairs. The five 20260809 migrations run in filename order. Each has its own transaction. A database administrator should check an isolated copy first and confirm that no custom stock triggers already decrement inventory. Keep a verified recovery point. Never run the disposable fixtures against the store.

| Database change | Result |
|---|---|
| 120000 checkout | Server-only order creation with one transaction for inventory, voucher and items. Returning the same submission ID with the same payload returns the original receipt. Cancelling before dispatch restores stock once. |
| 130000 staff security | After authenticator enrollment, Supabase requires the second factor for staff permissions. Order staff must confirm the bKash delivery charge before processing. |
| 140000 operations | Management reports, fulfilment, returns, cost entries and activity records. |
| 150000 storefront | Homepage controls, campaign schedule and aggregated sales recommendations. |
| 160000 staff lists | Order and customer search, paging and dashboard aggregates. |

For a project managed through the SQL Editor, [the single transaction installer](releases/store-operations.sql) is an alternative to the five separate migrations. Use only one approach. The installer checks staff setup and rolls the whole release back if any step fails. It does not populate the Supabase CLI migration ledger.

Before activation, checkout uses the previous write flow only when the receipt function is missing. Errors from an installed transaction never trigger a second write. The fallback does not provide atomic stock updates or durable retry protection. Older clients need a refresh after deployment. Staff should check the recorded amount in the bKash business account before confirming an advance. A transaction ID is a reference only.

## Business rules

The public receiving number is configured through NEXT_PUBLIC_BKASH_NUMBER at build time. The placeholder disables bKash payments. A single electronics unit with a price strictly above ৳5,000 requires advance payment of shipping only. Category names in lib/cart/payment-policy.ts identify electronics. Keep that list current as categories are renamed or added. Other carts retain cash on delivery. The remaining balance is the order total less the delivery advance. Product prices and the rule are checked again by the checkout server.

Operations is limited to verified management accounts. The cost chart estimates profit from delivered orders less recorded refunds and costs. Keep cost entries up to date. Refunds, physical restocking of returns and payments happen outside the dashboard. Courier links must use HTTPS. Inactive carts cover signed-in customers with no updates for 24 hours. Store alerts stay in the browser that requested them. The homepage campaign timer schedules the display of existing discounts and does not change item prices.

## Protection and recovery

Supabase Auth is the authority for authentication rate limits. The extra browser cooldown limits repeated sign-in attempts from one device. Checkout also limits requests per server instance and accepted submissions per phone across servers after migration. Ensure the hosting proxy supplies trusted client IPs. Enable TOTP support in Supabase before enrollment. Keep a recovery path for enrolled accounts. Verify privileged database policies against a staging copy.

The optional scripts/store-backup.cron template runs daily on a private backup host. Its protected environment uses PGSERVICE with TLS and a passfile, STORE_BACKUP_DIR on an access-controlled persistent volume and AGE_RECIPIENT for encryption. Keep the decryption identity separately. The job checks the archive before publishing. Use a retention policy on the backup volume and monitor job failures. The restore drill uses a separate RESTORE_TEST_SERVICE and AGE_IDENTITY_FILE, and accepts only a disposable database named spraxe_restore_test_* provisioned with Supabase dependencies, matching Auth identities and empty application schemas. This archive covers public and spraxe_private data only. Provider recovery for Auth, roles, grants and stored files is still required. Backup deployment and an actual restore drill need a private host and authorized database access.
