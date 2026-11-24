# Contributing

Thank you for contributing to GoDan.

## Development

1. Install Node.js 22 or later and run `npm ci` from the repository root.
2. Copy `.env.example` to `.env` and configure the Supabase storefront values. For checkout work, copy `workers/.dev.vars.example` to `workers/.dev.vars` and configure the local Worker.
3. Apply the Supabase migration to a development project before testing database-backed features.
4. Run `npm run dev` to start the storefront.

Before submitting changes, run the checks relevant to your work:

```sh
npm run typecheck
npm run lint
npm run build:cloudflare
```

Do not commit `.env`, `.dev.vars`, Supabase service-role keys, or Paystack secrets. Database changes belong in `supabase/migrations/`; public storefront code must use the Supabase anon key and must not contain privileged credentials.

## Pull requests

- Use a descriptive branch name and a Conventional Commit-style title.
- Explain the behavior change and include screenshots for visible storefront changes.
- Mention any required environment variables or Supabase migration steps.
- Confirm that the pull request targets this repository's default branch.
