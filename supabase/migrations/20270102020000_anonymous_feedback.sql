-- Feedback answers are stored without the member who wrote them.
-- feedback_sends records who has sent feedback (once per event, 20 points). feedback holds the
-- answers. Neither has a timestamp or a shared key, so one can't be joined to the other.
-- This removes the sender from answers already sent, and can't be undone.
-- Feedback opens when the event ends. Admins see an event's answers once 3 people have responded.

create table public.feedback_sends (
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete restrict,
  points_awarded integer not null default 20 check (points_awarded = 20),
  primary key (user_id, event_id)
);
alter table public.feedback_sends enable row level security;
revoke all on public.feedback_sends from anon, authenticated;
grant select on public.feedback_sends to authenticated;
grant all on public.feedback_sends to service_role;
create policy "select own feedback sends" on public.feedback_sends for select
  using (auth.uid() = user_id);

insert into public.feedback_sends (user_id, event_id)
select user_id, event_id from public.feedback order by user_id, event_id;

-- A new table, not dropped columns: a dropped column stays on disk until the row is rewritten.
-- Rows are copied in random order with new ids.
create table public.feedback_answers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  liked text not null check (length(btrim(liked)) between 1 and 2000),
  improve text not null check (length(btrim(improve)) between 1 and 2000),
  would_return boolean not null,
  suggestions text check (suggestions is null or length(suggestions) <= 2000)
);
insert into public.feedback_answers (event_id, rating, liked, improve, would_return, suggestions)
select event_id, rating, liked, improve, would_return, suggestions
from public.feedback order by random();

drop view public.feedback_export, public.feedback_summary;
drop table public.feedback;
alter table public.feedback_answers rename to feedback;
alter table public.feedback rename constraint feedback_answers_pkey to feedback_pkey;
alter table public.feedback rename constraint feedback_answers_event_id_fkey to feedback_event_id_fkey;

alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
grant select on public.feedback to authenticated;
grant all on public.feedback to service_role;

create schema if not exists private;
grant usage on schema private to authenticated, service_role;

-- Fewer answers are too easy to match to a person. Runs as its owner so the policy below can
-- count the table it protects.
create function private.has_enough_feedback(p_event uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select count(*) >= 3 from public.feedback f where f.event_id = p_event
$$;
revoke all on function private.has_enough_feedback(uuid) from public, anon;
grant execute on function private.has_enough_feedback(uuid) to authenticated, service_role;

create policy "admins read feedback with 3 or more responses" on public.feedback for select
  using (private.has_enough_feedback(event_id)
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create view public.feedback_export with (security_invoker = true) as
select e.event_date as "Date", e.name as "Event", e.category as "Type",
       f.rating as "Rating (1-5)",
       case when f.would_return then 'Yes' else 'No' end as "Would come again",
       f.liked as "Liked", f.improve as "Could be better",
       coalesce(f.suggestions, '') as "Suggestions"
from public.feedback f join public.events e on e.id = f.event_id
where private.has_enough_feedback(f.event_id)
order by e.event_date desc, f.id;

create view public.feedback_summary with (security_invoker = true) as
select e.event_date as "Date", e.name as "Event", count(*) as "Responses",
       round(avg(f.rating), 2) as "Avg rating",
       round(100.0 * avg(f.would_return::int), 0) as "% would come again"
from public.feedback f join public.events e on e.id = f.event_id
group by e.id, e.event_date, e.name
having count(*) >= 3
order by e.event_date desc;

revoke all on public.feedback_export, public.feedback_summary from anon, authenticated;

-- The only way to send feedback. It runs as its owner, in a schema the API doesn't expose.
create function private.send_feedback(
  p_event uuid, p_rating smallint, p_liked text, p_improve text, p_would_return boolean, p_suggestions text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  -- The same window as src/lib/feedbackWindow.ts: from the end of the event, for 9 days
  if not exists (
    select 1 from public.checkins c join public.events e on e.id = c.event_id
    where c.user_id = auth.uid() and c.event_id = p_event
      and now() >= coalesce(e.active_end, (e.event_date + 1)::timestamp at time zone 'America/Los_Angeles')
      and now() < coalesce(e.active_end, (e.event_date + 1)::timestamp at time zone 'America/Los_Angeles')
        + interval '216 hours'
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

create function public.send_feedback(
  event_id uuid, rating smallint, liked text, improve text, would_return boolean, suggestions text default null
) returns void language sql security invoker set search_path = '' as $$
  select private.send_feedback(event_id, rating, liked, improve, would_return, suggestions)
$$;

revoke all on function private.send_feedback(uuid, smallint, text, text, boolean, text) from public, anon;
revoke all on function public.send_feedback(uuid, smallint, text, text, boolean, text) from public, anon;
grant execute on function private.send_feedback(uuid, smallint, text, text, boolean, text) to authenticated;
grant execute on function public.send_feedback(uuid, smallint, text, text, boolean, text) to authenticated;
