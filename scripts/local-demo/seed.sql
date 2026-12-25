-- Local demo only (never production). Run after create-accounts.mjs, as the
-- database owner of a LOCAL Supabase. Idempotent enough to re-run.
\set ON_ERROR_STOP on
select set_config('app.trusted_change', 'on', false);

-- Who is who.
select id as "ADMIN", academy_id as "AC" from public.profiles where email = 'preview.academy@ssbacademy.dev' \gset
select id as "MENTOR" from public.profiles where email = 'preview.mentor@ssbacademy.dev' \gset
select id as "STU" from public.profiles where email = 'preview.student@ssbacademy.dev' \gset
select id as "STU2" from public.profiles where email = 'preview.student2@ssbacademy.dev' \gset
select id as "SUPER" from public.profiles where email = 'preview.superadmin@ssbacademy.dev' \gset
select id as "REVIEWER" from public.profiles where email = 'preview.reviewer@ssbacademy.dev' \gset

update public.academies set name = 'Preview Academy' where id = :'AC';

-- Adults (consent not needed); onboarding done.
insert into public.student_consents (student_id, date_of_birth) values (:'STU', '2004-05-12'), (:'STU2', '2003-11-02') on conflict (student_id) do nothing;
insert into public.student_profiles (user_id) values (:'STU'), (:'STU2') on conflict (user_id) do nothing;
update public.student_profiles set entry_scheme = 'cds', target_ssb_date = current_date + 75, preparation_stage = 'in_progress', preferred_language = 'en', daily_study_minutes = 90, onboarded_at = coalesce(onboarded_at, now()) where user_id in (:'STU', :'STU2');

-- A batch with the mentor and both students.
insert into public.batches (academy_id, name) select :'AC', 'Alpha batch' where not exists (select 1 from public.batches where academy_id = :'AC' and name = 'Alpha batch');
select id as "BATCH" from public.batches where academy_id = :'AC' and name = 'Alpha batch' \gset
insert into public.batch_mentors (batch_id, mentor_id) values (:'BATCH', :'MENTOR') on conflict do nothing;
insert into public.batch_students (batch_id, student_id) values (:'BATCH', :'STU'), (:'BATCH', :'STU2') on conflict do nothing;

-- An online session with a video room, starting in 10 minutes (the room is open now).
delete from public.sessions where mentor_id = :'MENTOR' and title = 'GD practice (live room)';
insert into public.sessions (batch_id, mentor_id, created_by, title, description, starts_at, ends_at, mode)
values (:'BATCH', :'MENTOR', :'MENTOR', 'GD practice (live room)', 'Group discussion warm-up in the built-in room.', now() + interval '10 minutes', now() + interval '70 minutes', 'online');

-- An assessment the student has submitted, waiting for the mentor's review.
insert into public.assessments (academy_id, batch_id, mentor_id, title, instructions, category, questions, max_score, status)
select :'AC', :'BATCH', :'MENTOR', 'GTO planning — written plan', 'Answer in your own words.', 'gto', '[{"id":"q1","prompt":"Your group finds an injured hiker 3 km from the road at dusk. What do you do, in order?"}]', 10, 'published'
where not exists (select 1 from public.assessments where mentor_id = :'MENTOR' and title = 'GTO planning — written plan');
select id as "ASM" from public.assessments where mentor_id = :'MENTOR' and title = 'GTO planning — written plan' \gset
insert into public.assessment_attempts (assessment_id, student_id, answers, status, submitted_at)
values (:'ASM', :'STU', '[{"questionId":"q1","answer":"First check the hiker is breathing and stop any bleeding. Two of us go for help with the torch while two stay, keep him warm and mark the spot."}]', 'submitted', now())
on conflict (assessment_id, student_id) do nothing;

-- Publish the OLQ course with two reviewed lessons (author and approver differ).
select id as "COURSE" from public.courses where slug = 'olqs' \gset
select id as "MOD" from public.course_modules where course_id = :'COURSE' order by position limit 1 \gset
do $$
declare
  m uuid := (select id from public.course_modules where course_id = (select id from public.courses where slug = 'olqs') order by position limit 1);
  author uuid := (select id from public.profiles where email = 'preview.superadmin@ssbacademy.dev');
  approver uuid := (select id from public.profiles where email = 'preview.reviewer@ssbacademy.dev');
  l uuid;
  v uuid;
  item record;
begin
  if exists (select 1 from public.lessons where module_id = m) then return; end if;
  for item in select * from (values
    (1, 'What the OLQs are', E'## Fifteen qualities\n\nThe Officer Like Qualities are the traits assessors look for across every test. They fall into four groups.\n\n- Planning and organising\n- Social adjustment\n- Social effectiveness\n- Dynamic\n\n## How to use them\n\nDon''t try to act them out. Prepare honestly and let your practice answers show how you think and work with others.', 6),
    (2, 'Showing initiative in practice', E'## What initiative looks like\n\nInitiative is starting useful action without being told. In tests it shows when a story''s hero acts, or when you suggest the first practical step in a group task.\n\n## Practise it\n\nIn your next TAT practice, check that each story''s main character does something concrete.', 5)
  ) t(pos, title, body, minutes) loop
    insert into public.lessons (module_id, position) values (m, item.pos) returning id into l;
    insert into public.lesson_versions (lesson_id, version, state, title, format, body, duration_minutes, author_id, approved_by, approved_at, published_at)
    values (l, 1, 'published', item.title, 'text', item.body, item.minutes, author, approver, now(), now()) returning id into v;
    update public.lessons set published_version_id = v where id = l;
  end loop;
end;
$$;
update public.courses set status = 'published' where slug = 'olqs';

-- A published Library article for students.
insert into public.contents (title, description, category, type, status, body, created_by)
select 'How the GTO tasks are assessed', 'A short guide to the outdoor tasks.', 'gto', 'article', 'published', E'The GTO watches how you plan, cooperate and adjust when a plan fails — not who talks most or runs fastest.\n\nUse the materials realistically, speak up early, and help carry out the plan you suggest.', :'SUPER'
where not exists (select 1 from public.contents where title = 'How the GTO tasks are assessed');

select set_config('app.trusted_change', 'off', false);
\echo Local demo seeded: Preview Academy, Alpha batch, a live-room session, an assessment to review, the OLQ course and a Library article.
