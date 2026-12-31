-- Private events are for admins only. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

insert into auth.users (id, email) values
  ('30000000-0000-0000-0000-000000000001', 'member-p@ucsd.edu'),
  ('30000000-0000-0000-0000-000000000002', 'admin-p@ucsd.edu');
insert into public.profiles (id, email, is_admin) values
  ('30000000-0000-0000-0000-000000000001', 'member-p@ucsd.edu', false),
  ('30000000-0000-0000-0000-000000000002', 'admin-p@ucsd.edu', true);
insert into public.events (slug, name, points, is_public) values
  ('private-test', 'Private Test', 10, false),
  ('public-test', 'Public Test', 10, true);

create function pg_temp.sign_in(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
$$;
create function pg_temp.visible() returns bigint language sql as $$
  select count(*) from public.events where slug in ('private-test', 'public-test');
$$;

set local role anon;
select is(pg_temp.visible(), 1::bigint, 'signed out sees only the public event');

set local role authenticated;
select pg_temp.sign_in('30000000-0000-0000-0000-000000000001');
select is(pg_temp.visible(), 1::bigint, 'a member sees only the public event');
update public.events set is_public = true where slug = 'private-test';

select pg_temp.sign_in('30000000-0000-0000-0000-000000000002');
select is(pg_temp.visible(), 2::bigint, 'an admin sees both');
select is((select is_public from public.events where slug = 'private-test'), false, 'a member could not publish it');
update public.events set is_public = true where slug = 'private-test';

set local role anon;
select is(pg_temp.visible(), 2::bigint, 'once an admin publishes it, everyone sees it');

select * from finish();
rollback;
