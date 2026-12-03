# SeifTronics

**SeifTronics Open-source Multi-Vendor E-commerce and Wholesale Marketplace Platform** built with Nuxt, Vue, TypeScript, Supabase and Cloudflare. It brings retail shopping, wholesale and bulk purchasing, vendor operations, reseller workflows, inventory management and Paystack payment integration into one commerce system.

The project is designed for developers, merchants and operators who want to study, self-host, adapt and extend a modern commerce platform. It is developed by **goDan Technology**.

> **Project status:** Active development. This repository contains working application code and database migrations, but a public repository does not mean every feature is production-ready. Review the current implementation, complete the deployment checklist and test your own configuration before handling real customers or payments.

## What is included

- **Storefront** — Nuxt/Vue customer-facing commerce application.
- **Administration portal** — separate admin application and integrated admin operations for catalog, inventory, orders, payments and marketplace management.
- **Vendor Hub** — seller workspace for vendor profiles, inventory, orders and related workflows.
- **Commerce backend** — Supabase Auth, PostgreSQL, Row Level Security (RLS), Storage and database RPC functions.
- **Payment API** — Cloudflare Worker for Paystack transaction initialization and webhook verification.
- **Database migrations** — versioned SQL changes under `supabase/migrations/`.
- **Cloud deployment configuration** — Cloudflare Pages and Workers configuration, plus GitHub Actions build checks.

Feature coverage varies by module. Consult the code and module-specific README files before assuming a workflow is complete.

## Technology

| Area | Technology |
|---|---|
| Frontend | Nuxt 4, Vue 3, TypeScript |
| Styling and UI | Tailwind CSS, Reka UI, VueUse |
| Authentication and database | Supabase Auth and PostgreSQL |
| Data security | Supabase Row Level Security and server-side RPC |
| Payments | Paystack |
| Hosting and API | Cloudflare Pages and Workers |
| Tooling | Node.js, npm, Wrangler, GitHub Actions |

## Repository structure

```text
.
├── admin/                 # Standalone administration portal
├── docs/                  # Project, operations and SEO documentation
├── godan_admin/           # Integrated admin operations documentation
├── godan_base/            # Main storefront Nuxt layer and shared app
├── godan_vendor/          # Standalone vendor workspace
├── workers/               # Cloudflare Worker for payment APIs
├── supabase/migrations/   # Ordered PostgreSQL/Supabase migrations
├── .github/               # CI workflows, templates and Copilot guidance
├── AGENTS.md              # Shared AI coding-agent instructions
├── CLAUDE.md              # Claude Code entry-point instructions
├── GEMINI.md              # Gemini CLI entry-point instructions
└── README.md
```

## Requirements

- Node.js 22 or newer for the root storefront and admin build workflows.
- npm.
- A Supabase project for authentication, database and storage features.
- A Cloudflare account for Pages/Workers deployment.
- A Paystack account and server-side secret key if you enable live payments.

You can explore and develop the application without configuring live payment credentials. Use test credentials and a non-production Supabase project for development.

## Getting started

### 1. Clone and install the storefront

```bash
git clone https://github.com/godanke/seiftronics.git
cd seiftronics
npm ci
cp .env.example .env
```

Edit `.env` and set the public Supabase project URL and anon/publishable key. The storefront scripts are defined in the root `package.json`.

```bash
npm run dev
```

### 2. Run the standalone admin portal

In a separate terminal:

```bash
cd admin
npm install
cp .env.example .env
npm run dev
```

Set the Supabase public URL/key and storefront URL in `admin/.env`.

### 3. Run the Vendor Hub

In a separate terminal:

```bash
cd godan_vendor
npm install
```

Create a local `.env` using the public variables documented in [godan_vendor/README.md](godan_vendor/README.md), then run:

```bash
npm run dev
```

### 4. Run the payment Worker locally

```bash
cd workers
npm install
cp .dev.vars.example .dev.vars
npx wrangler dev
```

Use test credentials only. Never commit `.env`, `.dev.vars`, access tokens, service-role keys or payment secrets.

## Environment variables and secrets

Examples are provided in the root, `admin/`, `godan_base/` and `workers/` directories. Use the example file for the application you are configuring.

**Public browser configuration** may include:
- `NUXT_PUBLIC_SUPABASE_URL`
- `NUXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase anon/publishable key; secure database access must still be enforced with RLS)
- `NUXT_PUBLIC_SITE_URL`
- `NUXT_PUBLIC_API_BASE`
- `NUXT_PUBLIC_STOREFRONT_URL`

**Private server-side secrets** must only be configured in server/Worker runtime secrets:
- `SUPABASE_SERVICE_ROLE_KEY`
- `PAYSTACK_SECRET_KEY`

Do not prefix private values with `NUXT_PUBLIC_`. Never put secrets in source code, client bundles, screenshots, issue reports or committed configuration. Configure production values through Cloudflare/Supabase secret settings, not Git.

## Database setup

1. Create a separate Supabase project for local development or testing.
2. Review every SQL migration in `supabase/migrations/` in timestamp order.
3. Apply migrations using the Supabase CLI or SQL tooling appropriate to your environment.
4. Verify RLS is enabled and policies are correct for every exposed table and storage bucket.
5. Create and test privileged administrator roles using the documented manual process in [godan_admin/README.md](godan_admin/README.md).
6. Seed only synthetic test data in development.

**Do not blindly apply migrations to a production database.** Back up production first, inspect destructive or privileged SQL, and test migrations and authorization policies in a staging project.

## Quality checks

From the repository root:

```bash
npm ci
npm run typecheck
npm run lint
npm run build
```

The Cloudflare Pages build command is:

```bash
npm run build:cloudflare
```

For the other applications, use their local scripts:

```bash
cd admin && npm install && npm run build
cd ../godan_vendor && npm install && npm run typecheck && npm run build:cloudflare
```

For the Worker:

```bash
cd workers && npm install && npx wrangler deploy --dry-run
```

These commands are documented workflows, not a claim that every environment or deployment has already passed. CI checks run for selected application paths; review workflow results for the branch you intend to deploy.

## Deployment

Deployment is not automatic merely because the repository is public. You need to connect and configure your own hosting, database and payment accounts.

- **Storefront:** Cloudflare Pages using the root project configuration.
- **Admin portal:** Cloudflare Pages with `admin/` as the project root.
- **Vendor Hub:** Cloudflare Pages with `godan_vendor/` as the project root.
- **Payment API:** Cloudflare Workers using `workers/wrangler.toml`.

Before production:
1. Configure environment variables and secrets in the correct Cloudflare projects.
2. Confirm Supabase Auth redirect URLs, RLS, storage policies and database migrations.
3. Configure the exact allowed storefront origin in the Worker.
4. Configure the Paystack callback URL and webhook endpoint; test successful, failed, duplicate and mismatched payment events.
5. Verify domains, TLS, CORS, checkout, order fulfillment, admin access and vendor isolation.
6. Review privacy, terms, customer support and operational delivery policies.
7. Follow [docs/OPEN_SOURCE_RELEASE_CHECKLIST.md](docs/OPEN_SOURCE_RELEASE_CHECKLIST.md).

Infrastructure, domains, Supabase usage, Cloudflare usage and Paystack transactions may incur costs or require paid accounts. The MIT license makes the source code reusable; it does not make third-party hosting or payment services free.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md), follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), and review [AGENTS.md](AGENTS.md) before opening a pull request. Bug reports and feature requests should include reproducible details and must not contain credentials or personal customer data.

## AI coding assistants

Repository-wide coding guidance is in [AGENTS.md](AGENTS.md). Additional entry points are provided for [OpenAI Codex](CODEX.md), [GitHub Copilot](.github/copilot-instructions.md), [Claude Code](CLAUDE.md), [Gemini CLI](GEMINI.md) and [Cursor](.cursor/rules/seiftronics.mdc). See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the application map and trust boundaries. These instructions are advisory project guidance; humans remain responsible for reviewing generated changes.

## License and brand

Original source code in this repository is released under the [MIT License](LICENSE), unless a file or directory contains a different license or third-party notice. Dependencies, fonts, images, icons, sample data and other third-party assets remain subject to their own licenses.

The **SeifTronics**, **goDan** and related logos, names, product branding, domains and other trademarks are not granted under the MIT License. See [TRADEMARKS.md](TRADEMARKS.md) before reusing project branding.

## Links

- Website: https://seiftronics.co.ke
- Source code: https://github.com/godanke/seiftronics
- Organization: https://github.com/godanke
