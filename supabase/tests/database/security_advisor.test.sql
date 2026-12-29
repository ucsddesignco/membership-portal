-- Rules from the Supabase Security Advisor review. Run with: supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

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

select * from finish();
rollback;
