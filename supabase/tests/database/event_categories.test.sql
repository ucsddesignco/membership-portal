-- Event categories. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(6);

insert into public.events (slug, name, points) values ('cat-default', 'Default', 1);
select is((select category from public.events where slug = 'cat-default'), 'GBM', 'no category named means GBM');
select lives_ok(
  $$insert into public.events (slug, name, points, category) values ('cat-social', 'S', 1, 'Social')$$,
  'Social is allowed');
select lives_ok(
  $$insert into public.events (slug, name, points, category) values ('cat-workshop', 'W', 1, 'Workshop')$$,
  'Workshop is allowed');
select throws_ok(
  $$insert into public.events (slug, name, points, category) values ('cat-gala', 'G', 1, 'Gala')$$,
  '23514', null, 'other categories are refused');
select lives_ok(
  $$insert into public.events (slug, name, points, category, is_public) values ('cat-draft', 'D', 1, null, false)$$,
  'a draft can have no category');
select throws_ok(
  $$update public.events set is_public = true where slug = 'cat-draft'$$,
  '23514', null, 'it needs one to go public');

select * from finish();
rollback;
