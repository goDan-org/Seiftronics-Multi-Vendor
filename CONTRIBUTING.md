# Contributing to SeifTronics

Thank you for considering a contribution. SeifTronics is an open-source multi-vendor e-commerce and wholesale marketplace platform. Contributions should improve reliability, security, accessibility, maintainability or documented functionality.

## Before you start

1. Read the root [README](README.md) and [AGENTS.md](AGENTS.md).
2. Check existing issues and pull requests to avoid duplicate work.
3. For large changes, open an issue first to discuss the proposed approach.
4. Never use production customer data, live payment credentials or real personal information in development or tests.

## Development setup

Use Node.js 22+ and npm for the root storefront. Follow the relevant module setup in the root README:
- Root storefront: `npm ci`
- Admin portal: `cd admin && npm install`
- Vendor Hub: `cd godan_vendor && npm install`
- Payment Worker: `cd workers && npm install`

Use local environment files based on the committed `.env.example` files. These local files are ignored by Git and must never be committed.

## Branches and commits

- Create a focused branch from the latest `main`, for example `feat/vendor-onboarding`, `fix/payment-webhook` or `docs/deployment-guide`.
- Keep each pull request focused on one logical change.
- Use clear commit messages such as `feat: add vendor inventory filters` or `fix: validate payment webhook amount`.
- Do not force-push shared branches or rewrite project history without maintainer approval.

## Code expectations

- Follow the conventions and patterns already used in the affected application.
- Prefer small, typed, testable changes over broad rewrites.
- Keep secrets and privileged operations on the server.
- Preserve Supabase RLS boundaries; never weaken a policy merely to make a UI flow work.
- Treat prices, totals, stock, user roles and payment status as untrusted until validated by trusted server-side logic.
- Make database migrations additive and reversible where practical. Document any destructive or operationally sensitive migration.
- Do not add dependencies without explaining why they are needed.
- Keep accessibility, responsive behavior and error/loading/empty states in mind.
- Update relevant docs and environment examples when configuration changes.

## Checks

Run the checks relevant to your changes. For the root storefront:

```bash
npm run typecheck
npm run lint
npm run build
```

For the Vendor Hub:

```bash
cd godan_vendor
npm run typecheck
npm run build:cloudflare
```

For the admin portal:

```bash
cd admin
npm run build
```

For the Worker:

```bash
cd workers
npx wrangler deploy --dry-run
```

If a check cannot be run, say so in the pull request and explain why. Do not claim checks passed unless you ran them.

## Pull requests

A useful pull request includes:
- What changed and why.
- Which application(s) or database migrations are affected.
- Screenshots or a short recording for visible UI changes, using synthetic data.
- Tests and commands run, with results.
- Required environment or deployment changes.
- Security, privacy, migration and rollback considerations.

Keep PRs reviewable. Do not bundle unrelated formatting or refactoring.

## Reporting bugs

Use GitHub Issues with a clear title, expected behavior, actual behavior, reproduction steps, environment and relevant logs. Redact tokens, email addresses, customer details, payment references and other sensitive information.

For security vulnerabilities, follow [SECURITY.md](SECURITY.md) and use private reporting instead of a public issue.

## License

By submitting a contribution, you agree that your contribution is provided under the repository's MIT License. You retain ownership of your contribution while granting the rights described by that license.
