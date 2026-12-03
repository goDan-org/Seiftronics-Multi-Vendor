# SeifTronics Vendor Hub

Standalone seller workspace under `godan_vendor/`.

## Local development
```bash
cd godan_vendor
npm install
npm run dev
```

## Cloudflare Pages Git integration
Create a Pages project connected to this repository:
- Root directory: `godan_vendor`
- Build command: `npm run build:cloudflare`
- Node.js: 22 or newer

Confirm the framework preset and output folder from the build logs and current Cloudflare adapter documentation. Nuxt SSR needs the supported Cloudflare/Nitro adapter; do not use static asset output if server routes are required.

## Domain
Attach `vendorhub.seiftronics.co.ke` after the first deployment and complete DNS verification.

## Environment
- `NUXT_PUBLIC_SUPABASE_URL`
- `NUXT_PUBLIC_SUPABASE_ANON_KEY`
- `NUXT_PUBLIC_STOREFRONT_URL` (optional; defaults to https://seiftronics.co.ke)

Only public Supabase URL and anon key are used in browser code. Never add service-role keys, Paystack secret keys, or private credentials.

## Current workflow
- Authentication via Supabase Auth.
- Seller account status/profile via `reseller_accounts`.
- Dashboard reads `reseller_inventory`, `reseller_order_requests`, `reseller_customers`.
- Stock restocking, storefront customization and analytics link to existing seller tools on the marketplace where write operations already exist.
- Academy and growth pages provide resources; campaign execution is not yet connected to a campaign database.

## Production checks
1. Set Supabase redirect URLs for `vendorhub.seiftronics.co.ke` and local development.
2. Confirm seller RLS restricts records to the signed-in vendor.
3. Test approved, pending, rejected and logged-out states.
4. Confirm Cloudflare Nuxt/Nitro preset, build output and server functions.
5. Smoke-test domain, login, inventory, orders and linked seller workflows.
6. Verify rollback deployment.
