# goDan Unified Commerce Engine

This directory contains server-only commerce infrastructure. Browser code must never receive
Supabase service-role or Paystack secret credentials.

## Design goals

- One same-origin server API for storefront checkout; client checkout logic should call Nuxt
  server routes rather than a separately hosted API.
- A shared order/payment/shipping/inventory lifecycle used by classic and marketplace carts.
- Server-owned price and stock validation. Client requests may send product IDs and quantities,
  never trusted totals, fees, commissions, or payment status.
- Authenticated user ownership enforced on checkout, verification, order retrieval, cancellation,
  and refund operations.
- Paystack initialization and verification on the server. A payment is completed only after
  server-side provider verification of reference, amount, currency, and expected metadata.
- Idempotent order/payment state transitions, webhook signature verification, and scheduled
  reconciliation for uncertain payment outcomes.
- Fail closed when shipping is not configured for a destination/method. No invented shipping
  charges.
- Operational audit events for order/payment transitions, with secrets and full card data excluded.

## Migration plan

1. **Shared server foundation** — server-only Supabase client, bearer-token validation, and
   Paystack request helper. This is the initial implementation in `server/utils/commerce.ts`.
2. **Marketplace checkout migration** — refactor the existing marketplace initialize/verify routes
   to use the shared foundation and strengthen payment metadata validation.
3. **Classic checkout migration** — replace its direct call to `api.godan.co.ke` with a
   same-origin Nuxt route. Preserve the current WooCommerce cart/order behavior until its
   product ID, pricing, shipping, and order RPC contracts are audited and mapped.
4. **Shared lifecycle** — normalize classic and marketplace order state transitions, payment
   records, shipping quotes, inventory reservation/release, commissions, and refunds.
5. **Reconciliation and observability** — add reliable scheduled reconciliation, structured
   logs, alertable failure conditions, and idempotency/duplicate-webhook tests.
6. **Release gates** — run build/type/security checks, test Paystack test-mode transactions,
   verify webhook delivery and recovery, configure Cloudflare server secrets, then deploy
   behind a staged rollout. Keep the legacy API available until traffic and payment records
   prove the migration is complete.

## Required server secrets

- `NUXT_PUBLIC_SUPABASE_URL`
- `NUXT_PUBLIC_SUPABASE_ANON_KEY` (public client key)
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `PAYSTACK_SECRET_KEY` (server only)
- `NUXT_PUBLIC_SITE_URL`

Never commit actual secret values. Never use live payment credentials in CI.

## Production gate

This foundation is not, by itself, a completed production migration. Existing classic checkout
still depends on the legacy API and must be migrated and end-to-end tested before removing
that dependency. Marketplace routes also require regression tests before release.
