# Proposed database changes

Found while rebuilding the schema from production on 2026-12-23. **None of these are done.** Each change needs team approval.

## 2. Points can be faked

The browser chooses `points_awarded`, `bonus_points` and `streak_count`, and nothing checks the event's time window. A user can insert any value.

Fix: a `check_in(event_id)` database function that computes all three server-side and enforces the time window, then remove direct insert on `checkins`. Port the rules and test cases from `src/lib/streak.ts` and `streak.test.ts`. Needs an app change in `CheckinButton.tsx`. A `security definer` function skips row-level security, so `check_in` must also call `is_allowed_email` on the token's email.

## 4. Admin tooling

`src/app/attendance/admin/page.tsx` is empty. Events have no delete policy.

## Smaller table issues

- `checkins.points_awarded`, `bonus_points` and `events.points` accept negative numbers.
- `gbms_attended` duplicates a count of `checkins` and does not go down if a check-in is deleted.
- `events.event_date` can disagree with `active_start`.

## Not captured by the export

The event trigger that calls `rls_auto_enable()`, bucket size and file-type limits, auth settings, edge functions and secrets. Check that the Google provider and email sign-up settings in production only let in verified emails, since the UCSD check trusts the signed-in email.
