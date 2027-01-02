begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into auth.users (id, email) values ('11111111-1111-1111-1111-111111111111', 'w@test.dev');
insert into public.profiles (id, email) values ('11111111-1111-1111-1111-111111111111', 'w@test.dev');

-- Without active_start, event_date is kept as given
insert into public.events (id, slug, name, points, event_date, active_end) values
  ('22222222-0000-0000-0000-000000000001', 'w-open', 'Open', 100, current_date, now() - interval '215 hours'),
  ('22222222-0000-0000-0000-000000000002', 'w-closed', 'Closed', 100, current_date, now() - interval '217 hours'),
  ('22222222-0000-0000-0000-000000000003', 'w-date-open', 'Date open', 100, current_date - 8, null),
  ('22222222-0000-0000-0000-000000000004', 'w-date-closed', 'Date closed', 100, current_date - 11, null),
  ('22222222-0000-0000-0000-000000000005', 'w-undated', 'Undated', 100, null, null),
  ('22222222-0000-0000-0000-000000000006', 'w-live', 'Live', 100, current_date, now() + interval '1 hour');

insert into public.checkins (user_id, event_id, points_awarded)
select '11111111-1111-1111-1111-111111111111', id, 100 from public.events where slug like 'w-%';

set local role authenticated;
set local request.jwt.claims to '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

create function pg_temp.send(event uuid) returns text language sql as $$
  select format('insert into public.feedback (user_id, event_id, rating, liked, improve, would_return)
    values (%L, %L, 5, ''a'', ''b'', true)', '11111111-1111-1111-1111-111111111111', event)
$$;

select lives_ok(pg_temp.send('22222222-0000-0000-0000-000000000001'), 'open just before 9 days');
select throws_ok(pg_temp.send('22222222-0000-0000-0000-000000000002'), '42501', null, 'closed just after 9 days');
select lives_ok(pg_temp.send('22222222-0000-0000-0000-000000000003'), 'without an end time, counts from the date');
select throws_ok(pg_temp.send('22222222-0000-0000-0000-000000000004'), '42501', null, 'closed by date');
select throws_ok(pg_temp.send('22222222-0000-0000-0000-000000000005'), '42501', null, 'an undated event takes none');
select lives_ok(pg_temp.send('22222222-0000-0000-0000-000000000006'), 'open while the event is running');

select * from finish();
rollback;
