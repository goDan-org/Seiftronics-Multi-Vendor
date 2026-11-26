# GoDan Shop

GoDan is a Kenyan online marketplace storefront for [godan.co.ke](https://godan.co.ke). It uses Nuxt, Supabase for authentication and marketplace data, and Paystack for payments. 

## Requirements

- Node.js 22 or later
- A Supabase project
- A Cloudflare account
- A Paystack account for live payments

## Local setup

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Copy `.env.example` to `.env` and set the storefront values:

   | Variable | Purpose |
   | --- | --- |
   | `NUXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key |
   | `NUXT_PUBLIC_API_BASE` | Local or deployed payment Worker URL |
   | `NUXT_PUBLIC_SITE_URL` | Storefront URL; production is `https://godan.co.ke` |
   | `NUXT_PUBLIC_AUTH_PROVIDERS` | Optional comma-separated Supabase OAuth providers, e.g. `google,facebook` |

3. Copy `workers/.dev.vars.example` to `workers/.dev.vars` and configure the local payment Worker. Use Paystack test credentials for local development.

4. Apply the migration in `supabase/migrations/` to your Supabase project. Configure the Supabase Auth redirect URLs for your storefront and OAuth providers. Add products and categories, then upload product images to the public `product-images` storage bucket.

5. Start the storefront and Worker in separate terminals:

   ```sh
   npm run dev
   npx wrangler dev --config workers/wrangler.toml
   ```

   The storefront runs at `http://localhost:3000`. Set `NUXT_PUBLIC_API_BASE=http://localhost:8787` in `.env` for local checkout.

## Deploy to Cloudflare

The button deploys the **payment API Worker**. The storefront is deployed separately to Cloudflare Pages.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/godanke/goDan-e-commerse/tree/main/workers)

### 1. Configure and deploy the payment Worker

The Worker in `workers/paystack.ts` creates server-priced orders, initializes Paystack transactions, and verifies signed webhooks.

1. Log in to Cloudflare:

   ```sh
   npx wrangler login
   ```

2. Deploy the Worker:

   ```sh
   npm run deploy:cloudflare:worker
   ```

3. In **Workers & Pages → godan-api → Settings → Variables and Secrets**, add these **plain-text variables**:

   | Variable | Value |
   | --- | --- |
   | `SUPABASE_URL` | Supabase project URL |
   | `SUPABASE_ANON_KEY` | Supabase publishable/anon key |
   | `PAYSTACK_CALLBACK_URL` | `https://godan.co.ke` |
   | `WORKER_ALLOWED_ORIGIN` | `https://godan.co.ke` (already set in `workers/wrangler.toml`) |

4. Add these as **Worker secrets**, not plain variables:

   ```sh
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --config workers/wrangler.toml
   npx wrangler secret put PAYSTACK_SECRET_KEY --config workers/wrangler.toml
   ```

   Cloudflare assigns the Worker a `workers.dev` URL. Use that URL as `NUXT_PUBLIC_API_BASE` in the Pages settings. Configure the Paystack webhook to `https://<worker-host>/api/payments/paystack/webhook`.

The Deploy button creates the Worker from the self-contained `workers/` directory. If configuring the generated Git build manually, use root directory `/`, build command `npm ci`, and deploy command `npm run deploy`. After deployment, add the variables and secrets above before accepting payments. The deploy script preserves variables set in the Cloudflare dashboard.

### 2. Deploy the storefront to Cloudflare Pages

1. Create a Pages project once, with `main` as its production branch:

   ```sh
   npx wrangler pages project create godan-shop --production-branch main
   ```

2. Before deploying, add these values in **Workers & Pages → godan-shop → Settings → Variables and Secrets** for both Production and Preview. These must be available to the Pages build as well as the deployed Worker:

   | Variable | Value |
   | --- | --- |
   | `NUXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
   | `NUXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key |
   | `NUXT_PUBLIC_API_BASE` | Deployed payment Worker URL |
   | `NUXT_PUBLIC_SITE_URL` | `https://godan.co.ke` |
   | `NUXT_PUBLIC_AUTH_PROVIDERS` | Optional OAuth providers, e.g. `google,facebook` |

   The build log should list the configured values, not say `Build environment variables: (none found)`. Without the Supabase URL and anon key, server rendering cannot connect to the catalog and the storefront will fail.

3. This repository's Pages command builds locally and then uploads the output. Put the same production `NUXT_PUBLIC_*` values in your ignored local `.env` before running it, so they are available during the build.

4. Deploy from the repository root:

   ```sh
   npm run deploy:cloudflare:pages
   ```

   This builds with the Cloudflare Pages Nitro preset and uploads `dist/` to the `godan-shop` Pages project.

5. In the Pages project, add `godan.co.ke` as a custom domain and complete the DNS setup in Cloudflare. Add the storefront URL to Supabase Auth's allowed redirect URLs and configure the corresponding OAuth provider settings.

## Validation

```sh
npm run typecheck
npm run lint
npm run build:cloudflare
```

Never commit `.env`, `.dev.vars`, Supabase service-role keys, or Paystack secret keys. The service-role key and Paystack secret belong only in Worker secrets.

## Project layout

- `godan_base/` — Nuxt storefront layer
- `workers/paystack.ts` — payment API and webhook Worker
- `workers/wrangler.toml` — Worker deployment configuration
- `wrangler.toml` — Cloudflare Pages configuration
- `supabase/migrations/` — marketplace database schema, row-level security, and order functions

See [CONTRIBUTING.md](./CONTRIBUTING.md) for development and contribution guidance.
