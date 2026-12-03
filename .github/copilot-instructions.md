# GitHub Copilot Instructions

Follow the repository-wide instructions in [AGENTS.md](../AGENTS.md).

## Project-specific guidance

- This repository contains separate Nuxt applications: the storefront, `admin/` and `godan_vendor/`, plus a Cloudflare Worker in `workers/`.
- Confirm which app owns a feature before editing; do not assume components or runtime configuration are shared.
- Keep secrets server-side. Never place service-role keys, Paystack secret keys or access tokens in `NUXT_PUBLIC_*` variables or browser code.
- Preserve Supabase Row Level Security and authorization checks. Do not use the service-role key as a workaround for missing policies.
- Treat client-supplied prices, totals, stock, roles and payment state as untrusted.
- Keep Paystack webhook signature verification, amount/currency checks and idempotent order completion intact.
- For SQL changes, create a timestamped migration and review grants, RLS and rollback implications.
- Update the relevant documentation and example environment file when configuration changes.
- Prefer small, typed, accessible changes that match existing project patterns.
- Do not claim a test, build or deployment succeeded unless it was actually run.
