-- Feedback answers can't be traced to a member. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000041', 'one@ucsd.edu'),
  ('10000000-0000-0000-0000-000000000042', 'two@ucsd.edu');
insert into public.profiles (id, email) select id, email from auth.users where id::text like '10000000-0000-0000-0000-00000000004_';
insert into public.events (id, slug, name, points, active_end) values
  ('20000000-0000-0000-0000-000000000041', 'anon', 'Anon', 10, now()),
  ('20000000-0000-0000-0000-000000000042', 'anon-missed', 'Missed', 10, now());
insert into public.checkins (user_id, event_id, points_awarded)
select id, '20000000-0000-0000-0000-000000000041', 10 from public.profiles
where id::text like '10000000-0000-0000-0000-00000000004_';

select columns_are('public', 'feedback',
  array['id', 'event_id', 'rating', 'liked', 'improve', 'would_return', 'suggestions'],
  'answers hold no member and no time');
select columns_are('public', 'feedback_sends', array['user_id', 'event_id', 'points_awarded'],
  'the record of sending holds no answer and no time');

create function pg_temp.send(event text, liked text) returns text language sql as $$
  select format('select public.send_feedback(%L, 5::smallint, %L, ''b'', true)', event, liked)
$$;

set local role authenticated;
set local request.jwt.claims to '{"sub":"10000000-0000-0000-0000-000000000041","role":"authenticated"}';
select lives_ok(pg_temp.send('20000000-0000-0000-0000-000000000041', 'first'), 'an attendee can send');
select throws_ok(pg_temp.send('20000000-0000-0000-0000-000000000041', 'again'), '23505', null, 'only once');
select throws_ok(pg_temp.send('20000000-0000-0000-0000-000000000042', 'x'), '42501', null, 'only if they attended');
select throws_ok(
  $$insert into public.feedback (event_id, rating, liked, improve, would_return)
    values ('20000000-0000-0000-0000-000000000041', 5, 'a', 'b', true)$$,
  '42501', null, 'answers cannot be written directly');
select throws_ok(
  $$insert into public.feedback_sends (user_id, event_id)
    values ('10000000-0000-0000-0000-000000000041', '20000000-0000-0000-0000-000000000042')$$,
  '42501', null, 'points cannot be claimed directly');
select is_empty($$select 1 from public.feedback$$, 'a member cannot read answers');

set local request.jwt.claims to '{"sub":"10000000-0000-0000-0000-000000000042","role":"authenticated"}';
select lives_ok(pg_temp.send('20000000-0000-0000-0000-000000000041', 'second'), 'a second attendee can send');
reset role;

-- Each lives_ok above ran in its own subtransaction, so this fails without the rewrite
select results_eq(
  $$select count(*)::int, count(distinct xmin::text)::int from public.feedback
    where event_id = '20000000-0000-0000-0000-000000000041'$$,
  $$values (2, 1)$$, 'all of an event''s answers share one transaction id');

select lives_ok(
  $$delete from auth.users where id = '10000000-0000-0000-0000-000000000041'$$,
  'a member who sent feedback can be deleted');
select results_eq(
  $$select (select count(*)::int from public.feedback_sends where user_id::text like '10000000-0000-0000-0000-00000000004_'),
           (select count(*)::int from public.feedback where event_id = '20000000-0000-0000-0000-000000000041')$$,
  $$values (1, 2)$$, 'their record goes and the unnamed answers stay');

select * from finish();
rollback;
