-- 0049: The guardian-consent gate (0037) for live meetings and for GD / AI interview turns.
-- Audit 2026-12-24 item 24. Also: how many weeks of contest questions are left (item 26).
--
-- 0037 refuses a student's writes while their consent status isn't 'ok', using triggers on the
-- tables a student writes. Some student actions write through security-definer functions into
-- tables without that trigger, so only the app's redirect stood in the way:
--  * Live meetings: can_join_live_meeting() (0025) decides who may join, read and post chat. A
--    student now also needs consent 'ok'. That hides the chat from such a student too, which is
--    intended. post_live_meeting_message() says so plainly instead of "meeting not found".
--  * Group Discussion turns (0044): post_gd_message, skip_gd_wait.
--  * AI interview turns (0019): answer_interview_turn, skip_interview_wait.
--    After consent is withdrawn, nothing more is stored or sent to the AI.
-- Each function below is the latest definition from its earlier migration, with the one check
-- added. The refusal uses the same message and code as 0037 (42501, "guardian consent is
-- needed ..."), so the app shows one plain sentence for it.
--
-- contest_questions_left(): for the super admin's bank editor — unused contest questions and how
-- many weekly contests (20 questions each) they cover. Read-only.
--
-- Safe to run again: every function is created or replaced.

-- Internal: refuse when the caller is a student whose consent status isn't 'ok'.
create or replace function public.require_my_consent()
returns void
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if auth.uid() is not null and public.current_user_role() = 'student' and public.consent_status_of(auth.uid()) <> 'ok' then
    raise exception 'guardian consent is needed before you can continue' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.require_my_consent() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Live meetings (0025)
-- ---------------------------------------------------------------------------

create or replace function public.can_join_live_meeting(p_session uuid, p_user uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select (p_user = auth.uid() or auth.uid() is null or (public.can_see_session(p_session) and public.current_user_role() <> 'student'))
  and exists (
    select 1 from public.sessions s
    where s.id = p_session and s.meeting_kind is not null
      and not exists (select 1 from public.live_meeting_removals r where r.session_id = s.id and r.user_id = p_user)
      and (
        (s.mentor_id = p_user and exists (select 1 from public.batch_mentors bm where bm.batch_id = s.batch_id and bm.mentor_id = p_user))
        or exists (select 1 from public.profiles p where p.id = p_user and p.role = 'academy_admin' and p.status = 'active' and p.academy_id = s.academy_id)
        or exists (
          select 1 from public.profiles p where p.id = p_user and p.role = 'student' and p.status = 'active'
            -- 0049: an under-18 without recorded guardian consent can't take part.
            and public.consent_status_of(p_user) = 'ok'
            and (
              (s.for_whole_batch and exists (select 1 from public.batch_students bs where bs.batch_id = s.batch_id and bs.student_id = p_user))
              or (not s.for_whole_batch and exists (select 1 from public.session_participants sp where sp.session_id = s.id and sp.student_id = p_user))
            )
        )
      )
  )
$$;

create or replace function public.post_live_meeting_message(p_session uuid, p_body text)
returns table (id uuid, sender_id uuid, sender_name text, body text, created_at timestamptz)
language plpgsql
security definer set search_path = public
as $$
declare
  s public.sessions%rowtype;
  clean text := btrim(coalesce(p_body, ''));
  v_id uuid;
begin
  perform public.require_my_consent();
  if auth.uid() is null or not public.can_join_live_meeting(p_session, auth.uid()) then
    raise exception 'meeting not found' using errcode = 'P0002';
  end if;
  select * into s from public.sessions where sessions.id = p_session;
  if s.status <> 'scheduled' or s.actual_started_at is null or s.actual_ended_at is not null or now() >= s.ends_at then
    raise exception 'this meeting is not live' using errcode = 'MT008';
  end if;
  if char_length(clean) not between 1 and 1000 then
    raise exception 'messages are 1–1000 characters' using errcode = '22023';
  end if;
  if (select count(*) from public.live_meeting_messages m
      where m.session_id = p_session and m.sender_id = auth.uid() and m.created_at > now() - interval '30 seconds') >= 20 then
    raise exception 'slow down a little' using errcode = 'MT010';
  end if;
  insert into public.live_meeting_messages (session_id, sender_id, body) values (p_session, auth.uid(), clean)
    returning live_meeting_messages.id into v_id;
  return query
    select m.id, m.sender_id, coalesce(nullif(p.full_name, ''), 'Participant'), m.body, m.created_at
    from public.live_meeting_messages m join public.profiles p on p.id = m.sender_id
    where m.id = v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Group Discussion (0044)
-- ---------------------------------------------------------------------------

create or replace function public.post_gd_message(p_session uuid, p_body text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  s public.gd_sessions%rowtype;
  last public.gd_messages%rowtype;
  mid uuid;
  turns integer;
begin
  select * into s from public.gd_sessions where id = p_session for update;
  if not found or s.student_id is distinct from auth.uid() then
    raise exception 'not your discussion' using errcode = '42501';
  end if;
  perform public.require_my_consent();
  if s.status <> 'active' then
    raise exception 'this discussion has ended' using errcode = '23514';
  end if;
  select * into last from public.gd_messages where session_id = s.id order by seq desc limit 1;
  if last.speaker = 'student' then
    raise exception 'wait for the others to respond' using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 2 and 1500 then
    raise exception 'write 2 to 1,500 characters' using errcode = '23514';
  end if;
  insert into public.gd_messages (session_id, seq, speaker, body) values (s.id, last.seq + 1, 'student', btrim(p_body)) returning id into mid;
  select count(*) into turns from public.gd_messages where session_id = s.id and speaker = 'student';

  if turns >= s.max_turns then
    update public.gd_sessions set status = 'completed', completed_at = now() where id = s.id;
    perform public.enqueue_ai_evaluation('gd_session', s.id, s.student_id, 'gto-gd', 1, public.gd_feedback_input(s.id));
  else
    insert into public.ai_jobs (kind, subject_type, subject_id, student_id, rubric_id, rubric_version, input, max_attempts)
    values ('gd_turn', 'gd_message', mid, s.student_id, 'gd-turn', 1, public.gd_turn_input(s.id), 2)
    on conflict (subject_type, subject_id, rubric_id, rubric_version) do nothing;
  end if;
end;
$$;

create or replace function public.skip_gd_wait(p_session uuid)
returns boolean
language plpgsql
security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.gd_sessions where id = p_session and student_id = auth.uid()) then
    raise exception 'not your discussion' using errcode = '42501';
  end if;
  perform public.require_my_consent();
  return public.gd_append_moderator(p_session);
end;
$$;

-- ---------------------------------------------------------------------------
-- AI interview (0019)
-- ---------------------------------------------------------------------------

create or replace function public.answer_interview_turn(p_turn uuid, p_answer text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  t public.interview_turns%rowtype;
  s public.interview_sessions%rowtype;
begin
  select * into t from public.interview_turns where id = p_turn for update;
  select * into s from public.interview_sessions where id = t.session_id for update;
  if not found or s.student_id is distinct from auth.uid() then
    raise exception 'not your interview' using errcode = '42501';
  end if;
  perform public.require_my_consent();
  if s.status <> 'active' or t.answered_at is not null
     or t.seq <> (select max(seq) from public.interview_turns where session_id = s.id) then
    raise exception 'this question is no longer open' using errcode = '23514';
  end if;
  update public.interview_turns set answer = left(coalesce(p_answer, ''), 3000), answered_at = now() where id = p_turn;

  if t.seq >= s.max_questions then
    update public.interview_sessions set status = 'completed', completed_at = now() where id = s.id;
    perform public.enqueue_ai_evaluation('interview_session', s.id, s.student_id, 'interview', 1, public.interview_job_input(s.id));
  else
    insert into public.ai_jobs (kind, subject_type, subject_id, student_id, rubric_id, rubric_version, input, max_attempts)
    values ('interview_question', 'interview_turn', t.id, s.student_id, 'interview-question', 1, public.interview_job_input(s.id), 2)
    on conflict (subject_type, subject_id, rubric_id, rubric_version) do nothing;
  end if;
end;
$$;

create or replace function public.skip_interview_wait(p_session uuid)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  s public.interview_sessions%rowtype;
  q text;
begin
  select * into s from public.interview_sessions where id = p_session;
  if not found or s.student_id is distinct from auth.uid() then
    raise exception 'not your interview' using errcode = '42501';
  end if;
  perform public.require_my_consent();
  q := public.interview_bank_question(p_session);
  if q is null then
    return false;
  end if;
  return public.interview_append_question(p_session, q, 'bank', null);
end;
$$;

-- ---------------------------------------------------------------------------
-- Weekly contest question supply (0047), for the super admin's bank editor
-- ---------------------------------------------------------------------------

-- Unused active contest questions, and how many more weekly contests they cover (20 each, the
-- size contest_ensure_week() takes). thisWeekCreated says whether this IST week's contest has
-- already taken its questions.
create or replace function public.contest_questions_left()
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  per integer := 20;
  unused integer;
begin
  if not public.is_super_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select count(*)::int into unused
  from public.practice_items i
  join public.practice_banks b on b.slug = i.bank_slug and b.contest
  where i.active and not exists (select 1 from public.contest_items ci where ci.item_id = i.id);
  return jsonb_build_object(
    'unused', unused,
    'perContest', per,
    'weeks', unused / per,
    'thisWeekCreated', exists (select 1 from public.contests where week_start = date_trunc('week', now() at time zone 'Asia/Kolkata')::date)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants (unchanged from the earlier migrations, restated for the replaced functions)
-- ---------------------------------------------------------------------------

revoke execute on function public.can_join_live_meeting(uuid, uuid) from public, anon;
revoke execute on function public.post_live_meeting_message(uuid, text) from public, anon;
revoke execute on function public.post_gd_message(uuid, text) from public, anon;
revoke execute on function public.skip_gd_wait(uuid) from public, anon;
revoke execute on function public.answer_interview_turn(uuid, text) from public, anon;
revoke execute on function public.skip_interview_wait(uuid) from public, anon;
revoke execute on function public.contest_questions_left() from public, anon;
grant execute on function public.can_join_live_meeting(uuid, uuid) to authenticated;
grant execute on function public.post_live_meeting_message(uuid, text) to authenticated;
grant execute on function public.post_gd_message(uuid, text) to authenticated;
grant execute on function public.skip_gd_wait(uuid) to authenticated;
grant execute on function public.answer_interview_turn(uuid, text) to authenticated;
grant execute on function public.skip_interview_wait(uuid) to authenticated;
grant execute on function public.contest_questions_left() to authenticated;
