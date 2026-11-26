# goDan Unified Commerce Engine

Server-only commerce infrastructure lives in this storefront repository. Browser code must
never receive Supabase service-role or Paystack secret credentials.

## Implemented foundation on this branch

- Shared server-side Supabase service client with persistence/auto-refresh disabled.
- Bearer-token authentication validation through Supabase Auth.
- Shared Paystack request helper with 15-second timeout, server-only secret, and explicit
  classification of definitive provider rejections versus ambiguous network/malformed outcomes.
- Marketplace initialize/verify routes use shared authentication and provider helpers.
- Paystack webhook uses shared Supabase client/provider verification and handles verified
  `charge.success` and `charge.failed` events plus refund status events.
- CI workflow runs storefront TypeScript checks and Cloudflare Pages production build.

## Commerce design goals

- One same-origin server API for storefront checkout; browser checkout calls Nuxt server routes.
- A shared order/payment/shipping/inventory lifecycle used by classic and marketplace carts.
- Server-owned prices and stock validation. Client requests send product IDs and quantities,
  never trusted totals, fees, commissions, or payment status.
- Authenticated user ownership enforced on checkout, verification, order retrieval,
  cancellation, and refund operations.
- Paystack initialize/verify/webhook on the server. Payment completion requires server-side
  provider verification of reference, amount, and currency.
- Idempotent order/payment transitions, webhook handling, and scheduled reconciliation for
  uncertain payment outcomes.
- Fail closed when shipping is not configured for a destination/method.
- Operational audit events for order/payment transitions; never log secrets or card data.

## Migration plan

1. **Shared server foundation** — complete enough for initial route integration; continue CI and
   review in PR #45.
2. **Marketplace checkout migration** — existing initialize/verify routes now use shared helpers.
   Review the RPC contract and verify test transactions before release.
3. **Classic checkout migration** — replace its direct call to `api.godan.co.ke` with a same-origin
   Nuxt route. First map classic WooCommerce IDs to the authoritative Supabase product UUIDs,
   and confirm shipping behavior; do not assume IDs or prices are compatible.
4. **Shared lifecycle** — normalize classic and marketplace order transitions, payments, shipping,
   inventory reservation/release, seller commissions, and refunds.
5. **Reconciliation and observability** — scheduled reconciliation in the new deployment,
   structured logs, alertable failures, and duplicate-webhook/timeout tests.
6. **Release gates** — run build/type/security checks, test-mode Paystack transactions,
   webhook delivery/recovery, configure Cloudflare server secrets, then staged rollout.
   Keep the legacy API available until payment records and traffic prove migration complete.

## Required server secrets/config

- `NUXT_PUBLIC_SUPABASE_URL`
- `NUXT_PUBLIC_SUPABASE_ANON_KEY` (public client key)
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `PAYSTACK_SECRET_KEY` (server only)
- `NUXT_PUBLIC_SITE_URL`

Never commit secret values. Never use live payment credentials in CI.

## Database/security audit (verified during migration)

- The Supabase security advisor reports leaked-password protection disabled; enable it in Supabase Auth settings before production rollout.
- Advisor flags 12 SECURITY DEFINER functions executable by authenticated users. Their definitions were reviewed and include role/ownership checks (admin permission checks, seller ownership, or payout self-ownership); do not revoke their execution blindly because application flows rely on them. Re-review after changes.
- Advisor reports 18 unindexed foreign keys. This is a performance-hardening backlog; add indexes through reviewed migrations and measure query plans.
- `marketplace_commission_settings` has RLS enabled and no policies, intentionally restricting direct access; service-role code accesses it.

## Current production blockers (verified during migration)

- Classic checkout still uses the separate `api.godan.co.ke` endpoint.
- Classic product IDs are not yet proven to match the Supabase UUIDs accepted by the order RPC.
- The production `shipping_rates` table currently has **zero active rates**. Checkout that requires
  a shipping rate will remain unavailable until actual business-approved rates are configured.
- The current Supabase product catalog contains only one active product at the time of audit.
- CI storefront typecheck/build and high-severity production dependency audit have passed on the latest tested source revision.
- Checkout idempotency is implemented with client UUIDs persisted in session storage, deterministic unique Paystack references, payload fingerprints in payment metadata, and resume logic for existing pending/success/failed transactions. Concurrent duplicate submissions and reload recovery still need integration test coverage.
- Cloudflare edge rate limiting is not configured/verified. Add rules for checkout initialization endpoints before live rollout (do not rate-limit Paystack webhooks so aggressively that provider retries are blocked).
- Secrets, webhook URL, test-mode transactions, and reconciliation need environment-level validation.

This branch is a migration in progress, not a production-ready release. Do not merge or retire
the legacy API until all blockers are closed and the payment lifecycle is tested end to end.
