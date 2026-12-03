# SeifTronics Admin Portal

This is the standalone Nuxt administration application in `admin/`. It is deployed separately from the customer storefront and Vendor Hub.

## Local development

Requirements: Node.js 22+ and npm.

```bash
cd admin
npm install
cp .env.example .env
npm run dev
```

Set the following public client configuration in `.env`:

- `NUXT_PUBLIC_SUPABASE_URL`: Supabase project URL.
- `NUXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase anon/publishable key.
- `NUXT_PUBLIC_STOREFRONT_URL`: canonical storefront URL, normally `https://seiftronics.co.ke`.

Do not add Supabase service-role keys or Paystack secret keys to this application. Administrative access must be enforced by Supabase RLS and trusted authorization logic, not by hiding UI routes.

## Cloudflare Pages deployment

Suggested project configuration:

- Project name: `godan-shop-admin` (or your own project name).
- Production branch: `main`.
- Root directory: `admin`.
- Build command: `npm run build`.
- Build output directory: confirm the Nuxt Cloudflare Pages output in the build logs and current Cloudflare adapter documentation.
- Node.js: `22`.

Configure the environment variables above in the Cloudflare Pages project. Attach an admin hostname only after deciding the intended domain and updating Supabase Auth redirect URLs, CORS and application links accordingly. Do not assume an old `godan.co.ke` hostname is still the production canonical domain.

The project has its own `wrangler.toml` so Pages uses the admin output rather than the root storefront configuration. The build script runs `nuxt prepare` before building.

## Security notes

- Never expose service-role or payment secrets in browser code.
- Keep administrator role assignment restricted to a trusted, privileged operation.
- Review RLS policies and server-side authorization before enabling production access.
- Use a separate Supabase project and synthetic users for development and testing.

## Current scope

The portal has a standalone sign-in and dashboard. Some management links currently open protected admin screens in the storefront while those modules are migrated. Review the actual routes and code before assuming every operation is implemented in this portal.
