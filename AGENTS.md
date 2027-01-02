# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

# Shared team context

- Read `docs/architecture.md` and `docs/decisions/` before changing how something works.
- If your change alters auth, the database, permissions, dependencies or architecture, add `docs/decisions/YYYY-MM-DD-short-name.md` in the same PR with `Status: proposed`. Point out any conflict with an existing decision.
- Ask the team and dev lead before acting on a major decision that isn't `accepted`.
- If your change makes `docs/architecture.md` wrong, update it in the same PR.
- Any change to a screen or navigation updates `docs/screens.md` in the same PR, using its names.
- New tables need Row Level Security and policies.
- Don't run `supabase db push`, `supabase migration repair` or anything else that changes production unless the person you're working with asks for it. Then follow "Applying migrations to production" in `README.md`.
- Merging to `main` doesn't deploy. Netlify deploys from `production`, which only the dev lead updates. Don't push to it.
- This repo is public. Keep secrets, member data and unfixed security problems out of docs.
