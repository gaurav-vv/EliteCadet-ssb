-- 0050: AI feedback recovery (audit 2026-12-24, item 10; AGENTS.md §11).
--
-- When the worker gives up on a feedback job ('dead'), the student used to see "AI feedback isn't
-- available" with no way forward and no notification. Now:
--
--  * The student is notified when feedback for a practice attempt (psychology tests, Lecturette,
--    Group Planning Exercise) fails for good, linking to the results page where they can try
--    again. The notification reuses the 'ai_feedback_ready' kind (the app's AI-feedback category)
--    so it shows in every existing feed without an app change; its title says it failed.
--  * retry_my_ai_feedback(job) lets the student who owns a dead evaluation job queue it again.
--    It checks ownership (the caller is the job's student), the consent gate (0037) and caps
--    student retries at 3 per job. A double tap while the job is already queued or running is a
--    no-op. The answers were stored before the job existed, so nothing is ever lost.
--  * The worker contract is unchanged: same claim/complete/fail functions. ai_jobs gains one
--    column (student_retries) that the worker ignores. A retry resets the worker's attempt count
--    and wakes the worker with the same pg_notify channel a new job uses.
--
-- Safe to run again (if-not-exists, or replaced/dropped and recreated identically).

alter table public.ai_jobs add column if not exists student_retries integer not null default 0;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ai_jobs_student_retries' and conrelid = 'public.ai_jobs'::regclass) then
    alter table public.ai_jobs add constraint ai_jobs_student_retries check (student_retries between 0 and 3);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Tell the student when practice feedback fails for good.
-- ---------------------------------------------------------------------------

create or replace function public.notify_ai_feedback_failed()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.kind = 'evaluation' and new.subject_type = 'practice_attempt'
     and new.status = 'dead' and old.status is distinct from 'dead' then
    -- No de-duplication: after a retry fails again the student hears about it again
    -- (at most 1 + 3 times per job, because retries are capped).
    perform public.notify(new.student_id, 'ai_feedback_ready', 'We couldn''t prepare your feedback',
      case when new.student_retries < 3
        then 'Tap to try again. Your answers are saved.'
        else 'Your answers are saved. Feedback isn''t available for this attempt.' end,
      public.ai_feedback_link(new.subject_type, new.rubric_id, new.subject_id), new.id, false);
  end if;
  return new;
end;
$$;

drop trigger if exists ai_jobs_feedback_failed on public.ai_jobs;
create trigger ai_jobs_feedback_failed after update of status on public.ai_jobs
  for each row execute function public.notify_ai_feedback_failed();

-- ---------------------------------------------------------------------------
-- Student: try a failed feedback job again.
-- Returns 'queued' (queued again now) or 'pending' (already queued or running).
-- ---------------------------------------------------------------------------

create or replace function public.retry_my_ai_feedback(p_job uuid)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  j public.ai_jobs%rowtype;
  me uuid := auth.uid();
begin
  select * into j from public.ai_jobs where id = p_job for update;
  -- Someone else's job, a missing job and a non-feedback job all look the same.
  if not found or me is null or j.student_id is distinct from me or j.kind <> 'evaluation' then
    raise exception 'not your feedback' using errcode = '42501';
  end if;
  if public.consent_status_of(me) <> 'ok' then
    raise exception 'guardian consent is needed before you can continue' using errcode = '42501';
  end if;
  if j.status in ('queued', 'running', 'failed') then
    return 'pending';
  end if;
  if j.status <> 'dead' then
    raise exception 'this feedback can''t be prepared again' using errcode = '23514';
  end if;
  if j.student_retries >= 3 then
    raise exception 'you''ve already tried 3 times for this attempt' using errcode = '54000';
  end if;
  update public.ai_jobs
  set status = 'queued', attempts = 0, run_after = now(), locked_at = null, locked_by = null,
      last_error_code = null, student_retries = j.student_retries + 1, updated_at = now()
  where id = p_job;
  perform pg_notify('ai_jobs', p_job::text);
  return 'queued';
end;
$$;

revoke execute on function public.notify_ai_feedback_failed() from public, anon, authenticated;
revoke execute on function public.retry_my_ai_feedback(uuid) from public, anon;
grant execute on function public.retry_my_ai_feedback(uuid) to authenticated;
