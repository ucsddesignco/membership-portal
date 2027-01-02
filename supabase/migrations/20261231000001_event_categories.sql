-- Events are GBM, Social or Workshop, so every public event gets a badge. A private draft may have none yet.
-- Apply after 20261231000000_private_events.sql. Safe to run more than once.
-- A category other than the ones handled below makes the constraint fail: fix that row, then rerun.

-- Events added without naming a category are GBMs
alter table public.events alter column category set default 'GBM';

update public.events set category = null where btrim(category) = '';
-- Tidy capitalization and stray spaces
update public.events set category = 'Social'
  where lower(btrim(category)) = 'social' and category <> 'Social';
update public.events set category = 'GBM'
  where lower(btrim(category)) = 'gbm' and category <> 'GBM';
update public.events set category = 'Workshop'
  where lower(btrim(category)) = 'workshop' and category <> 'Workshop';
-- Public events that never had one. Admins can change any of these afterwards.
update public.events
  set category = case
    when name ilike 'slime social%' then 'Social'
    when name ilike 'futureproofing your career%' or name ilike 'intro to design%' then 'Workshop'
    else 'GBM'
  end
  where category is null and is_public;

alter table public.events drop constraint if exists events_category_known;
alter table public.events add constraint events_category_known check (
  case when category is null then not is_public else category in ('GBM', 'Social', 'Workshop') end
);
