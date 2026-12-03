# OpenAI Codex Instructions

Read [AGENTS.md](AGENTS.md) first. It defines the project architecture, security requirements, coding conventions and validation commands for every task in this repository.

Before editing:
1. Identify the owning application or service.
2. Read the relevant module README and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).
3. Inspect existing code, database migrations and tests.
4. Make the smallest safe change that satisfies the request.

Never expose credentials or personal data, weaken Supabase RLS, bypass server-side payment verification, or run production migrations/deployments without explicit authorization. Report exact files changed, commands run, results and remaining manual steps.
