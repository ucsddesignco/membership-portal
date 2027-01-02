# Pull requests run browser tests and protect old migrations
Status: accepted
Context: Browser tests only ran on someone's machine, and nothing stopped a change to a migration already applied to production.
Decision: CI runs `pnpm test:e2e` against a local Supabase on every pull request, and fails a pull request that changes, renames or deletes a migration that is on its base branch.
Consequences: Pull requests take a few minutes longer. The checks only block merging if branch protection requires them.
