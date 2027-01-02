# Record check-ins on the server
Status: proposed
Context: Points and streak bonuses were worked out in the browser. `2026-12-25-add-server-backend.md` proposes moving sensitive writes behind server code; this is the first one.
Decision:
- Use a Next.js route, `POST /api/checkin`, instead of a separate backend. It uses `SUPABASE_SECRET_KEY`.
- Only emails in the new `allowed_email_domains` table can check in.
- Limit which profile columns members can write, reject negative points, and set `event_date` from the start time.
- Track the base schema in `supabase/migrations/`, and run types, tests, lint and database tests in CI.
Consequences: The browser can no longer insert check-ins. Hosting needs `SUPABASE_SECRET_KEY`, which must never have a `NEXT_PUBLIC_` name. New sensitive writes should follow the same pattern.

Production rollout for this change only, in this order. For later migrations, follow "Applying migrations to production" in `README.md`. Don't use a plain `supabase db push`, which applies every pending migration at once:
1. Mark `20261223224432_remote_schema` as applied, without running it.
2. Apply `20261223230143_lock_profile_privileges` and `20261223230841_require_ucsd_for_checkin`. The app on `main` works with both.
3. Set `SUPABASE_SECRET_KEY` for production in Netlify, then merge and wait for the deploy.
4. Check in once on the live site.
5. Apply `20261225084031_remove_direct_checkin_insert` and `20261225085331_tighten_table_rules`. Pages opened before the deploy need a reload to check in.
