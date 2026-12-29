# Membership Portal

Event check-in and points for members. Built with Next.js and Supabase.

Development runs against a **local** Supabase database in Docker, filled with fake data. You don't need access to production, and nothing you do locally changes it.

## Requirements

- [Docker Desktop](https://docs.docker.com/get-started/get-docker/), running
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) (`brew install supabase/tap/supabase`)
- Node.js 22.12+ or 24
- [pnpm](https://pnpm.io/installation)

## First-time setup

Run these from the repo root.

**1. Install dependencies**

```bash
pnpm install
```

**2. Start the local database**

```bash
supabase start
```

The first run downloads the Docker images and takes a few minutes. It builds the tables from `supabase/migrations/` and loads test data from `supabase/seed.sql`.

**3. Create `.env.local`**

```bash
supabase status -o env
```

Create a file named `.env.local` in the repo root with the `ANON_KEY` and `SECRET_KEY` values from that output:

```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY>
SUPABASE_SECRET_KEY=<SECRET_KEY>
```

The server uses `SUPABASE_SECRET_KEY` to record check-ins. It bypasses all database access rules, so never commit it or give it a `NEXT_PUBLIC_` name.

> **Before running the app, check that the URL is `127.0.0.1` or `localhost`.** A `supabase.co` URL means you are working on production data.

**4. Run the app**

```bash
pnpm dev
```

Open http://localhost:3000/attendance/login and sign in as `a@test.dev` (see below).

## Testing check-ins

`supabase/seed.sql` holds copies of real past events. To check in, also load the streak fixtures, which add an open event called `streak-test`:

```bash
pnpm db:seed:streak
```

Every test account uses the password `password123`. Sign in with the **Local dev sign-in** form on an event page. Google sign-in is not set up locally.

| Account | History | Checking in to `streak-test` gives |
| --- | --- | --- |
| `a@test.dev` | Attended every past fixture event | 100 points + 100 bonus (streak of 8, 2x) |
| `b@test.dev` | Missed `streak-past-3` | 100 points + 40 bonus (streak of 3, 1.4x) |
| `c@test.dev` | Attended nothing | 100 points, no bonus |

The app has no sign-out button, so use a separate private window for each account.

Things to check:

- **Check in:** open `/attendance/e/streak-test`, sign in and click **Check in**.
- **It persists:** reload. The result should still show.
- **Ended event:** as `c@test.dev`, check in at `/attendance/e/streak-past-1`. You should see "This event has ended."
- **Totals:** after signing in, open `/attendance/dashboard`.

`streak-test` stays open for 2 hours after the fixtures are loaded. To reopen it and clear your check-ins:

```bash
supabase db reset && pnpm db:seed:streak
```

This erases your local database and rebuilds it from the migrations and seed.

### Browser tests

With `pnpm dev` running on port 3000 and `.env.local` set up as above:

```bash
pnpm exec playwright install chromium   # first time only
pnpm test:e2e
```

This **resets your local database** and leaves test events and users in it. It refuses to run against a non-local Supabase URL. CI does not run it.

## Browsing and editing local data

Supabase Studio runs at http://127.0.0.1:54323. To make a test account an admin, run this in its SQL editor:

```sql
update public.profiles set is_admin = true where email = 'a@test.dev';
```

## Changing the database

Never edit tables by hand in production, and don't edit a migration that others have already run.

```bash
supabase migration new describe_your_change   # creates an empty .sql file
# write your SQL in that file
supabase db reset                             # apply it locally and test
```

Commit the migration with the code that needs it. Add `enable row level security` and policies for any new table. Applying a migration to production is a separate step: ask the dev lead, and don't run `supabase db push` yourself.

Check-ins are recorded only by the server route `src/app/api/checkin`; the browser can't insert them.

Only `@ucsd.edu` accounts can check in. The allowed domains are in the `allowed_email_domains` table; the local seed adds `test.dev`.

The first migration was rebuilt from production's structure on 2026-12-23. It does not include auth provider settings, edge functions, secrets or storage file limits.

## Checks before a pull request

```bash
pnpm exec tsc --noEmit
pnpm test
pnpm lint --max-warnings 0
```

Lint must report no errors and no warnings.

CI runs these on every pull request, then rebuilds a database from the migrations and seed and runs the database tests. To run those locally:

```bash
supabase test db
```

The tests are in `supabase/tests/database/`. Add one when you add or change a policy.

## Deploying

The site is hosted on Netlify as the `dco-attendance` project and is live at https://attendance.designatucsd.com. Build settings and environment variables are set in Netlify, not in this repo.

- **Pull requests:** Netlify builds a preview of each one and comments the link on it.
- **Production:** merging to `main` deploys the live site. Don't push to `main` directly.

> **Previews use the production database.** Anything you save on a preview is real data. Test check-ins and other writes locally instead.

Merging does **not** apply database migrations. If your pull request adds one:

1. Say in the pull request whether it must be applied before or after the code deploys. Apply it before if the new code needs it, and after if it would break the code that is live now.
2. Ask the dev lead to apply it to production.
3. After the deploy and the migration are both done, check the change on the live site.

For an example of a rollout in a set order, see [`docs/decisions/2026-12-28-server-check-in.md`](docs/decisions/2026-12-28-server-check-in.md).

## Stopping and troubleshooting

```bash
supabase stop     # stop the containers; local data is kept
```

- **`Cannot connect to the Docker daemon`:** start Docker Desktop, then retry.
- **Port already in use:** another Supabase project is probably running. Run `supabase stop` in that project.
- **No "Local dev sign-in" form:** check `.env.local`, then restart `pnpm dev`.
- **"This event has ended" on `streak-test`:** run `supabase db reset && pnpm db:seed:streak`.
- **"Event not found" on `streak-test`:** run `pnpm db:seed:streak`.

## Exporting event feedback

Feedback answers are anonymous in the export. Use these steps to pull them into Google Sheets for board meetings:

1. In the Supabase dashboard, open the **SQL Editor** and run one of these:
   - `select * from feedback_export;` gives every response: date, event, type, rating, would come again, and the three written answers.
   - `select * from feedback_summary;` gives one row per event: response count, average rating, and % who would come again.
2. Click **Export → CSV**.
3. In Google Sheets, go to **File → Import → Upload**, then choose **Replace current sheet**. Keeping one tab per export works well.

Save both queries as SQL Editor snippets so each export takes one click. The views can only be read from the dashboard. Signed-in members can't read them through the app API.

## Shared team docs

These keep teammates and coding agents working from the same information.

| File | What it's for |
| --- | --- |
| `AGENTS.md` | Rules coding agents follow. `CLAUDE.md` imports it. |
| `docs/architecture.md` | How the app on `main` fits together |
| `docs/decisions/` | One file per major decision, with the reason |

### Making a decision

1. Add `docs/decisions/YYYY-MM-DD-short-name.md` in the same pull request as the change, with `Status: proposed`. The template is in [`docs/decisions/README.md`](docs/decisions/README.md).
2. Discuss major decisions with the team and dev lead.
3. Once agreed, the reviewer changes the status to `accepted` before merging.

If your change makes `docs/architecture.md` wrong, update it in the same pull request.

### Automation

- **Session start (Claude Code only):** `.claude/settings.json` fetches `main` and lists commits to `docs/` and `AGENTS.md` that your branch doesn't have.
- **Before an agent finishes (Claude Code only):** if watched files changed but `docs/architecture.md` didn't, `.claude/hooks/check-architecture.sh` asks the agent to check the doc. It asks once per set of changed files.
- **Pull request check:** `decision-check` fails if a pull request changes a watched file without adding or updating a decision file. Watched: `supabase/migrations/`, `supabase/config.toml`, `package.json`, `pnpm-workspace.yaml`, `next.config.ts`, `src/app/api/`, `src/app/auth/` and `src/lib/supabase*`. If no decision was involved, add the `no-decision` label.

The same check also shows a warning, without failing, when a pull request adds watched files but doesn't update `docs/architecture.md`.

The check can't catch decisions that never reach a pull request, so write them down.

This repository is public. Keep secrets, member data and unfixed security problems out of these docs.
