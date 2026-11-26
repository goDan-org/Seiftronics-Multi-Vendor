# SeifTronics 

**SeifTronics** is an electronics retailer and regional supply partner headquartered in Wajir, serving individuals, retailers, resellers, wholesalers, businesses and institutions across Garissa, Wajir and Mandera.

The storefront and trade supply platform make electronics easier to source locally and regionally—helping businesses replenish stock without unnecessary long-distance sourcing trips.

## Platform
- Nuxt and Vue storefront
- Supabase Auth, Postgres, Storage and RPC
- Cloudflare Pages storefront and admin
- Paystack checkout and payment verification
- Retail shopping and marketplace/trade foundations

## Repository layout
- `godan_base/` — storefront app and shared configuration
- `admin/` — dedicated administration portal
- `workers/` — payment API Worker and deployment configuration
- `docs/` — supporting commerce documentation

## Brand and service coverage
- **Brand:** SeifTronics (no hyphen)
- **Headquarters / physical shop:** Wajir Town, Wajir County, Kenya
- **Initial regional delivery markets:** Garissa, Wajir and Mandera counties
- **Website:** https://seiftronics.co.ke

SeifTronics does not claim physical branches in Garissa or Mandera. Regional availability, fees and delivery estimates must be configured from actual service routes and operational capacity.

## Development
Requires Node.js 22+ and npm.
```bash
npm ci
cp .env.example .env
npm run dev
```
Populate Supabase public settings in `.env`. Never commit secrets.

## Environment configuration
| Variable | Description |
|---|---|
| `NUXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon/publishable key |
| `NUXT_PUBLIC_SITE_URL` | Canonical URL; production: `https://seiftronics.co.ke` |
| `NUXT_PUBLIC_API_BASE` | API base URL; keep current API during migration |
| `NUXT_PUBLIC_AUTH_PROVIDERS` | Optional OAuth providers |

Private checkout settings must remain server-side: `SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`.

## Domain migration
The new canonical storefront domain is `https://seiftronics.co.ke`. DNS, Cloudflare Pages custom-domain assignment, Supabase Auth redirect allowlists, payment callback/webhook URLs, and Search Console are operational steps and are not changed by this code PR.

Keep the legacy `godan.co.ke` domain and API available until a deliberate migration is completed. Preserve equivalent product URLs and configure permanent redirects only after the new storefront is verified.

## Regional strategy
Wajir is the fulfillment headquarters. The initial regional market is Garissa, Wajir and Mandera. Pages, trade/reseller pricing, shipping routes, delivery rates and availability must reflect real operational coverage—not invented branches, prices, stock or delivery promises.

Use feature branches and pull requests. Run the applicable type checks, builds and security checks before merging.
## Search visibility and SEO
The storefront includes canonical URLs, structured data, regional pages for Garissa/Wajir/Mandera, trade content, robots.txt and a dynamic sitemap at `/sitemap.xml`. Before indexing, deploy the canonical domain, verify it in Google Search Console and Bing Webmaster Tools, then submit the sitemap. See [`docs/SEO_AND_INDEXING.md`](docs/SEO_AND_INDEXING.md) for the launch and monitoring checklist. SEO pages are written around real regional supply needs and must not overstate stock, routes, physical branches or delivery commitments.
