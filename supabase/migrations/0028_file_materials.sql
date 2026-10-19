-- SSB Academy — T093 (part 2 of 2): file materials in Supabase Storage.
-- Run once in the Supabase SQL Editor, AFTER 0027. specs.md §8a.4h.
--
--  * A content item can carry ONE file (PDF, DOCX, PPTX, XLSX, PNG, JPG, MP3,
--    MP4; up to 50 MB) in the private `materials` bucket at
--    content/<content id>/<random id>.<ext>. The server builds that path.
--  * Upload (decision 2026-10-19): the server checks the uploader may manage
--    the item and hands out a one-time signed upload URL for that exact path;
--    the browser uploads straight to Storage (web hosts cap request bodies far
--    below 50 MB); the server then reads the first bytes back, checks the real
--    type and size, and only then attaches the file (attach_content_file).
--  * Reading: only the CURRENT file of an item the person may read (the same
--    can_read_content rule as the Library), through short-lived signed URLs.
--    Managers can also read their own items' files. Never public.
--  * Who manages: Super Admin for platform content, the mentor for their own
--    content, Academy Admins for their academy's documents (new owner type,
--    assigned to the whole academy). Replacing keeps the item and its
--    assignments; archiving hides the file; deleting is Super Admin only.

alter table public.contents
  add column file_path text,
  add column file_name text,
  add column file_type text,
  add column file_size bigint,
  add column owner_academy_id uuid references public.academies(id) on delete cascade;

alter table public.contents
  add constraint contents_file_all_or_none check ((file_path is null) = (file_name is null) and (file_path is null) = (file_type is null) and (file_path is null) = (file_size is null)),
  add constraint contents_file_path check (file_path is null or (file_path ~ '^content/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|docx|pptx|xlsx|png|jpg|mp3|mp4)$' and split_part(file_path, '/', 2) = id::text)),
  add constraint contents_file_type check (file_type is null or file_type in (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'image/png', 'image/jpeg', 'audio/mpeg', 'video/mp4')),
  add constraint contents_file_size check (file_size is null or file_size between 1 and 52428800),
  add constraint contents_file_name check (file_name is null or char_length(file_name) between 1 and 200),
  add constraint contents_academy_owner check ((owner_type = 'academy') = (owner_academy_id is not null));

-- A draft may be empty while its file is being uploaded; published content
-- needs text, a link or a file.
alter table public.contents drop constraint contents_has_substance;
alter table public.contents add constraint contents_has_substance check (
  status <> 'published' or coalesce(btrim(body), '') <> '' or external_url is not null or file_path is not null
);

create index contents_owner_academy_idx on public.contents (owner_academy_id) where owner_academy_id is not null;

-- Academy documents are always for that academy only.
create or replace function public.pin_mentor_content()
returns trigger
language plpgsql
as $$
begin
  if new.owner_type = 'mentor' then
    new.visibility := 'assigned';
    new.target_role := 'student';
    new.is_template := false;
  elsif new.owner_type = 'academy' then
    new.visibility := 'assigned';
    new.is_template := false;
  end if;
  return new;
end;
$$;

create function public.assign_academy_content()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.owner_type = 'academy' then
    insert into public.content_assignments (content_id, academy_id, created_by)
    values (new.id, new.owner_academy_id, new.created_by)
    on conflict do nothing;
  end if;
  return new;
end;
$$;

create trigger contents_assign_academy after insert on public.contents
  for each row execute function public.assign_academy_content();

create policy "contents_academy_own_read" on public.contents
  for select using (owner_type = 'academy' and owner_academy_id = public.current_admin_academy_id());
create policy "contents_academy_own_insert" on public.contents
  for insert with check (
    owner_type = 'academy' and owner_academy_id = public.current_admin_academy_id()
    and owner_id = auth.uid() and created_by = auth.uid()
  );
create policy "contents_academy_own_update" on public.contents
  for update
  using (owner_type = 'academy' and owner_academy_id = public.current_admin_academy_id())
  with check (owner_type = 'academy' and owner_academy_id = public.current_admin_academy_id());
create policy "content_assignments_academy_read" on public.content_assignments
  for select using (exists (select 1 from public.contents c where c.id = content_id and c.owner_type = 'academy' and c.owner_academy_id = public.current_admin_academy_id()));

-- File columns are written only through attach/remove below, never directly.
create function public.guard_content_file()
returns trigger
language plpgsql
as $$
begin
  if current_setting('app.content_file_change', true) is distinct from 'on'
     and (new.file_path, new.file_name, new.file_type, new.file_size) is distinct from (old.file_path, old.file_name, old.file_type, old.file_size) then
    raise exception 'files are attached through attach_content_file' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger contents_guard_file before update on public.contents
  for each row execute function public.guard_content_file();

create function public.can_manage_content(p_content uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.contents c
    where c.id = p_content and (
      (c.owner_type = 'platform' and public.is_super_admin())
      or (c.owner_type = 'mentor' and c.owner_id = auth.uid() and public.current_user_role() = 'mentor' and public.is_active_member(auth.uid()))
      or (c.owner_type = 'academy' and c.owner_academy_id = public.current_admin_academy_id())
    )
  )
$$;

create function public.material_content_id(p_name text)
returns uuid
language sql immutable
as $$ select case when p_name ~ '^content/[0-9a-f-]{36}/' then split_part(p_name, '/', 2)::uuid end $$;

-- Readers: only the current file of an item they may read. Managers: any
-- object of their own items (e.g. a just-uploaded file before it's attached).
create function public.can_read_material(p_name text)
returns boolean
language sql stable security definer set search_path = public
as $$
  select public.can_manage_content(public.material_content_id(p_name))
      or exists (select 1 from public.contents c where c.file_path = p_name and public.can_read_content(c.id))
$$;

create function public.attach_content_file(p_content uuid, p_path text, p_name text, p_type text, p_size bigint)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  previous text;
begin
  if not public.can_manage_content(p_content) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if public.material_content_id(p_path) is distinct from p_content then
    raise exception 'that file does not belong to this item' using errcode = '23514';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'materials' and o.name = p_path) then
    raise exception 'the upload did not finish; please try again' using errcode = '23514';
  end if;
  select file_path into previous from public.contents where id = p_content for update;
  perform set_config('app.content_file_change', 'on', true);
  update public.contents
  set file_path = p_path, file_name = btrim(p_name), file_type = p_type, file_size = p_size, updated_by = auth.uid()
  where id = p_content;
  perform set_config('app.content_file_change', 'off', true);
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), case when previous is null then 'content.file_attached' else 'content.file_replaced' end, 'content', p_content,
          jsonb_build_object('name', btrim(p_name), 'type', p_type, 'size', p_size));
  return previous;
end;
$$;

-- Deleting a file is Super Admin only (specs.md §8a.4h). Returns the path so
-- the server can remove the object.
create function public.remove_content_file(p_content uuid)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  previous text;
begin
  if not public.is_super_admin() then
    raise exception 'only a super admin deletes files' using errcode = '42501';
  end if;
  select file_path into previous from public.contents where id = p_content for update;
  if previous is null then
    raise exception 'this item has no file' using errcode = '23514';
  end if;
  perform set_config('app.content_file_change', 'on', true);
  update public.contents set file_path = null, file_name = null, file_type = null, file_size = null,
    status = case when status = 'published' and coalesce(btrim(body), '') = '' and external_url is null then 'archived' else status end,
    updated_by = auth.uid()
  where id = p_content;
  perform set_config('app.content_file_change', 'off', true);
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'content.file_removed', 'content', p_content, '{}'::jsonb);
  return previous;
end;
$$;

revoke execute on function public.can_manage_content(uuid) from public, anon;
revoke execute on function public.can_read_material(text) from public, anon;
revoke execute on function public.attach_content_file(uuid, text, text, text, bigint) from public, anon;
revoke execute on function public.remove_content_file(uuid) from public, anon;
revoke execute on function public.assign_academy_content() from public, anon, authenticated;
grant execute on function public.can_manage_content(uuid), public.can_read_material(text) to authenticated;
grant execute on function public.attach_content_file(uuid, text, text, text, bigint), public.remove_content_file(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: the private bucket and its rules
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('materials', 'materials', false, 52428800, array[
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png', 'image/jpeg', 'audio/mpeg', 'video/mp4'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "materials_read" on storage.objects for select to authenticated
  using (bucket_id = 'materials' and public.can_read_material(name));
create policy "materials_upload" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'materials'
    and name ~ '^content/[0-9a-f-]{36}/[0-9a-f-]{36}\.(pdf|docx|pptx|xlsx|png|jpg|mp3|mp4)$'
    and public.can_manage_content(public.material_content_id(name))
  );
-- Managers clean up files they replaced (never the current one); Super Admins delete any.
create policy "materials_delete" on storage.objects for delete to authenticated
  using (
    bucket_id = 'materials' and (
      public.is_super_admin()
      or (public.can_manage_content(public.material_content_id(name))
          and not exists (select 1 from public.contents c where c.file_path = name))
    )
  );
