# Deleting a member deletes their feedback
Status: proposed
Context: a member who had sent feedback couldn't be deleted, though members can ask for their data to be removed.
Decision: deleting a member deletes their feedback, as it already deletes their profile and check-ins. `supabase/migrations/20270102010000_delete_feedback_with_member.sql` adds `on delete cascade` to `feedback.user_id`.
Consequences: feedback counts and averages for past events change when a member is deleted. Feedback already exported to Google Sheets is not affected.
