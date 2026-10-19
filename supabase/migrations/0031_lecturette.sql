-- SSB Academy — Lecturette practice (PRD §0.3, Phase 2). Run AFTER 0030.
--
--  * A topic bank ('lecturette', editable in Practice Banks). Keys say the
--    level: lec-e-* easier, lec-m-* medium, lec-h-* harder, so the app can
--    deal four chits of mixed difficulty, as at the SSB.
--  * A submitted Lecturette (practice_attempts, bank 'lecturette', mode
--    'test'): one answer for the chosen topic whose response holds the
--    preparation notes, the student's recap and the measured speaking time.
--    It is queued for AI feedback (rubric 'lecturette' v1), shares the daily
--    AI cap with psychology practice, and notifies the student.

insert into public.practice_banks (slug, title, item_kind) values ('lecturette', 'Lecturette topics', 'response');

insert into public.practice_items (bank_slug, key, position, prompt) values
  ('lecturette', 'lec-e-1', 1, 'My favourite sport and what it teaches'),
  ('lecturette', 'lec-e-2', 2, 'The importance of physical fitness for young people'),
  ('lecturette', 'lec-e-3', 3, 'A place in India everyone should visit'),
  ('lecturette', 'lec-e-4', 4, 'Why reading still matters'),
  ('lecturette', 'lec-e-5', 5, 'The role of the National Cadet Corps'),
  ('lecturette', 'lec-e-6', 6, 'Lessons from a team I have been part of'),
  ('lecturette', 'lec-e-7', 7, 'Keeping our cities clean'),
  ('lecturette', 'lec-e-8', 8, 'The value of learning a new language'),
  ('lecturette', 'lec-m-1', 9, 'Social media: connecting or dividing?'),
  ('lecturette', 'lec-m-2', 10, 'Women in the Armed Forces'),
  ('lecturette', 'lec-m-3', 11, 'Water conservation in India'),
  ('lecturette', 'lec-m-4', 12, 'Disaster management and the role of the Armed Forces'),
  ('lecturette', 'lec-m-5', 13, 'Online learning after the pandemic'),
  ('lecturette', 'lec-m-6', 14, 'Road safety: whose responsibility?'),
  ('lecturette', 'lec-m-7', 15, 'Start-ups and youth employment'),
  ('lecturette', 'lec-m-8', 16, 'Renewable energy for India''s future'),
  ('lecturette', 'lec-h-1', 17, 'Cyber security as a national priority'),
  ('lecturette', 'lec-h-2', 18, 'Artificial intelligence: opportunity and risk'),
  ('lecturette', 'lec-h-3', 19, 'India''s role in the Indian Ocean region'),
  ('lecturette', 'lec-h-4', 20, 'Climate change and national security'),
  ('lecturette', 'lec-h-5', 21, 'Space technology and everyday life'),
  ('lecturette', 'lec-h-6', 22, 'Ethics in leadership'),
  ('lecturette', 'lec-h-7', 23, 'Border infrastructure and development'),
  ('lecturette', 'lec-h-8', 24, 'Misinformation and how to counter it');

create function public.enqueue_lecturette_feedback()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  items jsonb;
begin
  if new.mode <> 'test' or new.bank_slug <> 'lecturette' then
    return new;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('prompt', i.prompt, 'response', coalesce(a.value->>'response', ''))), '[]'::jsonb)
  into items
  from jsonb_array_elements(new.answers) a
  join public.practice_items i on i.id::text = a.value->>'itemId';
  if not exists (select 1 from jsonb_array_elements(items) x where char_length(btrim(x->>'response')) >= 20) then
    return new;
  end if;
  perform public.enqueue_ai_evaluation('practice_attempt', new.id, new.student_id, 'lecturette', 1,
    jsonb_build_object('items', items, 'context', jsonb_build_object('test', 'lecturette')));
  return new;
end;
$$;

create trigger practice_attempts_lecturette_feedback after insert on public.practice_attempts
  for each row execute function public.enqueue_lecturette_feedback();

-- Notify with the right link (0021's version + Lecturette).
create or replace function public.notify_ai_feedback()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.subject_type = 'practice_attempt' and new.rubric_id like 'psychology-%' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your practice feedback is ready',
      upper(replace(new.rubric_id, 'psychology-', '')) || ' practice', '/student/practice/psychology/results/' || new.subject_id, new.id);
  elsif new.subject_type = 'practice_attempt' and new.rubric_id = 'lecturette' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your Lecturette feedback is ready',
      'Lecturette practice', '/student/practice/lecturette/results/' || new.subject_id, new.id);
  elsif new.subject_type = 'interview_session' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your interview feedback is ready',
      'AI interview practice', '/student/practice/interview/ai/' || new.subject_id, new.id);
  elsif new.subject_type = 'diagnostic_attempt' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your diagnostic feedback is ready',
      'Starting-point diagnostic', '/student/diagnostic/' || new.subject_id, new.id);
  end if;
  return new;
end;
$$;

-- Lecturette shares the daily cap on practice evaluations (0026).
create or replace function public.cap_psychology_evaluations()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.kind = 'evaluation' and (new.rubric_id like 'psychology-%' or new.rubric_id = 'lecturette')
     and (select count(*) from public.ai_jobs where student_id = new.student_id and kind = 'evaluation' and (rubric_id like 'psychology-%' or rubric_id = 'lecturette') and created_at > now() - interval '24 hours') >= 20 then
    return null;
  end if;
  return new;
end;
$$;
