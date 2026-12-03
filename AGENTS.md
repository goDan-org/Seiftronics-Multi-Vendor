# Agent Instructions

These instructions apply to the entire SeifTronics repository. Read this file before making changes. Tool-specific files may add guidance but must not weaken these rules.

## Project identity

SeifTronics is an open-source multi-vendor e-commerce and wholesale marketplace platform. The repository contains multiple Nuxt applications, a Cloudflare payment Worker, Supabase SQL migrations and operational documentation.

## First steps

1. Read the root README and the README for the module being changed.
2. Inspect the relevant implementation, types, migrations and tests before editing.
3. Identify which app owns the behavior; do not assume the root app, admin portal and Vendor Hub share the same runtime.
4. Check the current branch and working tree before making changes.
5. Make the smallest coherent change and report files changed and checks performed.

## Repository map

- `godan_base/`: main storefront Nuxt layer and shared application.
- Root `nuxt.config.ts` / `package.json`: storefront composition, scripts and dependencies.
- `admin/`: standalone administration portal.
- `godan_vendor/`: standalone vendor workspace.
- `workers/`: Cloudflare Worker, including Paystack checkout initialization and webhook handling.
- `supabase/migrations/`: ordered database schema, functions and RLS changes.
- `godan_admin/`: documentation for integrated admin operations.
- `docs/`: operational and product documentation.

## Non-negotiable security rules

- Never read, print, copy, commit, log or expose real secrets. Never ask the user to paste production credentials.
- Treat `SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, access tokens and private credentials as server-only secrets.
- Never expose private values through `NUXT_PUBLIC_*`, client-side code, browser storage or generated bundles.
- Never weaken RLS, authorization checks, webhook verification or role checks to make a feature pass.
- Treat all client input as untrusted, especially prices, discounts, totals, quantities, inventory, seller identity, roles and payment status.
- Verify payment events server-side; validate signature, reference, amount, currency and order state. Preserve idempotency.
- Use synthetic data only. Do not include customer records, addresses, phone numbers, credentials or real payment references in fixtures, logs, screenshots or docs.
- Do not run migrations or destructive commands against production. Review SQL and require an explicit human decision for production operations.

## Implementation rules

- Follow existing framework and directory conventions.
- Keep TypeScript types accurate; avoid `any` unless justified.
- Keep server-only logic out of browser bundles.
- Preserve existing behavior unless the task explicitly requests a change.
- Avoid broad refactors, dependency upgrades and unrelated formatting.
- For database changes, add a timestamped migration, inspect RLS and grants, and document rollout/rollback concerns.
- Update the relevant README, environment example and deployment notes when behavior or configuration changes.
- Never invent environment values, deployment status, test results or supported features.

## Validation

Run only relevant checks, but report exact commands and whether they passed:
- Root storefront: `npm run typecheck`, `npm run lint`, `npm run build`.
- Cloudflare storefront: `npm run build:cloudflare`.
- Admin: `cd admin && npm run build`.
- Vendor Hub: `cd godan_vendor && npm run typecheck && npm run build:cloudflare`.
- Worker: `cd workers && npx wrangler deploy --dry-run`.

If dependencies or credentials are unavailable, state the limitation rather than claiming success.

## Git and delivery

- Do not push directly to production or change repository visibility/settings unless the user explicitly requests it.
- Do not rewrite history, force-push, delete data or deploy production without explicit authorization.
- Keep changes scoped and reviewable. Summarize behavior, risks, tests and any manual follow-up.
- For changes affecting multiple apps, validate each affected app independently.
