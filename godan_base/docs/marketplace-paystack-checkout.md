# Marketplace checkout / Paystack setup

## Storefront and checkout routes

- Storefront: `https://godan.co.ke`
- Legacy API (temporary during migration): `https://api.godan.co.ke`
- Same-origin marketplace checkout initialization: `POST /api/marketplace/checkout/initialize`
- Same-origin payment verification: `GET /api/marketplace/checkout/verify?reference=...`
- New same-origin Paystack webhook: `POST /api/webhooks/paystack`

Classic checkout initialization and callback verification are migrated to same-origin Nuxt server routes on this branch. Do not disable the legacy Worker until scheduled reconciliation is moved/verified and all production tests pass.

## Storefront environment variables

Configure for Cloudflare Pages production and preview as appropriate:

- `NUXT_PUBLIC_SUPABASE_URL`
- `NUXT_PUBLIC_SUPABASE_ANON_KEY`
- `NUXT_PUBLIC_SITE_URL=https://godan.co.ke`
- `SUPABASE_SERVICE_ROLE_KEY` (server-only secret)
- `PAYSTACK_SECRET_KEY` (server-only secret; use test key before live)

Only Supabase URL and anon key are public. Do not expose service-role or Paystack keys in any `NUXT_PUBLIC_` variable. Confirm that private variables are available to Nitro server routes in the deployed Pages/Workers runtime.

## Paystack webhook

After the same-origin webhook is deployed and test verified, configure Paystack's webhook URL to:

`https://godan.co.ke/api/webhooks/paystack`

Do not remove the legacy API webhook URL until classic checkout and any legacy transactions are no longer using it. The new webhook validates the HMAC signature, independently verifies the transaction, checks the pending payment record, and only then invokes the payment-completion RPC. It also processes verified failed charges and refund events.

## Checkout lifecycle

1. Customer signs in and submits checkout.
2. Server validates the bearer token and cart format.
3. Database RPC validates active products, stock, authoritative prices, and reserves inventory.
4. A pending payment record is stored before provider initialization.
5. Paystack initialization is server-side in KES minor units; the reference is stored.
6. Customer completes hosted checkout and returns to the storefront.
7. Verification and webhook independently verify reference, amount, currency and transaction status.
8. The database completion RPC marks the order paid and creates seller ledger entries idempotently.
9. Failed transactions release inventory; ambiguous network outcomes stay pending for reconciliation.

## Shipping rates — REQUIRED

The production database was audited and currently contains **zero active shipping rates**. No rates have been fabricated.

An authorized admin must open Admin → Shipping & Delivery and add business-approved rates for actual delivery areas and methods (county, town, method, KES fee, and realistic delivery estimate). Checkout must fail closed when a destination/method has no active rate. After adding rates, test quote → checkout initialization → payment total against the stored rate and order totals.

## Classic checkout migration

Classic checkout now calls same-origin `/api/checkout/initialize` and callback verification uses `/api/checkout/verify`. The Supabase cart provides product UUIDs and the server selects the active standard shipping rate for the county/town. The server validates the user, stock, server-side prices, shipping rate, payment reference and transaction amount/currency. The order-received page verifies on callback and retries verification while pending.

Before production release, verify the classic path end to end with test credentials, including order creation, shipping fee, callback, webhook, inventory reservation/release, and duplicate events. The old Worker remains available for reconciliation during staged migration.

## Production verification

Use Paystack test keys first. Test successful, failed, pending, canceled, duplicate webhook, amount/currency mismatch, invalid signature, timeout after initialize, and callback without webhook. Never mark an order paid from the callback URL alone. Live payments must not be enabled until these checks and Cloudflare secret configuration are confirmed.
