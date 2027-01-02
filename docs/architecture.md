# Architecture

Describes what is on `main`. Update it in the PR that changes it.

## Stack
- Next.js (App Router) and React, TypeScript, Tailwind CSS
- Supabase for the database and auth
- Vitest for tests, pnpm for packages
- Playwright for browser tests in `e2e/`, run locally with `pnpm test:e2e`. They reset the local database. CI runs them on every pull request.
- CI (`.github/workflows/ci.yml`) runs types, tests and lint, then rebuilds a database from the migrations and runs `supabase/tests/database/`. On pull requests it also fails if an existing migration changed
- Netlify deploys the live site from the `production` branch, not `main`. See "Deploying" in `README.md`

## How it fits together
- There is no separate backend server. The browser talks to Supabase directly (`src/lib/supabaseClient.ts`) for everything except check-in and parts of the admin page.
- Check-ins are written only by the Next.js route `POST /api/checkin`. It takes the user from their verified token and uses `SUPABASE_SECRET_KEY`, which bypasses row-level security. The rules are in `src/lib/checkin.ts`.
- `GET /api/admin` and `DELETE /api/admin/events/[id]` use the same secret key (`src/lib/supabaseAdmin.ts`) and require `profiles.is_admin`, checked in `src/lib/adminRequest.ts`. Adding and editing events goes straight to Supabase under its admin policies.
- Sign-in is Google through Supabase Auth, using the PKCE flow: it returns to `src/app/auth/callback`, a page that finishes sign-in in the browser.
- Local development can also use an email and password form (`DevPasswordLogin.tsx`).
- The dashboard and events pages share `src/app/(portal)/PortalShell.tsx`, which does one auth check, keeps both mounted and lets you swipe between them. `portalPages.ts` sets their order and menu links.

## Pages
| Route | Purpose |
| --- | --- |
| `/` | Public home page |
| `/e/[slug]` | Event check-in |
| `/dashboard` | A member's points and events attended |
| `/events` | All dated events, newest first, marked attended, upcoming or missed |
| `/events/[slug]/feedback` | Feedback form for an attended event, once per member, until the 9th day after it ends is over |
| `/attendance/...` | Old links and printed QR codes. `next.config.ts` redirects them to the same path without `/attendance` |
| `/login` | Sign-in |
| `/privacy` | Privacy policy |
| `/admin` | Admins see charts, members, each event's attendance and feedback, and add, edit or delete events. The view is kept in the query (`?tab=`, `event=`, `edit=`) |

## Data
- Tables used: `profiles`, `events`, `checkins`, `feedback_sends`, `feedback`, `allowed_email_domains`
- Only emails in `allowed_email_domains` can check in: `ucsd.edu`, plus `test.dev` in local data
- Members can edit only `id`, `email` and `full_name` on their own profile
- `events.event_date` is set from `active_start` in San Diego time
- `SECURITY DEFINER` functions are not executable by API users; the server calls `is_allowed_email` with the secret key
- `event-thumbnails` is a public bucket: files load by URL, and only admins can list them
- Sending feedback is worth 20 points. Members can't edit it after sending.
- Feedback can be sent from when the event ends until midnight at the end of the 9th day after, San Diego time. The database enforces it; the app follows it with `src/lib/feedbackWindow.ts`
- Feedback answers (`feedback`) are stored without the member. Who has sent it (`feedback_sends`) is separate, and neither has a time. Members send through the `send_feedback` function, which checks attendance and the window
- Admins see an event's answers, averages and counts once 3 people have responded (the page, the admin API, admin database reads and the export views)
- Feedback exports for the board: see `README.md`
- Upcoming rule and points total: `src/lib/events.ts`
- Streak and bonus rules: `src/lib/streak.ts`
- Admin chart numbers, including retention rate and how dates map to quarters: `src/lib/adminStats.ts`
- The open admin page reloads its data on each change of view, when the window regains focus and every minute (every 10 seconds on an event that hasn't ended)
- `GET /api/admin` also returns check-ins and feedback answers. Answers are stored without who wrote them
- `supabase/migrations/20270102020000_anonymous_feedback.sql` splits `feedback` from `feedback_sends`
- `supabase/migrations/20261226000000_events_feedback.sql` adds `events.description`, `events.category`, the `feedback` table, its row-level security policies and the export views. It is safe to run more than once, and is not applied to production automatically.
- Local test data: `supabase/seed.sql`. `supabase/seeds/streak.sql` adds streak data (`pnpm db:seed:streak`).
- The base schema is `supabase/migrations/20261223224432_remote_schema.sql`, rebuilt from production. Mark it as applied in production; don't run it there.
