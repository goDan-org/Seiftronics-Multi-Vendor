# Architecture overview

This document describes the repository structure and trust boundaries visible in the current source. It is a practical map for contributors, not a guarantee that every planned marketplace workflow is complete.

## Applications and services

### Storefront

The root Nuxt application composes the `godan_base/` Nuxt layer. It is the customer-facing storefront and includes shared UI, pages, composables and Supabase client integration.

- Root `nuxt.config.ts` extends `./godan_base`.
- Root `package.json` provides storefront development, type-check, lint and build scripts.
- Public Supabase configuration is read from `NUXT_PUBLIC_SUPABASE_URL` and `NUXT_PUBLIC_SUPABASE_ANON_KEY`.
- Private service-role and payment secrets are configured through server runtime configuration and must never enter the client bundle.

### Admin portal

`admin/` is a separate Nuxt application with its own package manifest, environment example and Cloudflare Pages configuration. Its client uses public Supabase configuration. Database policies and privileged server-side operations must remain the actual authorization boundary; hiding an admin screen is not authorization.

The `godan_admin/` directory documents integrated admin operations in the storefront application.

### Vendor Hub

`godan_vendor/` is a separate Nuxt application for seller/vendor workflows. It uses the public Supabase client configuration and relies on database authorization to isolate seller data.

### Payment Worker

`workers/paystack.ts` is a Cloudflare Worker that handles Paystack payment initialization and webhook processing.

At a high level, the checkout path:
1. Receives a request with a signed-in user's bearer token.
2. Validates the token by asking Supabase Auth for the user.
3. Validates the submitted cart shape.
4. Calls the trusted database order-creation RPC.
5. Records a pending payment and initializes a Paystack transaction.
6. Returns the hosted authorization URL to the client.

The webhook path verifies the Paystack HMAC signature, looks up the payment reference, checks the amount and currency for successful charges, and calls database functions to complete or release the order. Preserve these trust boundaries and idempotency protections when modifying payment logic.

### Supabase

`supabase/migrations/` contains ordered SQL migrations for marketplace schema, authorization, seller workflows, inventory, payments, shipping, reseller functionality, refunds and related operations.

Review each migration for:
- RLS enablement and policies.
- Function ownership, grants and execution privileges.
- Security-definer functions and their search paths.
- Data isolation across customers, sellers, resellers and administrators.
- Transaction safety, locking, idempotency and rollback behavior.

Do not treat a successful migration as proof that policies are correct. Test with representative roles in a non-production Supabase project.

## Trust boundaries

| Component | Trust level | Rules |
|---|---|---|
| Browser / storefront | Untrusted | Validate all input on trusted services; never trust prices, roles or payment state from the browser |
| Supabase anon/publishable key | Public | Safe to ship only when RLS and grants are correctly configured |
| Supabase service-role key | Privileged secret | Server/Worker only; bypasses RLS and must never be exposed |
| Paystack secret | Privileged secret | Server/Worker only; verify webhook signatures |
| Database RPC | Trusted boundary only when correctly secured | Validate caller, permissions, data and transaction invariants |
| GitHub Actions | Build automation | Minimal permissions; never expose secrets to untrusted PR code |

## Deployment topology

The repository includes separate Cloudflare deployment configurations for the storefront, admin portal, Vendor Hub and payment Worker. Each deployment needs its own correct build root, environment values, secrets, custom domain and runtime configuration.

Domain and CORS values in the source may represent different stages of a migration. Verify the intended production hostname in every app, Worker, Supabase redirect allowlist and payment callback before deploying. Do not assume the defaults in a config file are current production settings.

## Change guidance

- Change the correct app rather than duplicating business logic across clients.
- Keep privileged logic in the Worker or secured database functions.
- Prefer shared database invariants over client-only checks.
- Keep migrations timestamped and reviewed.
- Update this document when application boundaries or payment flows materially change.
