# Membership Portal

Event check-in and points for members. Built with Next.js and Supabase.

Development runs against a **local** Supabase database in Docker, filled with fake data. You don't need access to production, and nothing you do locally changes it.

## Contents

- **Run it locally**
  - [Requirements](#requirements)
  - [First-time setup](#first-time-setup)
  - [Testing check-ins](#testing-check-ins)
  - [Browsing and editing local data](#browsing-and-editing-local-data)
  - [Stopping and troubleshooting](#stopping-and-troubleshooting)
- **Make a change**
  - [Changing the database](#changing-the-database)
  - [Checks before a pull request](#checks-before-a-pull-request)
- **Go live**
  - [Deploying](#deploying)
  - [Applying migrations to production](#applying-migrations-to-production)
  - [If something looks wrong](#if-something-looks-wrong)
- **Team**
  - [Exporting event feedback](#exporting-event-feedback)
  - [Shared team docs](#shared-team-docs)

## Requirements

- [Docker Desktop](https://docs.docker.com/get-started/get-docker/), running
- [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) (`brew install supabase/tap/supabase`)
- Node.js 22.12+ or 24
- [pnpm](https://pnpm.io/installation)

## First-time setup

Run these from the repo root.

### 1. Install dependencies

```bash
pnpm install
```

### 2. Start the local database

```bash
supabase start
```

The first run downloads the Docker images and takes a few minutes. It builds the tables from `supabase/migrations/` and loads test data from `supabase/seed.sql`.

### 3. Create `.env.local`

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

### 4. Run the app

```bash
pnpm dev
```

Open http://localhost:3000/login and sign in as `a@test.dev` (see below).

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

Only the admin page has a log out button, so use a separate private window for each account.

Things to check:

- **Check in:** open `/e/streak-test`, sign in and click **Check in**.
- **It persists:** reload. The result should still show.
- **Ended event:** as `c@test.dev`, check in at `/e/streak-past-1`. You should see "This event has ended."
- **Totals:** after signing in, open `/dashboard`.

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

This **resets your local database** and leaves test events and users in it. It refuses to run against a non-local Supabase URL. CI runs it on every pull request.

## Browsing and editing local data

Supabase Studio runs at http://127.0.0.1:54323. To make a test account an admin, run this in its SQL editor:

```sql
update public.profiles set is_admin = true where email = 'a@test.dev';
```

## Stopping and troubleshooting

```bash
supabase stop     # stop the containers; local data is kept
```

- **`Cannot connect to the Docker daemon`:** start Docker Desktop, then retry.
- **Port already in use:** another Supabase project is probably running. Run `supabase stop` in that project.
- **No "Local dev sign-in" form:** check `.env.local`, then restart `pnpm dev`.
- **"This event has ended" on `streak-test`:** run `supabase db reset && pnpm db:seed:streak`.
- **"Event not found" on `streak-test`:** run `pnpm db:seed:streak`.

## Changing the database

Never edit tables by hand in production, and don't edit a migration that others have already run.

```bash
supabase migration new describe_your_change   # creates an empty .sql file
# write your SQL in that file
supabase db reset                             # apply it locally and test
```

Commit the migration with the code that needs it. Add `enable row level security` and policies for any new table. Applying a migration to production is a separate step: follow [Applying migrations to production](#applying-migrations-to-production).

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

| Action | What happens |
| --- | --- |
| Open a pull request | No deploy preview, so test your changes locally |
| Merge into `main` | The live site doesn't change. The work waits for the next release |
| Update `production` (a release) | Netlify builds it and deploys the live site |

Don't push to `main` directly. Only a release updates `production`.

Previews are off because they used the production database, and Google sign-in on a preview sent people back to the live site. Turning them back on needs a separate test database and preview addresses allowed in Supabase's sign-in redirect URLs.

Neither merging nor releasing applies database migrations. If your pull request adds one, apply it yourself with [the steps below](#applying-migrations-to-production).

### Releasing

The dev lead releases by fast-forwarding `production` to `main`. **A release takes everything on `main`**, including other people's work that isn't live yet.

**1. See what will go out.**

```bash
git fetch origin
git log --oneline origin/production..origin/main
git diff --stat origin/production origin/main -- supabase/migrations
```

**2. Check the migrations.** If the last command lists any, read the order each pull request chose under [Applying migrations to production](#applying-migrations-to-production). From an up-to-date, linked `main` checkout, run `supabase db push --linked --dry-run`. It should list only **after release** migrations. If it lists a **before merging** one, that has to be applied before you release.

**3. Release.**

```bash
git push origin origin/main:production
```

If the push is rejected, don't force it. `production` has a commit that `main` doesn't, so find out why first.

**4. Finish.** Wait for the deploy to finish in Netlify. Apply any **after release** migrations right away, then check the changes on the live site.

## Applying migrations to production

You need access to the production Supabase project, Docker running, and an approved pull request with passing checks. Only one person should apply migrations at a time, so tell the team before you start.

### 1. Choose the order

Say in the pull request which one applies:

| Order | Use it when | Steps | Database and live code differ | Must keep working meanwhile |
| --- | --- | --- | --- | --- |
| **Before merging** (usual) | The new code needs the migration | Push from the pull request's branch, then merge | From the push until the next release, which can be days | The live code with the new database |
| **After release** | The migration would break the code that is live now | Merge, release, wait for the deploy, then push from `main` | From the deploy until the push | The new code with the old database |

- **Before merging** comes before the merge, not just before the release, because anyone's release takes everything on `main`.
- **After release:** merge only when the dev lead is ready to release and you are ready to push, so the gap lasts only as long as steps 2 to 7.
- If a pull request needs both orders, or can't meet the last column, split it in two.

### 2. Get the latest code

An old checkout can push an old version of a migration. Use your pull request's branch, or `main` for **after release**.

```bash
git fetch origin
git switch <branch>
git pull
git merge origin/main   # on a pull request branch: if this brings in anything, push it and let the checks pass again
```

### 3. Link to production

The project ref is in the Supabase dashboard URL. Each checkout or worktree needs its own link.

```bash
supabase login
supabase link --project-ref <project-ref>
```

### 4. Do a dry run

This changes nothing.

```bash
supabase db push --linked --dry-run
```

**Continue only if it lists exactly the migrations you mean to apply.** That is the ones in your pull request, plus, after a release, any other **after release** ones that went out with it. Agree those with their authors. Otherwise, see [If something looks wrong](#if-something-looks-wrong).

### 5. Back up the data

```bash
supabase db dump --linked --data-only -f ~/portal-backup.sql
```

This file holds member data and sign-in records. Keep it outside the repo, don't share it, and delete it once the release is checked.

### 6. Push

Read the list again before you confirm.

```bash
supabase db push --linked
```

### 7. Check it

Your migrations should now show under both local and remote:

```bash
supabase migration list --linked
```

If you pushed **before merging**, merge right away. Until the migration is on `main`, other people's pushes are refused. Check the change on the live site after the next release.

Always include `--linked`. Without it, version 3 of the Supabase CLI uses your local database instead. Never add `--include-seed`, which would load test data into production.

### If something looks wrong

Stop before pushing. If you aren't sure which case you have, ask the team.

- **The dry run lists someone else's migration.** Either it was never applied, or it was run by hand and not recorded. Check production for what it changes (the table, column, policy or function).
  - **Not there:** ask its author before applying it. A push applies everything on the list.
  - **All of it is there:** record it, then repeat the dry run. This only updates the history and doesn't run any SQL, so a wrong entry means the migration gets skipped.

    ```bash
    supabase migration repair --linked --status applied <version>   # the number at the start of the file name
    ```

- **The dry run lists an after release migration that isn't released yet.** Applying it would break the live site. Ask the dev lead to release first.
- **It says to rerun with `--include-all`.** Your migration is dated earlier than one already in production. Don't add the flag just to get past the error. If your migration isn't on `main` and hasn't been applied, rename the file with a newer timestamp, test it locally with `supabase db reset`, and start again.
- **Production has migrations you don't have locally.** Your branch is probably behind, so repeat step 2.
- **The push fails partway.** The migration that failed is normally undone, but the ones before it stay applied. Run `supabase migration list --linked` to see where it stopped, and don't merge or release until it's fixed.
- **A migration was applied but is wrong.** Don't edit it. Add a new migration that fixes it.

## Exporting event feedback

Feedback answers are stored without the member who wrote them. Use these steps to pull them into Google Sheets for board meetings:

1. In the Supabase dashboard, open the **SQL Editor** and run one of these:
   - `select * from feedback_export;` gives every response: date, event, type, rating, would come again, and the three written answers. The order within an event is random. Events with fewer than 3 responses are left out.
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
| `docs/screens.md` | Every screen and how you get between them |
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

It also warns when a pull request adds, removes or renames a screen file without updating `docs/screens.md`.

The check can't catch decisions that never reach a pull request, so write them down.

This repository is public. Keep secrets, member data and unfixed security problems out of these docs.
