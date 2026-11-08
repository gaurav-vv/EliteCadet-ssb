-- SSB Academy — mentor review of AI evaluations (PRD §10.6, §12.12; specs.md §0.1).
-- Run once in the Supabase SQL Editor, AFTER 0029.
--
--  * "AI and mentor evaluations are both kept when they disagree. The
--    mentor's is marked final; the AI's is never silently overwritten."
--  * A mentor of the student reviews an AI evaluation: agree / partly /
--    disagree, a note for the student, and optional corrections of single
--    dimensions (rating + reason). The AI evaluation row is never changed.
--  * One review per evaluation (the latest reviewer's word stands); every
--    save is audited with the previous verdict, so nothing is lost.
--  * Readiness uses the mentor's corrected rating instead of the AI's.

alter type public.notification_kind add value if not exists 'ai_feedback_reviewed';

create type public.ai_review_verdict as enum ('agree', 'partly', 'disagree');

create table public.ai_evaluation_reviews (
  evaluation_id uuid primary key references public.ai_evaluations(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  mentor_id uuid references public.profiles(id) on delete set null,
  verdict public.ai_review_verdict not null,
  note text not null,
  -- [{"dimension": AI rubric dimension id, "rating": ai_rating, "reason": text}]
  overrides jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_reviews_note check (char_length(btrim(note)) between 3 and 2000),
  constraint ai_reviews_overrides check (jsonb_typeof(overrides) = 'array' and jsonb_array_length(overrides) <= 12),
  -- Agreeing with every rating means there is nothing to correct.
  constraint ai_reviews_agree check (verdict <> 'agree' or jsonb_array_length(overrides) = 0)
);

alter table public.ai_evaluation_reviews enable row level security;
create policy "ai_reviews_student" on public.ai_evaluation_reviews for select using (student_id = auth.uid());
create policy "ai_reviews_mentor" on public.ai_evaluation_reviews for select using (public.is_my_mentee(student_id));
create policy "ai_reviews_super" on public.ai_evaluation_reviews for select using (public.is_super_admin());
revoke insert, update, delete on public.ai_evaluation_reviews from authenticated, anon;
grant select on public.ai_evaluation_reviews to authenticated;

create function public.review_ai_evaluation(p_evaluation uuid, p_verdict public.ai_review_verdict, p_note text, p_overrides jsonb)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  e public.ai_evaluations%rowtype;
  prev public.ai_evaluation_reviews%rowtype;
  o jsonb;
  ids text[] := '{}';
  known text[];
  link text;
begin
  select * into e from public.ai_evaluations where id = p_evaluation;
  if not found or not public.is_my_mentee(e.student_id) or public.current_user_role() is distinct from 'mentor' then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_note, ''))) not between 3 and 2000 then
    raise exception 'add a note for the student (3–2,000 characters)' using errcode = '23514';
  end if;
  if jsonb_typeof(coalesce(p_overrides, '[]'::jsonb)) <> 'array' then
    raise exception 'invalid corrections' using errcode = '23514';
  end if;
  select array_agg(d->>'dimension') into known from jsonb_array_elements(e.dimensions) d;
  for o in select * from jsonb_array_elements(coalesce(p_overrides, '[]'::jsonb)) loop
    if not ((o->>'dimension') = any(known))
       or coalesce(o->>'rating', '') not in ('needs_attention', 'developing', 'strong')
       or char_length(btrim(coalesce(o->>'reason', ''))) not between 3 and 500 then
      raise exception 'each correction needs a dimension from this evaluation, a rating and a reason' using errcode = '23514';
    end if;
    if (o->>'dimension') = any(ids) then
      raise exception 'correct each dimension once' using errcode = '23514';
    end if;
    ids := ids || (o->>'dimension');
  end loop;
  if p_verdict = 'agree' and array_length(ids, 1) > 0 then
    raise exception 'if you agree, there is nothing to correct' using errcode = '23514';
  end if;
  if p_verdict = 'disagree' and coalesce(array_length(ids, 1), 0) = 0 then
    raise exception 'say which ratings you disagree with' using errcode = '23514';
  end if;

  select * into prev from public.ai_evaluation_reviews where evaluation_id = p_evaluation;
  insert into public.ai_evaluation_reviews (evaluation_id, student_id, mentor_id, verdict, note, overrides)
  values (p_evaluation, e.student_id, auth.uid(), p_verdict, btrim(p_note), coalesce(p_overrides, '[]'::jsonb))
  on conflict (evaluation_id) do update
    set mentor_id = excluded.mentor_id, verdict = excluded.verdict, note = excluded.note, overrides = excluded.overrides, updated_at = now();
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'ai_evaluation.reviewed', 'ai_evaluation', p_evaluation,
          jsonb_build_object('verdict', p_verdict, 'corrections', coalesce(array_length(ids, 1), 0),
                             'previous', case when prev.evaluation_id is null then null else jsonb_build_object('verdict', prev.verdict, 'note', prev.note, 'overrides', prev.overrides, 'mentor', prev.mentor_id) end));
  link := case
    when e.subject_type = 'practice_attempt' then '/student/practice/psychology/results/' || e.subject_id
    when e.subject_type = 'interview_session' then '/student/practice/interview/ai/' || e.subject_id
    when e.subject_type = 'diagnostic_attempt' then '/student/diagnostic/' || e.subject_id
    else '/student' end;
  perform public.notify(e.student_id, 'ai_feedback_reviewed', 'Your mentor reviewed your AI feedback',
    case p_verdict when 'agree' then 'They agree with it.' when 'partly' then 'They agree in part and added notes.' else 'They see it differently — read their view.' end,
    link, p_evaluation, prev.evaluation_id is null);
end;
$$;

revoke execute on function public.review_ai_evaluation(uuid, public.ai_review_verdict, text, jsonb) from public, anon;
grant execute on function public.review_ai_evaluation(uuid, public.ai_review_verdict, text, jsonb) to authenticated;

-- Readiness reads mentor corrections (0023's version + the review join).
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
    select e.id, e.rubric_id, e.dimensions, row_number() over (partition by e.rubric_id order by e.created_at desc) as rn
    from public.ai_evaluations e
    where e.student_id = p_student and e.created_at >= now() - interval '90 days'
  ),
  -- A mentor's correction of an AI rating is final (0030): it replaces the
  -- AI's rating and counts as high confidence.
  ai_rows as (
    select ev.rubric_id, d->>'dimension' as dimension,
           coalesce(o->>'rating', d->>'rating') as rating,
           case when o is not null then 'high' else d->>'confidence' end as confidence,
           (ev.rn <= 2) as recent
    from evals ev
    cross join lateral jsonb_array_elements(ev.dimensions) d
    left join public.ai_evaluation_reviews r on r.evaluation_id = ev.id
    left join lateral (select x from jsonb_array_elements(coalesce(r.overrides, '[]'::jsonb)) x where x->>'dimension' = d->>'dimension' limit 1) ov(o) on true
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
