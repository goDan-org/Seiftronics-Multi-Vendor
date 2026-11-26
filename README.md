# goDan Shop

**goDan Shop** is a Kenyan marketplace storefront for [godan.co.ke](https://godan.co.ke). The application uses Nuxt, Supabase, Cloudflare Pages/Workers, and Paystack for checkout.

## Production services

| Service | URL / location | Role |
|---|---|---|
| Storefront | https://godan.co.ke | Product discovery, customer accounts, cart and checkout |
| API | https://api.godan.co.ke | Server-side checkout/payment initialization and Paystack webhook |
| API health | https://api.godan.co.ke/api/health | API availability check |
| Database/auth | Supabase | Authentication, marketplace data, orders, payment and shipment records |
| Payments | Paystack | Hosted payment authorization and payment verification |

The API root may return `Not found`; this is expected because the Worker is API-only. Check its health at `/api/health`.

## Technology

- Nuxt 4 and Vue
- Supabase Auth, Postgres, Storage and RPC
- Cloudflare Pages (storefront)
- Cloudflare Workers (payment API)
- Paystack (payments)

## Repository layout

- `godan_base/` — storefront application/configuration
- `workers/paystack.ts` — API routes and payment webhook handling
- `workers/wrangler.toml` — Cloudflare Worker configuration
- `workers/package.json` — Worker dependencies and scripts
- `supabase/migrations/` — schema, policies, RPCs, marketplace and shipping migrations
- `docs/` — supporting documentation

## Prerequisites

- Node.js 22+
- npm
- Supabase project
- Cloudflare account
- Paystack account (start with test credentials)

## Local development

Run these commands from the repository root:

```bash
npm ci
cp godan_base/.env.example godan_base/.env
```

Fill in the public Supabase values in the environment file used by your Nuxt build. For checkout/API local development, create `workers/.dev.vars` from `workers/.dev.vars.example` and set the Worker values there. Never commit environment files or secrets.

Start the storefront:

```bash
npm run dev
```

Start the API Worker in another terminal:

```bash
npm run dev -- --config workers/wrangler.toml
```

Local checkout should use the local Worker URL (usually `http://localhost:8787`) via `NUXT_PUBLIC_API_BASE`. In production the default API base is `https://api.godan.co.ke`.

## Environment configuration

### Cloudflare Pages — storefront

Configure these variables in the Pages project for both Production and Preview as appropriate:

| Variable | Description |
|---|---|
| `NUXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anon/publishable key |
| `NUXT_PUBLIC_SITE_URL` | Canonical storefront URL (production: `https://godan.co.ke`) |
| `NUXT_PUBLIC_API_BASE` | API base URL (production: `https://api.godan.co.ke`) |
| `NUXT_PUBLIC_AUTH_PROVIDERS` | Optional comma-separated OAuth providers |

### Cloudflare Worker — API

Worker name: `godan-api`  
Custom domain: `https://api.godan.co.ke`

Set the following Worker variables:

| Variable | Type | Value |
|---|---|---|
| `SUPABASE_URL` | Variable | Supabase project URL |
| `SUPABASE_ANON_KEY` | Variable | Supabase anon/publishable key |
| `PAYSTACK_CALLBACK_URL` | Variable | `https://godan.co.ke` |
| `WORKER_ALLOWED_ORIGIN` | Variable | `https://godan.co.ke` |

Set these as **Worker secrets**, not plain text variables:

- `SUPABASE_SERVICE_ROLE_KEY`
- `PAYSTACK_SECRET_KEY`

Never commit secrets or expose them in `NUXT_PUBLIC_*` variables.

## Deploy

### API Worker

From repository root:

```bash
npm run deploy:cloudflare:worker
```

The deploy script uses `workers/wrangler.toml`. The Worker domain should be configured in Cloudflare. Health check:

```
https://api.godan.co.ke/api/health
```

Expected response:

```json
{ "ok": true, "service": "godan-api" }
```

Configure the Paystack webhook URL in the Paystack dashboard:

```
https://api.godan.co.ke/api/payments/paystack/webhook
```

### Storefront

Build and deploy to Cloudflare Pages:

```bash
npm run build:cloudflare
npm run deploy:cloudflare:pages
```

Ensure the Pages project has its environment variables set before the production build. The custom domain `godan.co.ke` should be connected to the Pages project, and Supabase Auth redirect URLs should include the storefront domain.

## Checkout and payment flow

1. Customer signs in and submits checkout.
2. Storefront sends product IDs, quantities and customer details to the API with the user's Supabase bearer token.
3. Backend validates the session and creates an order using database-controlled product/stock/price values.
4. API initializes a Paystack transaction using the server-calculated total.
5. Customer completes payment on Paystack and returns to the storefront order confirmation route.
6. Paystack webhook is received at the API. The Worker validates the signature and verifies payment details against the pending transaction before marking the order paid.

Do not manually mark orders paid to simulate successful payment. Use Paystack test mode and verify the webhook-driven update.

## Shipping status

Shipping rates, shipment records, tracking events, and shipment creation after payment are being developed. The selected shipping rate/fee must be validated and included in the server-calculated checkout total before shipping payment collection is considered production-ready. Verify checkout, payment, order status, shipment creation, and tracking end-to-end before accepting live orders.

## Validation

Run the following from repository root:

```bash
npm run typecheck
npm run lint
npm run build:cloudflare
```

## Security

- Never commit `.env`, `.dev.vars`, or other credential files.
- Service-role and Paystack secrets must remain server-side in Worker secrets.
- Client-side Supabase code uses only the anon/publishable key.
- Use Paystack test credentials and test payments before live transactions.
- Keep database migrations in `supabase/migrations/` and review RLS policies for any new tables.

## Contribution workflow

Please use feature branches and pull requests into the default branch. Describe the change, tests/build validation, any migrations, and required environment changes. See [CONTRIBUTING.md](./CONTRIBUTING.md).
