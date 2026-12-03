# Claude Code Instructions

Before working, read [AGENTS.md](AGENTS.md). It contains the repository-wide architecture, coding standards, security rules and validation commands.

For this project:
- Identify the correct application before changing code: storefront, admin, Vendor Hub, Worker or Supabase migrations.
- Inspect existing patterns and related docs first.
- Never expose secrets or real customer/payment data.
- Preserve Supabase RLS, server-side authorization and Paystack webhook verification.
- Do not run production migrations, deploy, rewrite history or change repository settings without explicit user authorization.
- Make focused changes and report the exact checks performed.

If instructions conflict, follow the stricter security requirement and ask for clarification when the intended behavior is ambiguous.
