# goDan Admin (integrated)

The admin UI is integrated into the existing Nuxt storefront app under `godan_base/app/pages/admin/`. This directory documents admin operations; it is not a second application or database.

## Routes
- `/admin` — admin home
- `/admin/products` — catalog create/edit and publish/draft controls
- `/admin/categories` — category create/edit
- `/admin/inventory` — stock levels and auditable adjustments
- `/admin/orders` — recent orders (read-only)
- `/admin/payments` — payment records (read-only)
- `/admin/sellers` — seller account listing
- `/admin/customers` — customer account listing

## Deploying database changes
Review and apply the Supabase migrations in timestamp order. Do not apply migrations directly to production without reviewing the SQL and backing up the database.

Admin authorization relies on `public.admin_roles` and `public.is_godan_admin()`, defined in `20261124090000_admin_roles_and_policies.sql`. Stock adjustment history and its RPC are added in `20261124091500_inventory_movements_and_adjustment_rpc.sql`.

## Assign the first super admin
After the admin role migration has been applied and the account has signed up, run this in the Supabase SQL Editor after replacing the email with the exact email of the account you control:

```sql
insert into public.admin_roles (user_id, role)
select id, 'super_admin'
from auth.users
where lower(email) = lower('REPLACE_WITH_YOUR_SIGNUP_EMAIL')
on conflict (user_id) do update set role = excluded.role;
```

This is a privileged operation. Never expose admin role assignment to a public signup flow, browser code, or unauthenticated API.

## Security and current scope
- Admin pages require a signed-in user and call `is_godan_admin()`.
- Admin role assignment is manual and privileged.
- Paystack transaction status is monitored here but remains controlled by verified server-side payment flows/webhooks.
- Orders are read-only in this initial admin UI.
- Stock adjustments are done through `admin_adjust_stock()`, which checks admin status, locks the product row, prevents negative stock, and records before/after quantity, signed delta, reason, and actor.
- The current product form edits stock directly. Use the inventory adjustment page for operational stock changes; stock edits in the product form should be replaced with an adjustment RPC in a follow-up before production.

## Verification status
Code has been committed to the development branch, but local build/type-check, migration application, Supabase policy testing, and checkout/webhook end-to-end tests have not been run. Do not deploy this branch to production until these checks pass.
