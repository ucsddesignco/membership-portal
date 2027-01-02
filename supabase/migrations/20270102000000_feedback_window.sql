-- Feedback can be sent for 9 days after an event ends, so the next weekly event can announce that
-- the last one closes in 2 days. Safe to run more than once.
-- An event ends at active_end, or at the end of event_date in San Diego if it has none.
-- An event with neither takes no feedback. Keep in sync with src/lib/feedbackWindow.ts.

drop policy if exists "insert own feedback for attended events" on public.feedback;
create policy "insert own feedback for attended events" on public.feedback for insert
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.checkins c where c.user_id = auth.uid() and c.event_id = feedback.event_id)
    and exists (
      select 1 from public.events e where e.id = feedback.event_id
        and now() < coalesce(e.active_end, (e.event_date + 1)::timestamp at time zone 'America/Los_Angeles')
          + interval '216 hours')
  );
