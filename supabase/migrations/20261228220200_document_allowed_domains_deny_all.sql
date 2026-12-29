comment on table public.allowed_email_domains is
  'RLS is on with no policies on purpose: API users get no access. Read through is_allowed_email() by the server. Do not add a permissive policy.';
