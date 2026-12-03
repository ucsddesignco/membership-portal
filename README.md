# DesignCo Membership Portal

The DesignCo member portal. Members sign in with Google, check in at events to earn points (with streak bonuses), and see their points on a dashboard.

Built with Next.js 16 (App Router), React 19, Tailwind CSS 4 and Supabase (Postgres, Auth). Tests use Vitest.

> This Next.js version has breaking changes from older releases. Read the guide in `node_modules/next/dist/docs/` before writing code (see `AGENTS.md`).

## Project layout

```
src/
  app/
    attendance/
      dashboard/           Member points dashboard
      e/[slug]/            Event check-in page (the QR code link)
      login/               Google sign-in
      admin/               Admin page
    auth/callback/         OAuth redirect handler
    privacy/               Privacy page
  lib/
    supabaseClient.ts      Supabase client (reads NEXT_PUBLIC_SUPABASE_*)
    streak.ts              Streak and bonus point rules (tested in streak.test.ts)
supabase/
  config.toml              Local Supabase stack settings
  seed.sql                 Local schema additions, test users and test events
  migrations/              Local-only snapshot of the hosted schema (gitignored)
```

## Commands

| Command | What it does |
| --- | --- |
| `pnpm install` | Install dependencies |
| `pnpm dev` | Start the dev server at http://localhost:3000 |
| `pnpm build` / `pnpm start` | Production build and serve |
| `pnpm lint` | ESLint |
| `pnpm test` | Vitest unit tests |

## Environment variables

The app needs two variables:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
```

- `.env.local` holds the **hosted (production)** project values.
- `.env.development.local` holds the **local Docker** values (`http://127.0.0.1:54321`).

`pnpm dev` loads `.env.development.local` before `.env.local`, so dev runs against local Docker by default. `env` files are gitignored, so ask a maintainer for the hosted values.

## Testing locally with a copy of production in Docker

The hosted Supabase project is the source of truth for the schema, and staff edit data there in the dashboard. **Don't test against it, and never run migrations, `supabase db push` or `supabase link` against it.** Instead, run a local Supabase stack in Docker with the same schema as production, then point `pnpm dev` at it.

### How it fits together

1. **`supabase/migrations/00000000000000_snapshot.sql`** is a copy of the hosted `public` schema: tables, RLS, policies, functions and the `ensure_rls` event trigger. It is gitignored and stays on your machine.
2. **`supabase/seed.sql`** runs after the snapshot. It adds columns that the snapshot doesn't have yet (the streak columns), creates test users, and adds test events and check-ins.

### One-time setup

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and the [Supabase CLI](https://supabase.com/docs/guides/local-development) (`brew install supabase/tap/supabase`).
2. Get the schema snapshot. It isn't in git, so either get `00000000000000_snapshot.sql` from a maintainer or build it yourself (see [Updating the snapshot](#updating-the-snapshot)). Save it to `supabase/migrations/`.
3. Create `.env.development.local`:

   ```
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key printed by `supabase start`>
   ```

### Daily workflow

```bash
# 1. Start Docker Desktop, then start the local stack
supabase start          # prints the API URL, anon key and Studio URL

# 2. Rebuild the database from snapshot + seed (wipes local data)
supabase db reset

# 3. Run the app
pnpm dev
```

Open http://localhost:3000. Local services:

| Service | URL |
| --- | --- |
| API | http://127.0.0.1:54321 |
| Postgres | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Studio (local dashboard) | http://127.0.0.1:54323 |
| Email inbox (Mailpit) | http://127.0.0.1:54324 |

Stop the stack with `supabase stop`.

### Signing in locally

Google sign-in isn't set up in the local stack. When the app is in dev mode and the Supabase URL is `127.0.0.1` or `localhost`, the login and check-in pages also show a **Local dev sign-in** form. It never appears in production builds.

| Email | Password | Seeded state |
| --- | --- | --- |
| `a@test.dev` | `password123` | Attended every past test event |
| `b@test.dev` | `password123` | Missed `streak-past-3`, so their streak is broken |
| `c@test.dev` | `password123` | No check-ins |

To try admin features, set `is_admin = true` for a user in `profiles` in local Studio.

To test check-in, open `/attendance/e/streak-test`. Its check-in window is open for two hours after each `supabase db reset`.

### Updating the snapshot

Rebuild the snapshot whenever someone changes the schema in the hosted dashboard:

1. In the hosted dashboard **SQL Editor**, run read-only queries against the system catalogs (`information_schema.columns`, `pg_policies`, `pg_get_functiondef`, `pg_event_trigger`, …) to get the current `public` tables, constraints, RLS settings, policies, functions and triggers.
2. Rewrite `supabase/migrations/00000000000000_snapshot.sql` with the same sections as before (Tables, Row level security, Policies, Functions, Triggers).
3. If production now has something that `seed.sql` was adding, remove it from `seed.sql` or keep it idempotent (`if not exists`).
4. Run `supabase db reset` to check that it applies cleanly.

Only read from production. Never write to it.

### Shipping a schema change

1. Make the change in `supabase/seed.sql`, written so it can safely run more than once.
2. Test it locally with `supabase db reset` and `pnpm dev`.
3. Apply the same SQL by hand in the hosted dashboard (SQL Editor or Table Editor) once the feature ships.
4. Update the snapshot so local matches production again.

### Troubleshooting

- **`supabase start` fails:** check that Docker Desktop is running. If ports 54321–54324 are taken, run `supabase stop --all`.
- **The app is still using production data:** check that `.env.development.local` exists and points at `127.0.0.1`, then restart `pnpm dev`.
- **Can't check in to `streak-test`:** its check-in window is relative to when you last reset, so run `supabase db reset` again.

## Contributing

- Branch from `main` (for example `feat/<name>/<feature>`).
- Run `pnpm lint` and `pnpm test` before opening a PR.
