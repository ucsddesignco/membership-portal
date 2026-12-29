-- Only allowed email domains can check in. Local seed data adds test.dev.
-- Apply before deploying src/app/api/checkin, which calls is_allowed_email().

create table public.allowed_email_domains (
  domain text primary key
);
alter table public.allowed_email_domains enable row level security;
revoke all on public.allowed_email_domains from anon, authenticated;
insert into public.allowed_email_domains (domain) values ('ucsd.edu');

create function public.is_allowed_email(email text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.allowed_email_domains d
    where d.domain = lower(substring(email from '@([^@]*)$'))
  );
$$;

-- Reads the email from the signed token, not profiles.email, which users can edit.
create policy "checkins require an allowed email domain" on public.checkins
  as restrictive for insert
  with check (public.is_allowed_email(auth.jwt() ->> 'email'));
