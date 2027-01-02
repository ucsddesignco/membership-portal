-- A member can be deleted, and their data goes with them. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

insert into auth.users (id, email) values
  ('10000000-0000-0000-0000-000000000008', 'leaving@ucsd.edu');
insert into public.profiles (id, email) values
  ('10000000-0000-0000-0000-000000000008', 'leaving@ucsd.edu');
insert into public.events (id, slug, name, points) values
  ('20000000-0000-0000-0000-000000000008', 'member-deletion', 'Member Deletion', 10);
insert into public.checkins (user_id, event_id, points_awarded) values
  ('10000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000008', 10);
insert into public.feedback (user_id, event_id, rating, liked, improve, would_return) values
  ('10000000-0000-0000-0000-000000000008', '20000000-0000-0000-0000-000000000008', 5, 'a', 'b', true);

select lives_ok(
  $$delete from auth.users where id = '10000000-0000-0000-0000-000000000008'$$,
  'a member who sent feedback can be deleted');
select is_empty(
  $$select 1 from public.profiles where id = '10000000-0000-0000-0000-000000000008'$$,
  'their profile is deleted');
select is_empty(
  $$select 1 from public.checkins where user_id = '10000000-0000-0000-0000-000000000008'$$,
  'their check-ins are deleted');
select is_empty(
  $$select 1 from public.feedback where user_id = '10000000-0000-0000-0000-000000000008'$$,
  'their feedback is deleted');

select * from finish();
rollback;
