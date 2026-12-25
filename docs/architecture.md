# Architecture

Describes what is on `main`. Update it in the PR that changes it.

## Stack
- Next.js (App Router) and React, TypeScript, Tailwind CSS
- Supabase for the database and auth
- Vitest for tests, pnpm for packages
- Playwright is installed for browser checks; no browser tests are tracked yet

## How it fits together
- There is no separate backend server. The app talks to Supabase directly (`src/lib/supabaseClient.ts`).
- Sign-in is Google through Supabase Auth, returning via `src/app/auth/callback`.
- Local development can also use an email and password form (`DevPasswordLogin.tsx`).
- The dashboard and events pages share `src/app/(portal)/PortalShell.tsx`, which does one auth check, keeps both mounted and lets you swipe between them. `portalPages.ts` sets their order and menu links.

## Pages
| Route | Purpose |
| --- | --- |
| `/attendance/e/[slug]` | Event check-in |
| `/attendance/dashboard` | A member's points and events attended |
| `/events` | Past and today's events, marked attended, upcoming or missed |
| `/events/[slug]/feedback` | Feedback form for an attended event, once per member |
| `/attendance/login` | Sign-in |
| `/attendance/admin` | Placeholder, not built |

## Data
- Tables used: `profiles`, `events`, `checkins`, `feedback`
- Sending feedback is worth 20 points. Members can't edit it after sending.
- Feedback exports for the board: see `README.md`
- Streak and bonus rules: `src/lib/streak.ts`
- Local test data: `supabase/seed.sql`, which also creates the `feedback` table, its row-level security policies and the export views. `supabase/seeds/streak.sql` adds streak data (`pnpm db:seed:streak`).
- The full database schema and access policies are not tracked on `main` yet.
