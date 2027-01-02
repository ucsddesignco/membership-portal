begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'w@test.dev');
insert into public.profiles (id, email) values ('11111111-1111-1111-1111-111111111111', 'w@test.dev');

-- Without active_start, event_date is kept as given
insert into public.events (id, slug, name, points, event_date, active_end) values
  ('22222222-0000-0000-0000-000000000001', 'w-open', 'Open', 100, current_date, (((now() at time zone 'America/Los_Angeles')::date - 9) + time '00:01') at time zone 'America/Los_Angeles'),
  ('22222222-0000-0000-0000-000000000002', 'w-closed', 'Closed', 100, current_date, (((now() at time zone 'America/Los_Angeles')::date - 10) + time '23:59') at time zone 'America/Los_Angeles'),
  ('22222222-0000-0000-0000-000000000003', 'w-date-open', 'Date open', 100, (now() at time zone 'America/Los_Angeles')::date - 9, null),
  ('22222222-0000-0000-0000-000000000004', 'w-date-closed', 'Date closed', 100, (now() at time zone 'America/Los_Angeles')::date - 10, null),
  ('22222222-0000-0000-0000-000000000005', 'w-undated', 'Undated', 100, null, null),
  ('22222222-0000-0000-0000-000000000006', 'w-live', 'Live', 100, current_date, now() + interval '1 hour');

insert into public.checkins (user_id, event_id, points_awarded)
select '11111111-1111-1111-1111-111111111111', id, 100 from public.events where slug like 'w-%';

-- The closing time on both sides of a daylight saving change
select is(private.feedback_closes_at('2027-01-07T19:00:00-08:00', null), '2027-01-17T08:00:00Z'::timestamptz,
  'a January 7 event closes as January 16 ends');
select is(private.feedback_closes_at('2027-03-13T19:00:00-08:00', null), '2027-03-23T07:00:00Z'::timestamptz,
  'midnight still, after the clocks go forward');
select is(private.feedback_closes_at('2027-10-30T19:00:00-07:00', null), '2027-11-09T08:00:00Z'::timestamptz,
  'midnight still, after the clocks go back');
select is(private.feedback_closes_at(null, '2027-03-13'), '2027-03-23T07:00:00Z'::timestamptz,
  'the same from the event date');

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

create function pg_temp.send(event uuid) returns text language sql as $$
  select format('select public.send_feedback(%L, 5::smallint, ''a'', ''b'', true)', event)
$$;

select lives_ok(pg_temp.send('22222222-0000-0000-0000-000000000001'), 'open through the 9th day');
select throws_ok(pg_temp.send('22222222-0000-0000-0000-000000000002'), '42501', null, 'closed on the 10th day');
select lives_ok(pg_temp.send('22222222-0000-0000-0000-000000000003'), 'without an end time, counts from the date');
select throws_ok(pg_temp.send('22222222-0000-0000-0000-000000000004'), '42501', null, 'closed by date');
select throws_ok(pg_temp.send('22222222-0000-0000-0000-000000000005'), '42501', null, 'an undated event takes none');
select throws_ok(pg_temp.send('22222222-0000-0000-0000-000000000006'), '42501', null, 'closed while the event is running');

select * from finish();
rollback;
