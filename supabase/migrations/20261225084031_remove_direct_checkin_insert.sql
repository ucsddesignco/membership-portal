-- Check-ins are written only by the server route (src/app/api/checkin), which uses the secret key.
-- Apply after that route is deployed: older app code inserts directly and will stop working.

drop policy "users can insert own checkin" on public.checkins;
drop policy "checkins require an allowed email domain" on public.checkins;
revoke insert on public.checkins from anon, authenticated;
