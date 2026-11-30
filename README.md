# LeaseLens

An English and Mongolian rental comparison tool. Compare a landlord’s promise with lease wording, inspect matching passages, and compare revised drafts. Matching uses keywords. The interface supports light and dark themes.

Checking a draft happens in the browser. Choosing Save uploads the draft to the signed-in account. The hosted worker uses the Sites-provided identity and a private R2 bucket for saved comparisons and fulfilled purchases. Checkout is not active.

Build with `node build.mjs`. The worker entry point is `dist/server/index.js`. Deploy behind the trusted Sites authentication layer. A deployment on another host requires its own verified identity integration before enabling account routes.

### Email sign-in on Vercel

The Next.js build embeds the Supabase client in `/checker/index.html`. Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the build environment and enable email sign-in in Supabase Auth. In **Authentication → URL Configuration → Redirect URLs**, add the exact checker URL for each deployment where email login is enabled. For the published site, use `https://geree-shalgagch.vercel.app/checker/index.html`.

The home page links to `/login`. Signing in by email opens the user's saved library. The course demo's phone login is disabled.

### Contract intake

The public course demo uses a seeded contract and report at `/check/sample`. Private submissions use a separate Supabase table. They are stored for the signed-in account and do not enter the demo payment or lawyer queues.

To enable intake on a deployment, apply `supabase/migrations/202611300001_contract_submissions.sql` to its Supabase project, configure email login as above, and set `LEASELENS_INTAKE_ENABLED=true`. The form at `/check/new` accepts up to 20 ordered PDF, PNG or JPEG files, with a combined limit of 4 MiB on Vercel or 20 MiB on other hosts. Attachments, the optional question and the consent version are saved in a single database insert. Users can view their submission history and delete their submissions on the same page.

### Account management

The Next.js checker links **My library → Manage account** to `/me`. Sign-up and sign-in share the existing email link flow. Signed-in users can edit their display name, open their library, sign out or permanently delete their own account.

For deletion, provide a server-only `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY` for the same project as the publishable key. For publishable-key-only deployments, apply `supabase/migrations/202611300002_delete_own_lease_account.sql` instead. Both paths delete the authenticated identity. Foreign keys cascade to that account's comparisons, purchase records and contract submissions. The public demo's seeded data is separate.

If immediate deletion is unavailable, the account owner can explicitly save a pending request or cancel it from the same page. The request is stored in their Supabase Auth user metadata. An administrator can list pending requests in the Supabase SQL editor using the query below, verify the current request, and process it in Authentication → Users. This queue is reviewed manually.

```sql
select id, email, raw_user_meta_data ->> 'lease_deletion_requested_at' as requested_at
from auth.users
where raw_user_meta_data ->> 'lease_deletion_requested_at' is not null;
```
