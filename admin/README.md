# goDan Admin (Cloudflare Pages)

A separate Nuxt admin portal in this repository. The initial portal authenticates against Supabase and verifies admin status using the existing `is_admin()` RPC. Its dashboard provides a live overview and links to existing protected admin modules on the storefront domain; those modules will be migrated to this app in later work.

## Cloudflare Pages setup

Create a second Pages project, independent of the storefront:

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
2. Select the GitHub repository **godanke/goDan-shop**.
3. Project name: **godan-admin**.
4. Production branch: **main**.
5. In **Build settings**, set:
   - Framework preset: **Nuxt** (or leave as None if preset doesn't provide compatible defaults)
   - Root directory: **admin**
   - Build command: **npm run build**
   - Build output directory: **.output/public**
6. Set build environment variables (Production; add Preview only if you intend to use it):
   - `NODE_VERSION` = `22`
   - `NUXT_PUBLIC_SUPABASE_URL` = your Supabase project URL
   - `NUXT_PUBLIC_SUPABASE_ANON_KEY` = Supabase anon/publishable key
   - `NUXT_PUBLIC_STOREFRONT_URL` = `https://godan.co.ke`
7. Save and deploy. Review build output; this setup has not yet been verified by a live Cloudflare build.
8. Once a successful deployment exists, open the project → **Custom domains** → **Set up a custom domain** and add `administration.godan.co.ke`. Complete the DNS prompts in Cloudflare.
9. In Supabase → Authentication → URL Configuration, add the admin host to the allowed redirect URLs (for example `https://administration.godan.co.ke/**`). Keep the storefront redirect entries too.
10. Recommended: protect Cloudflare Pages preview deployments using Cloudflare Access, and enable MFA for admin accounts.

## Environment variables

Use `admin/.env.example` as a reference for local development.

Never place the Supabase service-role key, Paystack secret key, or other privileged secrets in this frontend. Admin access is checked through Supabase, and actual database permissions must remain enforced by RLS and server-side RPC authorization.

## Current migration status

The admin portal is separated for its own deployment/domain. The dashboard and sign-in are hosted here; module links currently open the existing storefront admin routes. Migrating each module into this app is the next development stage.
