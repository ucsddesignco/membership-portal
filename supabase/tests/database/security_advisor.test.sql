-- Rules from the Supabase Security Advisor review. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(20);

-- SECURITY DEFINER functions are not callable through /rest/v1/rpc
select ok(
  not has_function_privilege(r, f, 'execute'), r || ' cannot execute ' || f)
from unnest(array[
    'public.increment_gbms_attended()', 'public.decrement_gbms_attended()',
    'public.rls_auto_enable()', 'public.is_allowed_email(text)']) as f,
  unnest(array['anon', 'authenticated']) as r;

select ok(
  has_function_privilege('service_role', 'public.is_allowed_email(text)', 'execute'),
  'the check-in route can still execute is_allowed_email');

-- Catches the next function that is added without revoking EXECUTE
select is_empty(
  $$select p.oid::regprocedure::text from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.prosecdef
      and (has_function_privilege('anon', p.oid, 'execute')
        or has_function_privilege('authenticated', p.oid, 'execute'))$$,
  'no SECURITY DEFINER function in public is callable by API users');

-- The gbms functions resolve nothing through search_path, and their triggers still work
select ok(
  (select proconfig from pg_proc where oid = f::regprocedure) = array['search_path=""'],
  f || ' has an empty search_path')
from unnest(array['public.increment_gbms_attended()', 'public.decrement_gbms_attended()']) as f;

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000031', 'trigger@ucsd.edu');
insert into public.profiles (id, email) values
  ('10000000-0000-0000-0000-000000000031', 'trigger@ucsd.edu');
insert into public.events (id, slug, name, points) values
  ('20000000-0000-0000-0000-000000000031', 'trigger-test', 'Trigger Test', 10);

set local role service_role;
insert into public.checkins (user_id, event_id, points_awarded)
  values ('10000000-0000-0000-0000-000000000031', '20000000-0000-0000-0000-000000000031', 10);
select results_eq(
  $$select gbms_attended from public.profiles where id = '10000000-0000-0000-0000-000000000031'$$,
  array[1], 'insert trigger still fires');
delete from public.checkins where user_id = '10000000-0000-0000-0000-000000000031';
select results_eq(
  $$select gbms_attended from public.profiles where id = '10000000-0000-0000-0000-000000000031'$$,
  array[0], 'delete trigger still fires');
reset role;

-- The event trigger itself is not in the migrations, so attach one to prove the revoke is harmless
create event trigger test_rls_auto_enable on ddl_command_end
  execute function public.rls_auto_enable();
create table public.rls_probe (id int);
select ok(
  (select relrowsecurity from pg_class where oid = 'public.rls_probe'::regclass),
  'rls_auto_enable still fires');

-- Deny-all on purpose: only is_allowed_email and the server read this table
select is_empty(
  $$select policyname from pg_policies where schemaname = 'public' and tablename = 'allowed_email_domains'$$,
  'allowed_email_domains has no policies');
select matches(
  obj_description('public.allowed_email_domains'::regclass), 'no policies on purpose',
  'the deny-all is documented on the table');

-- Thumbnails are served by public URL, so only admins need to read the object rows
insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000032', 'thumbs-admin@ucsd.edu');
insert into public.profiles (id, email, is_admin) values
  ('10000000-0000-0000-0000-000000000032', 'thumbs-admin@ucsd.edu', true);
insert into storage.objects (bucket_id, name) values ('event-thumbnails', 'advisor-test.png');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is_empty(
  $$select name from storage.objects where bucket_id = 'event-thumbnails'$$,
  'signed-out users cannot list thumbnails');
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000031","role":"authenticated"}', true);
select is_empty(
  $$select name from storage.objects where bucket_id = 'event-thumbnails'$$,
  'members cannot list thumbnails');
select set_config('request.jwt.claims',
  '{"sub":"10000000-0000-0000-0000-000000000032","role":"authenticated"}', true);
select isnt_empty(
  $$select name from storage.objects where bucket_id = 'event-thumbnails' and name = 'advisor-test.png'$$,
  'admins can still read thumbnails, which overwriting needs');
reset role;

select * from finish();
rollback;
