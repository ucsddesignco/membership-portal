# Contributors apply their own production migrations
Status: proposed
Context: The README sent every production migration through the dev lead and told contributors not to run `supabase db push`. That made releases wait on one person.
Decision: whoever releases an approved pull request applies its migrations with `supabase db push`, following "Applying migrations to production" in `README.md`: dry run, backup, push, check. Pull requests are still reviewed as before.
Consequences: More people need access to the production Supabase project, which includes member data. Don't run migrations by hand in the SQL editor, because `db push` won't know they were applied. Only one person pushes at a time. This replaces the "don't use a plain `supabase db push`" advice in `2026-12-28-server-check-in.md`, which was for that rollout.
