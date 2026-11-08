-- SSB Academy — T109: security audit fixes (T060/T065).
-- Run once in the Supabase SQL Editor, AFTER 0025.
--
--  1. Membership follows the account: when a user's role or academy changes,
--     their batch memberships are removed, and the membership helpers also
--     require an active account in the batch's own academy.
--  2. A mentor removed from a batch loses its briefings, even for sessions
--     they created.
--  3. Suspension: the app also blocks sign-in through Supabase Auth (ban);
--     here, a suspended account or academy no longer passes the helpers RLS
--     relies on.
--  4. Inviting an EXISTING account can no longer apply metadata that the
--     account's owner chose (only brand-new invitees take invite metadata).
--  5. Daily caps on AI cost: 10 AI interviews and 20 psychology evaluations
--     per student per day (the AI Mentor already has 30 questions).
--  6. Free-text length limits in the database, matching the app's validators,
--     so direct API writes can't bypass them (new rows only: NOT VALID).
--  7. Adding a student by email no longer tells another academy's admin
--     whether that account is someone else's student or not a student.
--  8. Internal lookup helpers are no longer callable anonymously.

-- 1 + 3. ------------------------------------------------------------------------

-- An active account in an active academy (super admins need no academy).
create function public.is_active_member(p_user uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    left join public.academies a on a.id = p.academy_id
    where p.id = p_user and p.status = 'active' and (p.academy_id is null or a.status = 'active')
  )
$$;

create or replace function public.current_admin_academy_id()
returns uuid
language sql
stable
security definer set search_path = public
as $$
  select p.academy_id from public.profiles p
  join public.academies a on a.id = p.academy_id and a.status = 'active'
  where p.id = auth.uid() and p.role = 'academy_admin' and p.status = 'active'
$$;

create or replace function public.is_batch_mentor(p_batch uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.batch_mentors bm
    join public.batches b on b.id = bm.batch_id
    join public.profiles p on p.id = bm.mentor_id
    where bm.batch_id = p_batch and bm.mentor_id = auth.uid()
      and p.role = 'mentor' and p.academy_id = b.academy_id
  ) and public.is_active_member(auth.uid())
$$;

create or replace function public.is_my_mentee(p_student uuid)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select exists (
    select 1 from public.batch_students bs
    join public.batch_mentors bm on bm.batch_id = bs.batch_id
    join public.batches b on b.id = bs.batch_id
    join public.profiles me on me.id = bm.mentor_id
    join public.profiles st on st.id = bs.student_id
    where bs.student_id = p_student and bm.mentor_id = auth.uid()
      and me.role = 'mentor' and me.academy_id = b.academy_id
      and st.academy_id = b.academy_id
  ) and public.is_active_member(auth.uid())
$$;

create or replace function public.is_batch_peer(p_person uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.batch_mentors mine
    join public.batches b on b.id = mine.batch_id
    join public.profiles me on me.id = mine.mentor_id
    where mine.mentor_id = auth.uid() and me.role = 'mentor' and me.academy_id = b.academy_id
      and (
        exists (select 1 from public.batch_students s where s.batch_id = mine.batch_id and s.student_id = p_person)
        or exists (select 1 from public.batch_mentors m where m.batch_id = mine.batch_id and m.mentor_id = p_person)
      )
  ) and public.is_active_member(auth.uid())
$$;

create function public.drop_memberships_on_move()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.role is distinct from old.role or new.academy_id is distinct from old.academy_id then
    delete from public.batch_students where student_id = new.id;
    delete from public.batch_mentors where mentor_id = new.id;
  end if;
  return new;
end;
$$;

create trigger profiles_drop_memberships after update of role, academy_id on public.profiles
  for each row execute function public.drop_memberships_on_move();

-- Clean up memberships left by earlier moves.
delete from public.batch_students bs using public.batches b, public.profiles p
where b.id = bs.batch_id and p.id = bs.student_id and (p.role <> 'student' or p.academy_id is distinct from b.academy_id);
delete from public.batch_mentors bm using public.batches b, public.profiles p
where b.id = bm.batch_id and p.id = bm.mentor_id and (p.role <> 'mentor' or p.academy_id is distinct from b.academy_id);

-- 2. ------------------------------------------------------------------------------

drop policy "briefings_mentor_read" on public.session_briefings;
create policy "briefings_mentor_read" on public.session_briefings for select using (
  exists (select 1 from public.sessions s where s.id = session_id and s.mentor_id = auth.uid() and public.is_batch_mentor(s.batch_id))
  or public.is_super_admin()
);

create or replace function public.request_briefing(p_session uuid, p_student uuid)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  s public.sessions%rowtype;
  b public.session_briefings%rowtype;
  bid uuid;
  f jsonb;
begin
  select * into s from public.sessions where id = p_session;
  -- Still the session's mentor AND still teaching that batch (0026).
  if not found or s.mentor_id is distinct from auth.uid() or not public.is_batch_mentor(s.batch_id) then
    raise exception 'not your session' using errcode = '42501';
  end if;
  if s.status = 'cancelled' then
    raise exception 'this session was cancelled' using errcode = '23514';
  end if;
  if not public.is_session_student(p_session, p_student) then
    raise exception 'that student is not on this session' using errcode = '42501';
  end if;
  select * into b from public.session_briefings where session_id = p_session and student_id = p_student for update;
  if found and b.status <> 'unavailable' and b.created_at > now() - interval '6 hours' then
    return b.id;
  end if;
  delete from public.session_briefings where session_id = p_session and student_id = p_student;
  f := public.briefing_facts(p_student);
  insert into public.session_briefings (session_id, student_id, mentor_id, facts)
  values (p_session, p_student, auth.uid(), f)
  returning id into bid;
  insert into public.ai_jobs (kind, subject_type, subject_id, student_id, rubric_id, rubric_version, input, max_attempts)
  values ('session_briefing', 'session_briefing', bid, p_student, 'briefing', 1,
          jsonb_build_object('items', '[]'::jsonb, 'facts', f, 'session', jsonb_build_object('title', s.title, 'starts_on', (s.starts_at at time zone 'Asia/Kolkata')::date)), 3);
  return bid;
end;
$$;

create or replace function public.session_briefing_roster(p_session uuid)
returns table (student_id uuid, full_name text, briefing_id uuid, status public.briefing_status, created_at timestamptz)
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.sessions s where s.id = p_session and s.mentor_id = auth.uid() and public.is_batch_mentor(s.batch_id)) then
    raise exception 'not your session' using errcode = '42501';
  end if;
  return query
  select p.id, p.full_name, b.id, b.status, b.created_at
  from public.profiles p
  left join public.session_briefings b on b.session_id = p_session and b.student_id = p.id
  where p.role = 'student' and public.is_session_student(p_session, p.id)
  order by p.full_name;
end;
$$;

-- 4. ------------------------------------------------------------------------------

create or replace function public.apply_trusted_role()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  app_role text := new.raw_app_meta_data->>'role';
  target_role public.user_role;
  target_academy uuid;
  current_academy uuid;
begin
  -- Only app_metadata (service role) is trusted for an existing account.
  -- user_metadata is chosen by the account's owner, so an invite sent to an
  -- account that already exists never applies it (0026).
  if app_role in ('student', 'mentor', 'academy_admin', 'super_admin')
     and app_role is distinct from old.raw_app_meta_data->>'role' then
    target_role := app_role::public.user_role;
    target_academy := nullif(new.raw_app_meta_data->>'academy_id', '')::uuid;
  else
    return new;
  end if;

  select academy_id into current_academy from public.profiles where id = new.id;
  if not found then
    return new;
  end if;

  target_academy := coalesce(target_academy, current_academy);
  if target_role = 'academy_admin' and target_academy is null then
    insert into public.academies (name, owner_id)
    values (coalesce(nullif(btrim(new.raw_user_meta_data->>'academy_name'), ''), 'My Academy'), new.id)
    returning id into target_academy;
  end if;

  update public.profiles
  set role = target_role, academy_id = target_academy
  where id = new.id;

  return new;
end;
$$;

-- 5. ------------------------------------------------------------------------------

create function public.cap_interview_sessions()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if (select count(*) from public.interview_sessions where student_id = new.student_id and created_at > now() - interval '24 hours') >= 10 then
    raise exception 'daily limit reached: you can start 10 AI interviews a day' using errcode = '54000';
  end if;
  return new;
end;
$$;

create trigger interview_sessions_daily_cap before insert on public.interview_sessions
  for each row execute function public.cap_interview_sessions();

-- Beyond the cap the attempt is still saved (the student loses nothing); it
-- just isn't sent for AI feedback, which shows as "unavailable".
create function public.cap_psychology_evaluations()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.kind = 'evaluation' and new.rubric_id like 'psychology-%'
     and (select count(*) from public.ai_jobs where student_id = new.student_id and kind = 'evaluation' and rubric_id like 'psychology-%' and created_at > now() - interval '24 hours') >= 20 then
    return null;
  end if;
  return new;
end;
$$;

create trigger ai_jobs_psychology_daily_cap before insert on public.ai_jobs
  for each row execute function public.cap_psychology_evaluations();

-- 6. ------------------------------------------------------------------------------

alter table public.profiles add constraint profiles_full_name_length check (char_length(full_name) <= 120) not valid;
alter table public.feedback add constraint feedback_text_length check (
  coalesce(char_length(strengths), 0) <= 3000 and coalesce(char_length(improvement_areas), 0) <= 3000 and coalesce(char_length(comments), 0) <= 3000
) not valid;
alter table public.sessions add constraint sessions_text_length check (
  coalesce(char_length(description), 0) <= 2000 and coalesce(char_length(meeting_url), 0) <= 500 and coalesce(char_length(location), 0) <= 300
) not valid;
alter table public.contents add constraint contents_text_length check (
  coalesce(char_length(body), 0) <= 50000 and coalesce(char_length(description), 0) <= 2000
) not valid;
alter table public.assessment_attempts add constraint attempts_answers_size check (pg_column_size(answers) <= 200000) not valid;
alter table public.practice_attempts add constraint practice_attempts_answers_size check (pg_column_size(answers) <= 300000) not valid;

-- 7. ------------------------------------------------------------------------------

create or replace function public.academy_add_student(p_email text)
returns table (id uuid, full_name text)
language plpgsql
security definer set search_path = public
as $$
declare
  my_academy uuid := public.current_admin_academy_id();
  target public.profiles%rowtype;
begin
  if my_academy is null then
    raise exception 'only an academy admin can add students' using errcode = '42501';
  end if;
  select * into target from public.profiles where lower(email) = lower(btrim(p_email));
  if not found then
    raise exception 'no account uses that email' using errcode = 'P0002';
  end if;
  -- One answer for "not a student" and "another academy's student", so an
  -- admin can't learn anything about accounts outside their academy.
  if target.role <> 'student' or (target.academy_id is not null and target.academy_id <> my_academy) then
    raise exception 'that account can''t be added to your academy' using errcode = '23505';
  end if;
  perform set_config('app.trusted_change', 'on', true);
  update public.profiles set academy_id = my_academy where profiles.id = target.id;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'academy.student_added', 'user', target.id, jsonb_build_object('summary', 'Added to academy by an academy admin'));
  return query select target.id, target.full_name;
end;
$$;

-- 8. ------------------------------------------------------------------------------

revoke execute on function public.batch_academy(uuid) from public, anon;
revoke execute on function public.attempt_owner(uuid) from public, anon;
revoke execute on function public.assessment_batch(uuid) from public, anon;
revoke execute on function public.attempt_batch(uuid) from public, anon;
revoke execute on function public.mentor_in_academy(uuid, uuid) from public, anon;
grant execute on function public.batch_academy(uuid), public.attempt_owner(uuid), public.assessment_batch(uuid), public.attempt_batch(uuid), public.mentor_in_academy(uuid, uuid) to authenticated;
revoke execute on function public.is_active_member(uuid) from public, anon;
grant execute on function public.is_active_member(uuid) to authenticated;
revoke execute on function public.drop_memberships_on_move() from public, anon, authenticated;
revoke execute on function public.cap_interview_sessions() from public, anon, authenticated;
revoke execute on function public.cap_psychology_evaluations() from public, anon, authenticated;
