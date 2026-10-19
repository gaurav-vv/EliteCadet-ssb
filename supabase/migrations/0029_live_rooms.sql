-- SSB Academy — T094: live meeting rooms (LiveKit). specs.md §8a.4h.
-- Run once in the Supabase SQL Editor, AFTER 0028.
--
--  * An online session uses a built-in room by default; a pasted https link
--    stays possible as a fallback (and for sessions made before rooms).
--  * room_access() decides, in the database, whether the caller may join a
--    session's room: its mentor (still teaching the batch) as host, or a
--    student on the session (whole batch or picked). Never a cancelled
--    session, and only from 15 minutes before the start to 30 minutes after
--    the end. The app signs a short-lived LiveKit token only after this.
--  * Attendance: LiveKit's signed webhook tells the app who joined and left;
--    record_room_presence() (service role only) keeps first-join/last-left
--    times and marks a student present once they're in the room at or after
--    the start. A mentor's own attendance mark is never overwritten.

alter table public.sessions add column use_room boolean not null default true;
alter table public.sessions drop constraint sessions_mode_details;
-- coalesce: a missing link compares as NULL, which a CHECK would let through
-- (the 0010 version had that hole).
alter table public.sessions add constraint sessions_mode_details check (
  (mode = 'online' and (use_room or coalesce(meeting_url ~ '^https://', false)))
  or (mode = 'offline' and coalesce(btrim(location), '') <> '')
);
-- Sessions made before rooms keep their pasted link.
update public.sessions set use_room = false where mode = 'online' and meeting_url is not null;

create function public.room_name(p_session uuid)
returns text
language sql immutable
as $$ select 'session-' || p_session::text $$;

-- {"room", "role": "host"|"participant", "identity", "name", "closes_at"}
create function public.room_access(p_session uuid)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  s public.sessions%rowtype;
  me public.profiles%rowtype;
  role text;
begin
  select * into s from public.sessions where id = p_session;
  select * into me from public.profiles where id = auth.uid();
  if not found or s.id is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if s.mentor_id = me.id and me.role = 'mentor' and public.is_batch_mentor(s.batch_id) then
    role := 'host';
  elsif me.role = 'student' and public.is_session_student(s.id, me.id) and public.is_active_member(me.id)
        and public.consent_status_of(me.id) = 'ok' then
    role := 'participant';
  else
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if s.mode <> 'online' or not s.use_room then
    raise exception 'no_room' using errcode = '23514';
  end if;
  if s.status = 'cancelled' then
    raise exception 'cancelled' using errcode = '23514';
  end if;
  if now() < s.starts_at - interval '15 minutes' then
    raise exception 'not_open_yet' using errcode = '23514';
  end if;
  if now() > s.ends_at + interval '30 minutes' then
    raise exception 'closed' using errcode = '23514';
  end if;
  return jsonb_build_object(
    'room', public.room_name(s.id), 'role', role, 'identity', me.id,
    'name', coalesce(nullif(btrim(me.full_name), ''), case role when 'host' then 'Mentor' else 'Student' end),
    'title', s.title, 'opens_at', s.starts_at - interval '15 minutes', 'closes_at', s.ends_at + interval '30 minutes');
end;
$$;

create table public.session_room_presence (
  session_id uuid not null references public.sessions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  first_joined_at timestamptz not null default now(),
  last_left_at timestamptz,
  primary key (session_id, user_id)
);

alter table public.session_room_presence enable row level security;
create policy "room_presence_read" on public.session_room_presence for select using (
  user_id = auth.uid()
  or exists (select 1 from public.sessions s where s.id = session_id and s.mentor_id = auth.uid())
  or exists (select 1 from public.sessions s where s.id = session_id and s.academy_id = public.current_admin_academy_id())
  or public.is_super_admin()
);
revoke insert, update, delete on public.session_room_presence from authenticated, anon;
grant select on public.session_room_presence to authenticated;

-- Called by the app's LiveKit webhook (service role), never by users.
create function public.record_room_presence(p_room text, p_user uuid, p_event text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  sid uuid;
  s public.sessions%rowtype;
begin
  if p_room !~ '^session-[0-9a-f-]{36}$' or p_event not in ('joined', 'left') then
    return;
  end if;
  sid := substr(p_room, 9)::uuid;
  select * into s from public.sessions where id = sid;
  if not found or not exists (select 1 from public.profiles where id = p_user) then
    return;
  end if;
  insert into public.session_room_presence (session_id, user_id) values (sid, p_user)
  on conflict (session_id, user_id) do update
    set last_left_at = case when p_event = 'left' then now() else public.session_room_presence.last_left_at end;
  -- In the room at or after the start counts as present (a mentor's mark stands).
  if now() >= s.starts_at and s.status <> 'cancelled' and public.is_session_student(sid, p_user) then
    insert into public.session_attendance (session_id, student_id, status, marked_by)
    values (sid, p_user, 'present', s.mentor_id)
    on conflict (session_id, student_id) do nothing;
  end if;
end;
$$;

revoke execute on function public.room_access(uuid) from public, anon;
grant execute on function public.room_access(uuid) to authenticated;
revoke execute on function public.record_room_presence(text, uuid, text) from public, anon, authenticated;
grant execute on function public.record_room_presence(text, uuid, text) to service_role;

-- Fix (found while testing T094): creating a session through the API returns
-- the new row (insert … returning), and the only read policy went through
-- can_see_session(id), a function that can't see a row inserted by the same
-- statement — so scheduling a session failed. A mentor reading their own
-- sessions needs no lookup.
create policy "sessions_own_mentor_read" on public.sessions for select using (mentor_id = auth.uid());
