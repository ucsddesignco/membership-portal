-- Database rules the app relies on. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(15);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000001', 'member@ucsd.edu');

insert into public.events (id, slug, name, points) values
  ('20000000-0000-0000-0000-000000000001', 'rules-test', 'Rules Test', 100);

create function pg_temp.sign_in(uid uuid, email text) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', uid, 'email', email, 'role', 'authenticated')::text, true);
$$;

set local role authenticated;

-- UCSD member
select pg_temp.sign_in('10000000-0000-0000-0000-000000000001', 'member@ucsd.edu');

select throws_ok(
  $$insert into public.profiles (id, email, is_admin)
    values (auth.uid(), 'member@ucsd.edu', true)$$,
  '42501', null, 'cannot create a profile as admin');
select throws_ok(
  $$insert into public.profiles (id, email, gbms_attended)
    values (auth.uid(), 'member@ucsd.edu', 99)$$,
  '42501', null, 'cannot create a profile with attendance');
select lives_ok(
  $$insert into public.profiles (id, email, full_name)
    values (auth.uid(), 'member@ucsd.edu', 'Member')$$,
  'can create own profile');
select lives_ok(
  $$insert into public.profiles (id, email, full_name)
    values (auth.uid(), 'member@ucsd.edu', 'Renamed')
    on conflict (id) do update
    set id = excluded.id, email = excluded.email, full_name = excluded.full_name$$,
  'the app''s profile upsert still works');
select throws_ok(
  $$update public.profiles set is_admin = true where id = auth.uid()$$,
  '42501', null, 'cannot make self admin');
select throws_ok(
  $$update public.profiles set gbms_attended = 99 where id = auth.uid()$$,
  '42501', null, 'cannot edit attendance');
select throws_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values (auth.uid(), '20000000-0000-0000-0000-000000000001', 100)$$,
  '42501', null, 'UCSD member cannot insert a check-in directly');
select throws_ok(
  $$insert into public.allowed_email_domains (domain) values ('example.com')$$,
  '42501', null, 'cannot add an allowed domain');

-- Signed out
set local role anon;
select throws_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 100)$$,
  '42501', null, 'signed-out user cannot insert a check-in');

-- The server route writes with the secret key
set local role service_role;
select lives_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values ('10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 100)$$,
  'server can record a check-in');
select results_eq(
  $$select gbms_attended from public.profiles where id = '10000000-0000-0000-0000-000000000001'$$,
  array[1], 'check-in still counts attendance');
select ok(public.is_allowed_email('member@ucsd.edu'), 'UCSD domain is allowed');
select ok(not public.is_allowed_email('outsider@example.com'), 'other domains are not allowed');
select ok(not public.is_allowed_email('spoof@ucsd.edu.example.com'), 'lookalike domain is not allowed');

reset role;
select ok(
  (select not is_admin from public.profiles where id = '10000000-0000-0000-0000-000000000001'),
  'member is still not an admin');

select * from finish();
rollback;
