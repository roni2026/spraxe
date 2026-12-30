# Staff access

Open **Admin → Staff permissions** while signed in with a verified management account. Enter a verified account email, select features, and grant access. Choose an existing staff member to edit or revoke permissions. Grants are tied to both the Supabase Auth user ID and verified email. A different account using the same email does not inherit them.

- `roni@spraxe.com` has all features and the SQL runner.
- `yeamin@spraxe.com` can manage staff and all store features.
- Staff see their assigned tools at `/admin`. The overview and permissions editor are reserved for management. Sellers retain the existing product submission page for pending listings.

Database checks use the current grant on each request. Menus refresh on focus and once per minute. Revocation cannot retract information already loaded in a browser.

## Deployment

1. Confirm that Supabase Auth requires verified email and that both management accounts belong to their intended users. Protect those accounts with MFA. Replace any exposed server keys.
2. Check the project's existing policies against the migration. Supabase adds permissive policies together. Review any custom broad grants, SQL execution functions, and storage policies outside the repository. Match any custom image bucket names to the storage rules.
3. Test on a staging copy. Apply `migrations/20260806120000_staff_access.sql` before deploying the app. It replaces the repository's broad admin policies. Existing admin roles do not grant panel access. Assign needed permissions through the editor after deployment.
4. Verify the two management logins, grant a test account a single feature, and confirm revocation. Check protected routes and server actions as well as the menu.

The SQL regression test in `tests/staff_access.sql` uses synthetic accounts inside a rolled-back transaction. Run it only in a disposable test database with Supabase Auth and the migrated schema. Never run the fixture against production.
