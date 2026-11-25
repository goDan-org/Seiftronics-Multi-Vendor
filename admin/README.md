# goDan Admin (Cloudflare Pages)

Separate Nuxt admin portal deployment. This is an initial isolated portal; its management links currently open the existing protected storefront admin modules until those screens are migrated here.

## Cloudflare Pages setup
- Project name: `godan-admin`
- Production branch: `main`
- Root directory: `admin`
- Build command: `npm run build`
- Build output directory: `.output/public`
- Node compatibility: Node.js 22
- Custom domain: `administration.godan.co.ke`

## Environment variables
Set for Production (and Preview only if needed):
- `NUXT_PUBLIC_SUPABASE_URL`: Supabase project URL
- `NUXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase anon/publishable key
- `NUXT_PUBLIC_STOREFRONT_URL`: `https://godan.co.ke`

Never add Supabase service-role or Paystack secret keys to this portal. All privileged data/actions must continue to be enforced by Supabase RLS and server-side authorization.

After first successful deployment, add the custom domain under Pages > Custom domains. In Supabase Auth, ensure the admin portal URL is included in Site URL / redirect allowlist as appropriate for sign-in flows.
