-- Feedback closes at midnight at the end of the 9th day after the event, San Diego time, instead of
-- exactly 216 hours after it ends. Safe to run more than once.
-- Keep in sync with src/lib/feedbackWindow.ts.

create or replace function private.feedback_closes_at(p_active_end timestamptz, p_event_date date)
returns timestamptz language sql stable set search_path = '' as $$
  -- The start of the 10th day after the day the event ended
  select (coalesce((p_active_end at time zone 'America/Los_Angeles')::date, p_event_date) + 10)::timestamp
    at time zone 'America/Los_Angeles'
$$;
revoke all on function private.feedback_closes_at(timestamptz, date) from public, anon, authenticated;

create or replace function private.send_feedback(
  p_event uuid, p_rating smallint, p_liked text, p_improve text, p_would_return boolean, p_suggestions text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.checkins c join public.events e on e.id = c.event_id
    where c.user_id = auth.uid() and c.event_id = p_event
      and now() >= coalesce(e.active_end, (e.event_date + 1)::timestamp at time zone 'America/Los_Angeles')
      and now() < private.feedback_closes_at(e.active_end, e.event_date)
  ) then
    raise insufficient_privilege using message = 'Feedback is closed for this event';
  end if;

  -- One sender at a time per event, so the rewrite below can't lose or double an answer
  perform pg_advisory_xact_lock(hashtextextended(p_event::text, 0));

  insert into public.feedback_sends (user_id, event_id) values (auth.uid(), p_event);

  -- Rewrite all of the event's answers together, in random order. Otherwise the new answer would
  -- carry the same hidden transaction id (xmin) and position as the record of who sent it.
  with old as (
    delete from public.feedback f where f.event_id = p_event
    returning f.rating, f.liked, f.improve, f.would_return, f.suggestions
  )
  insert into public.feedback (event_id, rating, liked, improve, would_return, suggestions)
  select p_event, a.* from (
    select * from old
    union all
    select p_rating, p_liked, p_improve, p_would_return, p_suggestions
  ) a
  order by random();
end $$;
