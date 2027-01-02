# Private events
Status: accepted
Context: Content, visuals and operations fill in an event at different times, and members shouldn't see it until it's ready.
Decision:
- `events.is_public` (`supabase/migrations/20261231000000_private_events.sql`). Existing events are public. The admin form starts new events as private.
- Row-level security shows private events only to admins. Check-in refuses them and streaks ignore them.
- A private event needs only a name and link name. Publishing needs a start and end time.
- Saving sends only the fields that were changed, so two people editing different fields don't overwrite each other.
Consequences: Apply the migration before deploying the app. Everyone who helps draft an event needs `is_admin`, which also shows them member emails and feedback. A separate editor role would be its own decision.
