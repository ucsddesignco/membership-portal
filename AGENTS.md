<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Shared team context

- Read `docs/architecture.md` and `docs/decisions/` before changing how something works.
- If your change alters auth, the database, permissions, dependencies or architecture, add `docs/decisions/YYYY-MM-DD-short-name.md` in the same PR with `Status: proposed`. Point out any conflict with an existing decision.
- Ask the team and dev lead before acting on a major decision that isn't `accepted`.
- If your change makes `docs/architecture.md` wrong, update it in the same PR.
- Any change to a screen or navigation updates `docs/screens.md` in the same PR, using its names.
- New tables need Row Level Security and policies.
- This repo is public. Keep secrets, member data and unfixed security problems out of docs.
