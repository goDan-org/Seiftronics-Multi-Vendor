# Cursor Instructions

Follow [AGENTS.md](../AGENTS.md) for repository-wide instructions and [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md) for the application map.

Identify the correct app before editing. Protect Supabase service-role and Paystack secrets, preserve RLS and authorization, validate all client-controlled commerce values on trusted services, and keep payment webhook verification intact. Do not run production migrations or deploy without explicit authorization. Run and report the relevant checks.
