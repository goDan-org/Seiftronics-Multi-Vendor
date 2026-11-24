# GoDan

GoDan is a Kenyan online marketplace storefront for [godan.co.ke](https://godan.co.ke). It uses Nuxt, Supabase for authentication and marketplace data, and Paystack for payments. WordPress and WooCommerce are not part of the application.

## Requirements

- Node.js 22 or later
- A Supabase project
- A Cloudflare account for deployment
- A Paystack account for live payments

## Local setup

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Copy `.env.example` to `.env` and set:

   | Variable | Purpose |
   | --- | --- |
   | `NUXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key |
   | `NUXT_PUBLIC_API_BASE` | URL of the deployed/local GoDan Worker |
   | `NUXT_PUBLIC_SITE_URL` | Storefront URL; production is `https://godan.co.ke` |
   | `NUXT_PUBLIC_AUTH_PROVIDERS` | Optional comma-separated Supabase OAuth providers, e.g. `google,facebook` |

3. Apply the schema in `supabase/migrations/` to your Supabase project. Configure the Supabase Auth redirect URLs for your storefront and OAuth providers. Add active products and categories, and upload product images to the public `product-images` storage bucket.

4. Start the storefront:

   ```sh
   npm run dev
   ```

   The storefront runs at `http://localhost:3000`.

## Paystack Worker

The Cloudflare Worker in `workers/paystack.ts` creates orders using database prices and stock, starts Paystack checkout, and processes signed payment webhooks. Configure these Worker variables:

| Variable | Purpose |
| --- | --- |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase publishable/anon key |
| `PAYSTACK_CALLBACK_URL` | Storefront origin, such as `https://godan.co.ke` |
| `WORKER_ALLOWED_ORIGIN` | Allowed storefront origin, such as `https://godan.co.ke` |

Set `SUPABASE_SERVICE_ROLE_KEY` and `PAYSTACK_SECRET_KEY` as Cloudflare Worker secrets; never expose or commit them. Configure the Paystack webhook URL as `https://<worker-host>/api/payments/paystack/webhook`. For local Worker development, copy `.dev.vars.example` to `.dev.vars` and use Paystack test keys.

## Build and deploy

```sh
npm run typecheck
npm run build:cloudflare
npm run deploy:cloudflare:worker
```

Set the storefront environment variables in Cloudflare Pages. Set the Worker variables and secrets separately in Cloudflare Workers. Point `godan.co.ke` to the Pages deployment and set the matching `WORKER_ALLOWED_ORIGIN`.

## Project layout

- `godan_base/` — Nuxt storefront layer
- `workers/paystack.ts` — payment API and webhook Worker
- `supabase/migrations/` — marketplace database schema, row-level security, and order functions

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development and contribution guidance.
