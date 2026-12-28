-- Rebuilt from a read-only catalog export of production (2026-12-23).
-- Production already has these tables: mark this migration as applied there, don't run it.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;

create table public.profiles (
  id uuid not null,
  email text not null,
  full_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  gbms_attended integer not null default 0,
  constraint profiles_pkey primary key (id),
  constraint profiles_id_fkey foreign key (id) references auth.users(id) on delete cascade
);

create table public.events (
  id uuid not null default gen_random_uuid(),
  slug text not null,
  name text not null,
  points integer not null,
  thumbnail_url text,
  event_date date,
  active_start timestamptz,
  active_end timestamptz,
  created_at timestamptz not null default now(),
  counts_toward_streak boolean not null default false,
  constraint events_pkey primary key (id),
  constraint events_slug_key unique (slug),
  constraint events_min_duration_check check (
    active_start is null or active_end is null
    or active_end >= active_start + interval '30 minutes'
  )
);

create table public.checkins (
  id uuid not null default gen_random_uuid(),
  user_id uuid not null,
  event_id uuid not null,
  points_awarded integer not null,
  checked_in_at timestamptz not null default now(),
  bonus_points integer not null default 0,
  streak_count integer not null default 0,
  constraint checkins_pkey primary key (id),
  constraint checkins_user_id_event_id_key unique (user_id, event_id),
  constraint checkins_event_id_fkey foreign key (event_id) references public.events(id) on delete restrict,
  constraint checkins_user_id_fkey foreign key (user_id) references public.profiles(id) on delete cascade
);

grant all on table public.profiles, public.events, public.checkins
  to anon, authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.checkins enable row level security;

create policy "users can insert own profile" on public.profiles
  for insert with check (auth.uid() = id);
create policy "users can update own profile" on public.profiles
  for update using (auth.uid() = id);
create policy "users can view own profile" on public.profiles
  for select using (auth.uid() = id);

create policy "events are publicly readable" on public.events
  for select using (true);
create policy "admins can insert events" on public.events
  for insert with check (exists (
    select 1 from public.profiles where profiles.id = auth.uid() and profiles.is_admin = true));
create policy "admins can update events" on public.events
  for update using (exists (
    select 1 from public.profiles where profiles.id = auth.uid() and profiles.is_admin = true));

create policy "users can insert own checkin" on public.checkins
  for insert with check (auth.uid() = user_id);
create policy "users can view own checkins" on public.checkins
  for select using (auth.uid() = user_id);

create or replace function public.increment_gbms_attended()
returns trigger language plpgsql as $function$
begin
  update profiles
  set gbms_attended = gbms_attended + 1
  where id = new.user_id;
  return new;
end;
$function$;

create trigger on_checkin_increment_gbms after insert on public.checkins
  for each row execute function public.increment_gbms_attended();

-- Present in prod. Its event trigger was not part of the export, so it is not recreated here.
create or replace function public.rls_auto_enable()
returns event_trigger language plpgsql security definer set search_path to 'pg_catalog' as $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$;

insert into storage.buckets (id, name, public)
values ('event-thumbnails', 'event-thumbnails', true)
on conflict (id) do nothing;

create policy "public read access for thumbnails" on storage.objects
  for select using (bucket_id = 'event-thumbnails');
create policy "admins can upload thumbnails" on storage.objects
  for insert with check (bucket_id = 'event-thumbnails' and exists (
    select 1 from public.profiles where profiles.id = auth.uid() and profiles.is_admin = true));
create policy "admins can update thumbnails" on storage.objects
  for update using (bucket_id = 'event-thumbnails' and exists (
    select 1 from public.profiles where profiles.id = auth.uid() and profiles.is_admin = true));
