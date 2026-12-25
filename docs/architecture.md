# Architecture

Describes what is on `main`. Update it in the PR that changes it.

## Stack
- Next.js (App Router) and React, TypeScript, Tailwind CSS
- Supabase for the database and auth
- Vitest for tests, pnpm for packages

## How it fits together
- There is no separate backend server. The app talks to Supabase directly (`src/lib/supabaseClient.ts`).
- Sign-in is Google through Supabase Auth, returning via `src/app/auth/callback`.
- Local development can also use an email and password form (`DevPasswordLogin.tsx`).

## Pages
| Route | Purpose |
| --- | --- |
| `/attendance/e/[slug]` | Event check-in |
| `/attendance/dashboard` | A member's points and events attended |
| `/attendance/login` | Sign-in |
| `/attendance/admin` | Placeholder, not built |

## Data
- Tables used: `profiles`, `events`, `checkins`
- Streak and bonus rules: `src/lib/streak.ts`
- Local test data: `supabase/seed.sql`
- The full database schema and access policies are not tracked on `main` yet.
