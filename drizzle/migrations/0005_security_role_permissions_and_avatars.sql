-- Security remediation for Supabase advisor findings.
-- Apply this migration to the linked Supabase project.

-- Role permission metadata is administrative configuration; ordinary members do
-- not need to enumerate the complete permission matrix.
drop policy if exists "Read role permissions" on public.role_permissions;
create policy "Super Admin reads role permissions"
  on public.role_permissions for select to authenticated
  using (public.is_super_admin(auth.uid()));
revoke all on public.role_permissions from anon, public;
grant select on public.role_permissions to authenticated;
grant all on public.role_permissions to service_role;

-- Avatars are not intended to be anonymously downloadable. Mark the bucket
-- private (public-bucket downloads bypass object SELECT RLS) and allow reads
-- only to authenticated users who can view the owning profile.
update storage.buckets set public = false where id = 'avatars';

drop policy if exists "Avatars are readable" on storage.objects;
create policy "View permitted avatars"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] ~* '^[0-9a-f-]{36}$'
    and public.can_view(auth.uid(), ((storage.foldername(name))[1])::uuid, 'profile')
  );

-- Keep avatar writes constrained to the authenticated user's own UUID folder.
drop policy if exists "Upload own avatar" on storage.objects;
create policy "Upload own avatar"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "Update own avatar" on storage.objects;
create policy "Update own avatar"
  on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
