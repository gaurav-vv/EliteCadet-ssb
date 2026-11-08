-- SSB Academy — T107: structured mentor feedback + AI-prepared session briefing.
-- Run once in the Supabase SQL Editor, AFTER 0022.
--
-- FR-MENT-02: a mentor's review now rates the readiness dimensions it
-- touches — dimension → evidence → rating → recommendation. The ratings are
-- mentor-sourced, kept next to (never replacing) AI practice feedback, and
-- counted by readiness_signals as `mentor_dims` (counts only, no text).
--
-- FR-MENT-01: before a session the mentor can prepare a briefing for each
-- student on it. The facts (preferences, recent mentor and AI feedback,
-- activity, the diagnostic) are gathered here, by the database, so they are
-- shown at once and are the only thing the AI sees. The AI adds a short
-- summary via the worker queue; if the AI is unavailable the facts remain.
-- Briefings are for the session's mentor only — never the student.

-- ---------------------------------------------------------------------------
-- 1. Structured mentor feedback
-- ---------------------------------------------------------------------------

-- [{"dimension", "rating", "evidence", "recommendation"}], one per dimension.
alter table public.feedback add column dimensions jsonb not null default '[]'::jsonb;
alter table public.feedback add constraint feedback_dimensions_shape check (jsonb_typeof(dimensions) = 'array' and jsonb_array_length(dimensions) <= 5);

create function public.check_feedback_dimensions()
returns trigger
language plpgsql
as $$
declare
  d jsonb;
  seen text[] := '{}';
begin
  for d in select * from jsonb_array_elements(new.dimensions) loop
    if jsonb_typeof(d) <> 'object'
      or coalesce(d->>'dimension', '') not in ('communication', 'self_awareness', 'interview', 'psychology', 'gto')
      or coalesce(d->>'rating', '') not in ('needs_attention', 'developing', 'strong')
      or char_length(btrim(coalesce(d->>'evidence', ''))) not between 3 and 1000
      or char_length(btrim(coalesce(d->>'recommendation', ''))) not between 3 and 1000 then
      raise exception 'each rating needs a dimension, a rating, evidence and a recommendation' using errcode = '23514';
    end if;
    if (d->>'dimension') = any(seen) then
      raise exception 'rate each dimension once' using errcode = '23514';
    end if;
    seen := seen || (d->>'dimension');
  end loop;
  if new.status = 'reviewed' and jsonb_array_length(new.dimensions) = 0 then
    raise exception 'rate at least one dimension before submitting' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger feedback_guard_dimensions before insert or update on public.feedback
  for each row execute function public.check_feedback_dimensions();

-- Readiness counts mentor ratings by dimension (0022's version + mentor_dims).
create or replace function public.readiness_signals(p_student uuid)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  result jsonb;
  since_28 timestamptz := now() - interval '28 days';
  since_7 timestamptz := now() - interval '7 days';
begin
  if not (
    p_student = auth.uid()
    or public.is_my_mentee(p_student)
    or exists (select 1 from public.profiles p where p.id = p_student and p.role = 'student' and p.academy_id is not null and p.academy_id = public.current_admin_academy_id())
    or public.is_super_admin()
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  with
  scores as (
    select category::text as category, score_pct, row_number() over (partition by category order by reviewed_at desc) as rn
    from public.student_scores where student_id = p_student
  ),
  evals as (
    select e.rubric_id, e.dimensions, row_number() over (partition by e.rubric_id order by e.created_at desc) as rn
    from public.ai_evaluations e
    where e.student_id = p_student and e.created_at >= now() - interval '90 days'
  ),
  ai_rows as (
    select ev.rubric_id, d->>'dimension' as dimension, d->>'rating' as rating, d->>'confidence' as confidence, (ev.rn <= 2) as recent
    from evals ev, jsonb_array_elements(ev.dimensions) d
  ),
  mdims as (
    select d->>'dimension' as dimension, d->>'rating' as rating,
           row_number() over (partition by d->>'dimension' order by f.reviewed_at desc) as rn
    from public.feedback f
    join public.assessment_attempts t on t.id = f.attempt_id,
    jsonb_array_elements(f.dimensions) d
    where t.student_id = p_student and f.status = 'reviewed'
  ),
  activity as (
    select (updated_at at time zone 'Asia/Kolkata')::date as day from public.practice_answers where student_id = p_student and done and updated_at >= since_28
    union select (submitted_at at time zone 'Asia/Kolkata')::date from public.practice_attempts where student_id = p_student and submitted_at >= since_28
    union select (submitted_at at time zone 'Asia/Kolkata')::date from public.assessment_attempts where student_id = p_student and status = 'submitted' and submitted_at >= since_28
    union select (completed_at at time zone 'Asia/Kolkata')::date from public.content_progress where student_id = p_student and completed_at >= since_28
    union select (completed_at at time zone 'Asia/Kolkata')::date from public.lesson_progress where student_id = p_student and completed_at >= since_28
    union select (s.starts_at at time zone 'Asia/Kolkata')::date from public.session_attendance a join public.sessions s on s.id = a.session_id where a.student_id = p_student and a.status = 'present' and s.starts_at >= since_28
  )
  select jsonb_build_object(
    'account_created_at', (select created_at from public.profiles where id = p_student),
    'mentor', coalesce((select jsonb_agg(jsonb_build_object(
        'category', category, 'n', n, 'avg_pct', avg_pct, 'recent_avg', recent_avg, 'previous_avg', previous_avg))
      from (select category, count(*) as n, round(avg(score_pct), 1) as avg_pct,
                   round(avg(score_pct) filter (where rn <= 3), 1) as recent_avg,
                   round(avg(score_pct) filter (where rn between 4 and 6), 1) as previous_avg
            from scores group by category) m), '[]'::jsonb),
    'ai', coalesce((select jsonb_agg(jsonb_build_object('rubric_id', rubric_id, 'dimension', dimension, 'rating', rating, 'confidence', confidence, 'recent', recent, 'n', n))
      from (select rubric_id, dimension, rating, confidence, recent, count(*) as n from ai_rows group by 1, 2, 3, 4, 5) a), '[]'::jsonb),
    'mentor_dims', coalesce((select jsonb_agg(jsonb_build_object('dimension', dimension, 'rating', rating, 'recent', recent, 'n', n))
      from (select dimension, rating, (rn <= 3) as recent, count(*) as n from mdims group by 1, 2, 3) md), '[]'::jsonb),
    'practice', jsonb_build_object(
      'done_28d', (select count(*) from public.practice_answers where student_id = p_student and done and updated_at >= since_28),
      'tests_28d', (select count(*) from public.practice_attempts where student_id = p_student and submitted_at >= since_28),
      'interviews_28d', (select count(*) from public.interview_sessions where student_id = p_student and created_at >= since_28),
      -- Tests retaken after earlier AI feedback on the same test: evidence of revision.
      'repeats_after_feedback_28d', (
        select count(*) from public.practice_attempts pa
        where pa.student_id = p_student and pa.submitted_at >= since_28
          and exists (select 1 from public.ai_evaluations e join public.practice_attempts prev on prev.id = e.subject_id
                      where e.subject_type = 'practice_attempt' and prev.student_id = p_student
                        and prev.bank_slug = pa.bank_slug and e.created_at < pa.submitted_at))
    ),
    'library_28d', (select count(*) from public.content_progress where student_id = p_student and completed_at >= since_28)
                 + (select count(*) from public.lesson_progress where student_id = p_student and completed_at >= since_28),
    'attendance', jsonb_build_object(
      'present', (select count(*) from public.session_attendance where student_id = p_student and status = 'present'),
      'absent', (select count(*) from public.session_attendance where student_id = p_student and status = 'absent')),
    'active_days_28', (select count(distinct day) from activity),
    'active_days_7', (select count(distinct day) from activity where day >= (since_7 at time zone 'Asia/Kolkata')::date)
  ) into result;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Session briefings
-- ---------------------------------------------------------------------------

alter table public.ai_jobs drop constraint ai_jobs_kind;
alter table public.ai_jobs add constraint ai_jobs_kind check (kind in ('evaluation', 'interview_question', 'session_briefing'));

create type public.briefing_status as enum ('preparing', 'ready', 'unavailable');

create table public.session_briefings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  facts jsonb not null,
  -- {"overview": text, "focus_points": [{"point", "evidence"}], "questions": [text]}
  summary jsonb,
  status public.briefing_status not null default 'preparing',
  model text,
  label text not null default 'AI-prepared briefing',
  created_at timestamptz not null default now(),
  ready_at timestamptz,
  constraint session_briefings_one unique (session_id, student_id),
  constraint session_briefings_label check (label = 'AI-prepared briefing'),
  constraint session_briefings_summary check (
    summary is null
    or (jsonb_typeof(summary) = 'object' and summary ?& array['overview', 'focus_points', 'questions']
        and jsonb_typeof(summary->'focus_points') = 'array' and jsonb_typeof(summary->'questions') = 'array')
  ),
  constraint session_briefings_ready check ((status = 'ready') = (summary is not null))
);

alter table public.session_briefings enable row level security;
-- The session's own mentor only (and super admins for support).
create policy "briefings_mentor_read" on public.session_briefings for select using (
  exists (select 1 from public.sessions s where s.id = session_id and s.mentor_id = auth.uid())
  or public.is_super_admin()
);
revoke insert, update, delete on public.session_briefings from authenticated, anon;
grant select on public.session_briefings to authenticated;

-- Is this student on this session (whole batch, or picked)?
create function public.is_session_student(p_session uuid, p_student uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.sessions s
    where s.id = p_session and (
      (s.for_whole_batch and exists (select 1 from public.batch_students bs where bs.batch_id = s.batch_id and bs.student_id = p_student))
      or (not s.for_whole_batch and exists (select 1 from public.session_participants sp where sp.session_id = s.id and sp.student_id = p_student))
    )
  )
$$;

-- What a briefing is built from. Internal; only request_briefing calls it,
-- after checking the caller is the session's mentor.
create function public.briefing_facts(p_student uuid)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'student', (select jsonb_build_object(
        'first_name', split_part(btrim(coalesce(p.full_name, '')), ' ', 1),
        'entry_scheme', sp.entry_scheme, 'target_ssb_date', sp.target_ssb_date,
        'self_reported_stage', sp.preparation_stage, 'daily_study_minutes', sp.daily_study_minutes)
      from public.profiles p left join public.student_profiles sp on sp.user_id = p.id where p.id = p_student),
    'mentor_reviews', coalesce((select jsonb_agg(r order by r->>'reviewed_on' desc) from (
        select jsonb_build_object(
          'assessment', a.title, 'category', a.category, 'score_pct', round((f.score / a.max_score) * 100),
          'reviewed_on', (f.reviewed_at at time zone 'Asia/Kolkata')::date,
          'areas_to_improve', left(f.improvement_areas, 300),
          'ratings', (select coalesce(jsonb_agg(jsonb_build_object('dimension', d->>'dimension', 'rating', d->>'rating', 'recommendation', left(d->>'recommendation', 200))), '[]'::jsonb) from jsonb_array_elements(f.dimensions) d)) as r
        from public.feedback f
        join public.assessment_attempts t on t.id = f.attempt_id
        join public.assessments a on a.id = t.assessment_id
        where t.student_id = p_student and f.status = 'reviewed'
        order by f.reviewed_at desc limit 5) x), '[]'::jsonb),
    'ai_practice_feedback', coalesce((select jsonb_agg(r order by r->>'on' desc) from (
        select jsonb_build_object(
          'practice', e.rubric_id, 'on', (e.created_at at time zone 'Asia/Kolkata')::date,
          'ratings', (select coalesce(jsonb_agg(jsonb_build_object('dimension', d->>'dimension', 'rating', d->>'rating')), '[]'::jsonb) from jsonb_array_elements(e.dimensions) d),
          'suggested_action', left(e.feedback->>'improvement_action', 300)) as r
        from public.ai_evaluations e
        where e.student_id = p_student
        order by e.created_at desc limit 5) x), '[]'::jsonb),
    'activity_28d', jsonb_build_object(
      'practice_questions', (select count(*) from public.practice_answers where student_id = p_student and done and updated_at >= now() - interval '28 days'),
      'timed_tests', (select count(*) from public.practice_attempts where student_id = p_student and submitted_at >= now() - interval '28 days'),
      'ai_interviews', (select count(*) from public.interview_sessions where student_id = p_student and created_at >= now() - interval '28 days'),
      'lessons_and_library', (select count(*) from public.lesson_progress where student_id = p_student and completed_at >= now() - interval '28 days')
                           + (select count(*) from public.content_progress where student_id = p_student and completed_at >= now() - interval '28 days'),
      'sessions_attended', (select count(*) from public.session_attendance a join public.sessions s on s.id = a.session_id where a.student_id = p_student and a.status = 'present' and s.starts_at >= now() - interval '28 days'),
      'sessions_missed', (select count(*) from public.session_attendance a join public.sessions s on s.id = a.session_id where a.student_id = p_student and a.status = 'absent' and s.starts_at >= now() - interval '28 days')),
    'last_active_on', (select (max(x) at time zone 'Asia/Kolkata')::date from (
        select max(updated_at) as x from public.practice_answers where student_id = p_student and done
        union all select max(submitted_at) from public.practice_attempts where student_id = p_student
        union all select max(submitted_at) from public.assessment_attempts where student_id = p_student
        union all select max(created_at) from public.interview_sessions where student_id = p_student
        union all select max(completed_at) from public.lesson_progress where student_id = p_student) m),
    'diagnostic', (select jsonb_build_object('kind', kind, 'on', (submitted_at at time zone 'Asia/Kolkata')::date, 'sections', sections)
      from public.diagnostic_attempts where student_id = p_student order by submitted_at desc limit 1),
    'awaiting_mentor_review', (select count(*) from public.assessment_attempts t left join public.feedback f on f.attempt_id = t.id
      where t.student_id = p_student and t.status = 'submitted' and (f.id is null or f.status <> 'reviewed'))
  )
$$;

-- Prepare (or reuse) the briefing for one student on one of my sessions.
-- A briefing is reused for 6 hours; after that, or if the AI part failed,
-- asking again gathers fresh facts and queues a new summary.
create function public.request_briefing(p_session uuid, p_student uuid)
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
  if not found or s.mentor_id is distinct from auth.uid() then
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

-- The students on a session with their briefing state, for its mentor.
create function public.session_briefing_roster(p_session uuid)
returns table (student_id uuid, full_name text, briefing_id uuid, status public.briefing_status, created_at timestamptz)
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.sessions s where s.id = p_session and s.mentor_id = auth.uid()) then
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

-- Worker side (internal).
create function public.ai_complete_briefing(p_job uuid, p_worker text, p_model text, p_summary jsonb)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  j public.ai_jobs%rowtype;
begin
  select * into j from public.ai_jobs where id = p_job for update;
  if not found or j.status <> 'running' or j.locked_by is distinct from p_worker or j.kind <> 'session_briefing' then
    raise exception 'job % is not held by this worker', p_job using errcode = '55000';
  end if;
  -- The briefing may have been replaced meanwhile; then this result is dropped.
  update public.session_briefings set summary = p_summary, status = 'ready', model = p_model, ready_at = now()
  where id = j.subject_id and status = 'preparing';
  update public.ai_jobs set status = 'succeeded', locked_at = null, locked_by = null, last_error_code = null, updated_at = now() where id = p_job;
end;
$$;

-- When the AI gives up, the briefing shows its facts without a summary.
create function public.briefing_unavailable_on_dead()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.kind = 'session_briefing' and new.status = 'dead' and old.status <> 'dead' then
    update public.session_briefings set status = 'unavailable' where id = new.subject_id and status = 'preparing';
  end if;
  return new;
end;
$$;

create trigger ai_jobs_briefing_dead after update of status on public.ai_jobs
  for each row execute function public.briefing_unavailable_on_dead();

revoke execute on function public.is_session_student(uuid, uuid) from public, anon;
grant execute on function public.is_session_student(uuid, uuid) to authenticated;
revoke execute on function public.briefing_facts(uuid) from public, anon, authenticated;
revoke execute on function public.request_briefing(uuid, uuid) from public, anon;
grant execute on function public.request_briefing(uuid, uuid) to authenticated;
revoke execute on function public.session_briefing_roster(uuid) from public, anon;
grant execute on function public.session_briefing_roster(uuid) to authenticated;
revoke execute on function public.ai_complete_briefing(uuid, text, text, jsonb) from public, anon, authenticated;
