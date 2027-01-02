-- Deleting a member also deletes their feedback, as it already does their check-ins.
-- Safe to run more than once.

alter table public.feedback drop constraint if exists feedback_user_id_fkey;
alter table public.feedback add constraint feedback_user_id_fkey
  foreign key (user_id) references public.profiles(id) on delete cascade;
