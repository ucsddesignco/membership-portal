# Proposed database changes

Found while rebuilding the schema from production on 2026-12-23. **None of these are done.** Each change needs team approval.

## 4. Admin tooling

`src/app/attendance/admin/page.tsx` is empty. Events have no delete policy.

## Smaller table issues

- `checkins.points_awarded`, `bonus_points` and `events.points` accept negative numbers.
- `gbms_attended` duplicates a count of `checkins` and does not go down if a check-in is deleted.
- `events.event_date` can disagree with `active_start`.

## Not captured by the export

The event trigger that calls `rls_auto_enable()`, bucket size and file-type limits, auth settings, edge functions and secrets. Check that the Google provider and email sign-up settings in production only let in verified emails, since the UCSD check trusts the signed-in email.
