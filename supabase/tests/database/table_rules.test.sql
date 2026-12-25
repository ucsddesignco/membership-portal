-- Value rules on events and check-ins. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(11);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000009', 'tables@ucsd.edu');
insert into public.profiles (id, email) values
  ('10000000-0000-0000-0000-000000000009', 'tables@ucsd.edu');

-- 04:00 UTC is still the previous evening in San Diego
insert into public.events (id, slug, name, points, event_date, active_start) values
  ('20000000-0000-0000-0000-000000000009', 'table-rules', 'Table Rules', 0, '2030-01-01', '2026-01-05T04:00:00Z');

select results_eq(
  $$select event_date from public.events where slug = 'table-rules'$$,
  array['2026-01-04'::date], 'event_date follows active_start on insert');
update public.events set active_start = '2026-02-10T20:00:00Z' where slug = 'table-rules';
select results_eq(
  $$select event_date from public.events where slug = 'table-rules'$$,
  array['2026-02-10'::date], 'event_date follows a moved active_start');
update public.events set event_date = '2030-01-01' where slug = 'table-rules';
select results_eq(
  $$select event_date from public.events where slug = 'table-rules'$$,
  array['2026-02-10'::date], 'event_date cannot be edited away from active_start');
insert into public.events (slug, name, points, event_date) values
  ('no-start', 'No Start', 10, '2030-01-01');
select results_eq(
  $$select event_date from public.events where slug = 'no-start'$$,
  array['2030-01-01'::date], 'an event without a start keeps its date');

select throws_ok(
  $$insert into public.events (slug, name, points) values ('negative', 'Negative', -1)$$,
  '23514', null, 'event points cannot be negative');
select throws_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values ('10000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000009', -1)$$,
  '23514', null, 'awarded points cannot be negative');
select throws_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded, bonus_points)
    values ('10000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000009', 0, -1)$$,
  '23514', null, 'bonus points cannot be negative');

set local role service_role;
select lives_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values ('10000000-0000-0000-0000-000000000009', '20000000-0000-0000-0000-000000000009', 0)$$,
  'zero points are allowed');
select results_eq(
  $$select gbms_attended from public.profiles where id = '10000000-0000-0000-0000-000000000009'$$,
  array[1], 'check-in raises attendance');
select lives_ok(
  $$delete from public.checkins where user_id = '10000000-0000-0000-0000-000000000009'$$,
  'check-in can be deleted');
select results_eq(
  $$select gbms_attended from public.profiles where id = '10000000-0000-0000-0000-000000000009'$$,
  array[0], 'deleting a check-in lowers attendance');

select * from finish();
rollback;
