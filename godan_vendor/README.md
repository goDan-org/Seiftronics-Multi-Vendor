# SeifTronics Vendor Hub

Independent Nuxt 4 application for the seller portal. Deploy separately from the storefront and admin.

## Cloudflare Pages setup
- Root directory: `godan_vendor`
- Build command: `npm run build`
- Build output directory: `.output/public` (Nuxt Cloudflare Pages adapter may output server assets; select Nuxt preset/build instructions for SSR)
- Production domain: `vendorhub.seiftronics.co.ke`

## Environment variables
- `NUXT_PUBLIC_SUPABASE_URL` — Supabase project URL
- `NUXT_PUBLIC_SUPABASE_ANON_KEY` — public anon/publishable key
- `NUXT_PUBLIC_STOREFRONT_URL` — storefront URL (optional, defaults to https://seiftronics.co.ke)

No secret keys are used by the Vendor Hub frontend.

## Features in this initial standalone release
- Separate responsive Vendor Hub shell, nav and dashboard
- Supabase Auth login and registration
- Account status and reseller approval state
- Dashboard overview metrics for approved reseller accounts
- Inventory listing
- Order request history
- Customer list
- Storefront manager shortcut
- Seller Academy overview
- Vendor support and Vendor Centre shortcuts

## Important
This app reads existing reseller tables and does not replace the storefront reseller application or marketplace admin. Access remains subject to existing Supabase RLS and reseller approval. Deploy and test with the production schema before opening vendor access.
