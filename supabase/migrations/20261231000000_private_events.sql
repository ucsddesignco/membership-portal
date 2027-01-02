-- Events can be private while they're being put together. Only admins can see a private event.
-- Existing events stay public. Apply before deploying the app that selects is_public.

alter table public.events add column if not exists is_public boolean not null default true;

drop policy if exists "events are publicly readable" on public.events;
drop policy if exists "public events are readable" on public.events;
create policy "public events are readable" on public.events
  for select using (is_public);

drop policy if exists "admins can read all events" on public.events;
create policy "admins can read all events" on public.events
  for select to authenticated using (exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));
