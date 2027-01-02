# Admin page reads members through server routes
Status: accepted
Context: Admins need to see members and attendance, and to manage events, without using the Supabase dashboard.
Decision:
- `GET /api/admin` returns every member's name, sign-in email, events and points. `DELETE /api/admin/events/[id]` deletes an event with no check-ins. Both use `SUPABASE_SECRET_KEY` and require `profiles.is_admin`.
- Emails come from Supabase Auth, not `profiles.email`.
- Admins add and edit events from the browser under the existing database policies.
Consequences: Anyone with `is_admin` can see all member emails, so review who has it. Admins are assigned in the Supabase dashboard. Merge only after the rollout in `2026-12-28-server-check-in.md` is finished.
