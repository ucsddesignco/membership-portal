-- The bucket is public, so public URLs work without a SELECT policy. The broad one only let anyone
-- list the files. Admins keep read access because overwriting a file through the API needs it.
drop policy "public read access for thumbnails" on storage.objects;

create policy "admins can read thumbnails" on storage.objects
  for select to authenticated using (bucket_id = 'event-thumbnails' and exists (
    select 1 from public.profiles where profiles.id = auth.uid() and profiles.is_admin = true));
