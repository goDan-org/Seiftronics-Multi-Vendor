# goDan Admin Portal (Cloudflare Pages)

## Cloudflare Pages setup
- Project name: `godan-shop-admin`
- Production branch: `main`
- Root directory: `admin`
- Build command: `npm run build`
- Build output directory: `dist`
- Node compatibility: Node.js 22
- Custom domain: `administration.godan.co.ke`

## Environment variables
Set for Production:
- `NODE_VERSION` = `22`
- `NUXT_PUBLIC_SUPABASE_URL`: Supabase project URL
- `NUXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase anon/publishable key
- `NUXT_PUBLIC_STOREFRONT_URL`: `https://godan.co.ke`

The admin project includes its own `wrangler.toml` so Pages uses the admin output directory rather than the storefront's root Wrangler config. The build script explicitly runs `nuxt prepare` before build to generate local Nuxt TypeScript configs.

Never add Supabase service-role or Paystack secret keys to this portal. Admin authorization and data permissions remain enforced by Supabase RLS and server-side authorization.

The initial portal dashboard and sign-in are hosted separately. Management links currently open existing protected storefront admin screens while those modules are migrated.
