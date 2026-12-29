-- These SECURITY DEFINER functions are for triggers and the server only. Revoking EXECUTE does not
-- stop triggers or event triggers from firing.
revoke execute on function
  public.increment_gbms_attended(),
  public.decrement_gbms_attended(),
  public.rls_auto_enable(),
  public.is_allowed_email(text)
from public, anon, authenticated;

-- src/app/api/checkin calls this with the secret key
grant execute on function public.is_allowed_email(text) to service_role;
