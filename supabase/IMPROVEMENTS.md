# Proposed database changes

Found while rebuilding the schema from production on 2026-12-23. **None of these are applied.** The local migration matches prod as it is. Each change needs team approval.

## 1. Urgent: any signed-in user can make themselves an admin

The profile update policy limits which row you can change, not which columns. A user can set `is_admin = true` on their own profile, then create or edit events (including point values) and upload thumbnails. `gbms_attended` is editable the same way. Confirmed on the local copy; not attempted on prod.

Check whether anyone has done it (read-only):

```sql
select email, full_name, created_at from public.profiles where is_admin;
```

Fix, tested locally. Both statements are needed: without the second, every check-in fails.

```sql
begin;
alter function public.increment_gbms_attended() security definer set search_path = public;
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, email, full_name), update (id, email, full_name)
  on public.profiles to authenticated;
commit;
```

Admins are then assigned only from the dashboard or with the service role.

## 2. Points can be faked

The browser chooses `points_awarded`, `bonus_points` and `streak_count`, and nothing checks the event's time window. A user can insert any value.

Fix: a `check_in(event_id)` database function that computes all three server-side and enforces the time window, then remove direct insert on `checkins`. Port the rules and test cases from `src/lib/streak.ts` and `streak.test.ts`. Needs an app change in `CheckinButton.tsx`.

## 3. UCSD-only is not enforced by the database

The `hd=ucsd.edu` sign-in parameter is a hint, and the domain check is only in the dashboard page. Enforce it in `check_in`. Also check the Google provider settings in prod, which the export did not include.

## 4. Admin tooling

`src/app/attendance/admin/page.tsx` is empty. Build it after item 1. Events have no delete policy.

## 5. Keep the setup from being lost again

- Stop ignoring `supabase/migrations/` in `.gitignore` and commit it.
- Add a CI check that `supabase db reset` succeeds.
- Add local setup steps to `README.md`.

## Smaller table issues

- `checkins.points_awarded`, `bonus_points` and `events.points` accept negative numbers.
- `gbms_attended` duplicates a count of `checkins` and does not go down if a check-in is deleted.
- `events.event_date` can disagree with `active_start`.

## Not captured by the export

The event trigger that calls `rls_auto_enable()`, bucket size and file-type limits, auth settings, edge functions and secrets.
