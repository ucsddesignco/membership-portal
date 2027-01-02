# Feedback closes 9 days after an event
Status: proposed
Context: members could send feedback, worth 20 points, for any event they had attended, however long ago. Answers about old events aren't reliable.
Decision: feedback can be sent until 9 days after the event ends, so the next weekly event can announce that the last one closes in 2 days. The insert policy in `supabase/migrations/20270102000000_feedback_window.sql` enforces it, and the events list drops the Feedback button once it closes, without showing a deadline.
Consequences: every event that ended more than 9 days before the migration is applied closes at once, including all of fall. Feedback already sent keeps its points. An event ends at `active_end`, or at the end of `event_date` in San Diego if it has none. Changing the length means a new migration and `FEEDBACK_DAYS` in `src/lib/feedbackWindow.ts`.
