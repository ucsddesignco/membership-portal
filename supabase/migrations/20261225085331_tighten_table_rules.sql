-- No negative points, attendance that follows deletes, and event_date that follows active_start.
-- Existing rows are not rewritten. Adding a constraint fails if a row already breaks it.

alter table public.events
  add constraint events_points_not_negative check (points >= 0);
alter table public.checkins
  add constraint checkins_points_awarded_not_negative check (points_awarded >= 0),
  add constraint checkins_bonus_points_not_negative check (bonus_points >= 0);

create function public.decrement_gbms_attended()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update profiles
  set gbms_attended = greatest(gbms_attended - 1, 0)
  where id = old.user_id;
  return old;
end;
$$;

create trigger on_checkin_decrement_gbms after delete on public.checkins
  for each row execute function public.decrement_gbms_attended();

-- event_date is the day the event starts in San Diego
create function public.set_event_date()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.active_start is not null then
    new.event_date := (new.active_start at time zone 'America/Los_Angeles')::date;
  end if;
  return new;
end;
$$;

create trigger events_set_event_date before insert or update on public.events
  for each row execute function public.set_event_date();
