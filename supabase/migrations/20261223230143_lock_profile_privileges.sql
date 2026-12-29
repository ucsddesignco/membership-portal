-- Users may edit their own profile, but not is_admin or gbms_attended.
-- Admins are assigned from the dashboard or with the service role.

-- The check-in trigger writes gbms_attended, so it must not run with the user's rights.
alter function public.increment_gbms_attended() security definer set search_path = public;

revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, email, full_name), update (id, email, full_name)
  on public.profiles to authenticated;
