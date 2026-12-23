-- Database rules the app relies on. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(14);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000001', 'member@ucsd.edu'),
  ('10000000-0000-0000-0000-000000000002', 'outsider@example.com'),
  ('10000000-0000-0000-0000-000000000003', 'spoof@ucsd.edu.example.com');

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
select lives_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values (auth.uid(), '20000000-0000-0000-0000-000000000001', 100)$$,
  'UCSD account can check in');
select results_eq(
  $$select gbms_attended from public.profiles where id = auth.uid()$$,
  array[1], 'check-in still counts attendance');
select throws_ok(
  $$insert into public.allowed_email_domains (domain) values ('example.com')$$,
  '42501', null, 'cannot add an allowed domain');

-- Non-UCSD account
select pg_temp.sign_in('10000000-0000-0000-0000-000000000002', 'outsider@example.com');
insert into public.profiles (id, email) values (auth.uid(), 'outsider@example.com');

select throws_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values (auth.uid(), '20000000-0000-0000-0000-000000000001', 100)$$,
  '42501', null, 'non-UCSD account cannot check in');
select lives_ok(
  $$update public.profiles set email = 'fake@ucsd.edu' where id = auth.uid()$$,
  'profile email is editable');
select throws_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values (auth.uid(), '20000000-0000-0000-0000-000000000001', 100)$$,
  '42501', null, 'editing profile email does not unlock check-in');

-- Lookalike domain
select pg_temp.sign_in('10000000-0000-0000-0000-000000000003', 'spoof@ucsd.edu.example.com');
insert into public.profiles (id, email) values (auth.uid(), 'spoof@ucsd.edu.example.com');
select throws_ok(
  $$insert into public.checkins (user_id, event_id, points_awarded)
    values (auth.uid(), '20000000-0000-0000-0000-000000000001', 100)$$,
  '42501', null, 'lookalike domain cannot check in');

reset role;
select ok(
  (select not is_admin from public.profiles where id = '10000000-0000-0000-0000-000000000001'),
  'member is still not an admin');

select * from finish();
rollback;
