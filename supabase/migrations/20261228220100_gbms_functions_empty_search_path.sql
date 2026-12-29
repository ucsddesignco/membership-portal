-- Same bodies, schema-qualified. create or replace keeps the existing EXECUTE grants.
create or replace function public.increment_gbms_attended()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
  set gbms_attended = gbms_attended + 1
  where id = new.user_id;
  return new;
end;
$$;

create or replace function public.decrement_gbms_attended()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
  set gbms_attended = greatest(gbms_attended - 1, 0)
  where id = old.user_id;
  return old;
end;
$$;
