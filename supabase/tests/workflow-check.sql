-- End-to-end workflow check of every migration under real RLS.
-- Run with supabase/tests/run-workflow-check.sh (local throwaway database only).
\set ON_ERROR_STOP 1
\set QUIET 1

-- ---------- test helpers (schema t, not part of the app) ----------
create schema t;
grant usage on schema t to authenticated;
create function t.eq(actual bigint, expected bigint, label text) returns void language plpgsql as $$
begin
  if actual is distinct from expected then raise exception 'FAIL %: expected %, got %', label, expected, actual; end if;
  raise notice 'pass  %', label;
end $$;
create function t.fails(stmt text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    raise notice 'pass  % (refused: %)', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL %: statement was allowed', label;
end $$;
-- rows affected by an UPDATE (0 = silently blocked by RLS)
create function t.affected(stmt text) returns bigint language plpgsql as $$
declare n bigint;
begin execute stmt; get diagnostics n = row_count; return n; end $$;
grant execute on all functions in schema t to authenticated;
-- notification count by recipient + kind, read as postgres (bypasses RLS)
create function t.n(p uuid, k text) returns bigint language sql security definer as $$
  select count(*) from public.notifications where recipient_id = p and kind::text = k $$;
grant execute on function t.n(uuid, text) to authenticated;

-- ---------- 0. accounts (as the service role / signup trigger would) ----------
\set SUPER   '00000000-0000-4000-8000-000000000001'
\set ADMIN_A '00000000-0000-4000-8000-0000000000a1'
\set ADMIN_B '00000000-0000-4000-8000-0000000000b1'
\set MENT_A  '00000000-0000-4000-8000-0000000000a2'
\set MENT_B  '00000000-0000-4000-8000-0000000000b2'
\set S1      '00000000-0000-4000-8000-0000000000a3'
\set S2      '00000000-0000-4000-8000-0000000000a4'
\set S3      '00000000-0000-4000-8000-0000000000b3'

insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  (:'SUPER',   'super@x.test',   '{"role":"super_admin"}', '{"full_name":"Super"}'),
  (:'ADMIN_A', 'admina@x.test',  '{"role":"academy_admin"}', '{"full_name":"Admin A","academy_name":"Alpha Academy"}'),
  (:'ADMIN_B', 'adminb@x.test',  '{"role":"academy_admin"}', '{"full_name":"Admin B","academy_name":"Bravo Academy"}');
select academy_id as "AC_A" from public.profiles where id = :'ADMIN_A' \gset
select academy_id as "AC_B" from public.profiles where id = :'ADMIN_B' \gset
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  (:'MENT_A', 'menta@x.test', json_build_object('role','mentor','academy_id',:'AC_A')::jsonb, '{"full_name":"Mentor A"}'),
  (:'MENT_B', 'mentb@x.test', json_build_object('role','mentor','academy_id',:'AC_B')::jsonb, '{"full_name":"Mentor B"}'),
  (:'S1', 's1@x.test', json_build_object('role','student','academy_id',:'AC_A')::jsonb, '{"full_name":"Student One"}'),
  (:'S2', 's2@x.test', json_build_object('role','student','academy_id',:'AC_A')::jsonb, '{"full_name":"Student Two"}'),
  (:'S3', 's3@x.test', json_build_object('role','student','academy_id',:'AC_B')::jsonb, '{"full_name":"Student Three"}');
select t.eq((select count(*) from public.profiles), 8, 'signup trigger created 8 profiles');
select t.eq((select count(*) from public.academies), 2, 'two academies created');
-- Adult students (guardian consent, 0037, is checked in section 20).
insert into public.student_consents (student_id, date_of_birth) values (:'S1', '2000-01-01'), (:'S2', '2000-01-01'), (:'S3', '2000-01-01');

-- Browser-supplied role is NOT trusted: user_metadata says super_admin.
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-4000-8000-0000000000ff', 'evil@x.test', '{"role":"super_admin"}');
select t.eq((select count(*) from public.profiles where id = '00000000-0000-4000-8000-0000000000ff' and role = 'student'), 1, 'browser role ignored -> student');

-- ---------- 1. Super Admin publishes content ----------
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
insert into public.contents (title, category, type, status, body, created_by) values ('Group planning basics', 'gto', 'article', 'published', 'Plan, then act.', :'SUPER');
select id as "CONTENT" from public.contents limit 1 \gset
reset role;

-- ---------- 2. Academy A: batch, students, mentor ----------
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
insert into public.batches (academy_id, name) values (:'AC_A', 'Alpha 1');
select id as "BA" from public.batches where name = 'Alpha 1' \gset
insert into public.batch_students (batch_id, student_id) values (:'BA', :'S1'), (:'BA', :'S2');
insert into public.batch_mentors (batch_id, mentor_id) values (:'BA', :'MENT_A');
select t.fails(format('insert into public.batch_students (batch_id, student_id) values (%L, %L)', :'BA', :'S3'), 'admin A cannot add academy B''s student to a batch');
select t.fails(format('insert into public.batches (academy_id, name) values (%L, %L)', :'AC_B', 'Sneaky'), 'admin A cannot create a batch in academy B');
reset role;

select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
insert into public.batches (academy_id, name) values (:'AC_B', 'Bravo 1');
select id as "BB" from public.batches where name = 'Bravo 1' \gset
insert into public.batch_students (batch_id, student_id) values (:'BB', :'S3');
insert into public.batch_mentors (batch_id, mentor_id) values (:'BB', :'MENT_B');
select t.eq((select count(*) from public.batches where academy_id = :'AC_A'), 0, 'admin B sees none of academy A''s batches');
reset role;

select t.eq(t.n(:'S1', 'batch_assigned'), 1, 'notify: S1 added to batch');
select t.eq(t.n(:'MENT_A', 'batch_assigned'), 1, 'notify: mentor A assigned to batch');

-- ---------- 3. Mentor A schedules sessions ----------
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
insert into public.sessions (batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_url)
  values (:'BA', :'MENT_A', :'MENT_A', 'GD practice', now() + interval '1 day', now() + interval '1 day 1 hour', 'online', 'https://meet.example.com/a');
select id as "SES_WHOLE" from public.sessions where title = 'GD practice' \gset
update public.sessions set title = 'GD practice (edited)' where id = :'SES_WHOLE';
select t.fails(format('insert into public.sessions (batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_url) values (%L, %L, %L, %L, now() + interval ''2 days'', now() + interval ''2 days 1 hour'', ''online'', ''https://meet.example.com/b'')', :'BB', :'MENT_A', :'MENT_A', 'Not my batch'), 'mentor A cannot schedule for academy B''s batch');
select t.fails(format('insert into public.sessions (batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_url) values (%L, %L, %L, %L, now() + interval ''1 day 30 minutes'', now() + interval ''1 day 2 hours'', ''online'', ''https://meet.example.com/c'')', :'BA', :'MENT_A', :'MENT_A', 'Overlap'), 'double-booking refused');

insert into public.sessions (batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_url, for_whole_batch)
  values (:'BA', :'MENT_A', :'MENT_A', 'One-to-one', now() + interval '3 days', now() + interval '3 days 1 hour', 'online', 'https://meet.example.com/d', false);
select id as "SES_ONE" from public.sessions where title = 'One-to-one' \gset
insert into public.session_participants (session_id, student_id) values (:'SES_ONE', :'S1');
select t.fails(format('insert into public.session_participants (session_id, student_id) values (%L, %L)', :'SES_ONE', :'S3'), 'participant must be in the batch');
update public.sessions set status = 'cancelled', cancel_reason = 'Mentor unwell' where id = :'SES_ONE';

-- a session that already happened, for attendance
insert into public.sessions (batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_url)
  values (:'BA', :'MENT_A', :'MENT_A', 'Lecturette drill', now() - interval '2 hours', now() - interval '1 hour', 'online', 'https://meet.example.com/e');
select id as "SES_PAST" from public.sessions where title = 'Lecturette drill' \gset
insert into public.session_attendance (session_id, student_id, status, marked_by) values (:'SES_PAST', :'S1', 'present', :'MENT_A'), (:'SES_PAST', :'S2', 'absent', :'MENT_A');
select t.fails(format('insert into public.session_attendance (session_id, student_id, status, marked_by) values (%L, %L, ''present'', %L)', :'SES_WHOLE', :'S1', :'MENT_A'), 'attendance refused before the session starts');
select t.fails(format('insert into public.session_attendance (session_id, student_id, status, marked_by) values (%L, %L, ''present'', %L)', :'SES_PAST', :'S3', :'MENT_A'), 'attendance refused for a non-participant');
reset role;

select t.eq(t.n(:'S1', 'session_scheduled'), 2, 'notify: S1 told about whole-batch + one-to-one (edit not repeated, past session not announced)');
select t.eq(t.n(:'S2', 'session_scheduled'), 1, 'notify: S2 told only about the whole-batch session');
select t.eq(t.n(:'S3', 'session_scheduled'), 0, 'notify: academy B student told nothing');
select t.eq(t.n(:'S1', 'session_cancelled'), 1, 'notify: S1 told about cancellation');
select t.eq(t.n(:'S2', 'session_cancelled'), 0, 'notify: S2 (not a participant) not told');
select t.eq(t.n(:'ADMIN_A', 'session_cancelled'), 1, 'notify: academy A admin told about cancellation');
select t.eq(t.n(:'ADMIN_B', 'session_cancelled'), 0, 'notify: academy B admin not told');

-- ---------- 4. Assessment: open, submit, review ----------
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
insert into public.assessments (batch_id, mentor_id, title, category, questions, max_score, status)
  values (:'BA', :'MENT_A', 'GTO planning', 'gto', '[{"id":"q1","prompt":"Plan the obstacle run."}]', 10, 'draft');
select id as "ASM" from public.assessments where title = 'GTO planning' \gset
update public.assessments set status = 'published' where id = :'ASM';
update public.assessments set status = 'closed' where id = :'ASM';
update public.assessments set status = 'published' where id = :'ASM';
reset role;
select t.eq(t.n(:'S1', 'assessment_published'), 1, 'notify: S1 told once (re-open not repeated)');
select t.eq(t.n(:'S3', 'assessment_published'), 0, 'notify: academy B student not told');

select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select t.eq((select count(*) from public.assessments where id = :'ASM'), 0, 'S3 cannot see academy A''s assessment');
select t.fails(format('insert into public.assessment_attempts (assessment_id, student_id, answers, status) values (%L, %L, ''[]'', ''submitted'')', :'ASM', :'S3'), 'S3 cannot answer another batch''s assessment');
reset role;

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
insert into public.assessment_attempts (assessment_id, student_id, answers, status) values (:'ASM', :'S1', '[{"questionId":"q1","text":"Split into two teams..."}]', 'submitted');
select id as "ATT" from public.assessment_attempts where student_id = :'S1' \gset
select t.eq(t.affected(format('update public.assessment_attempts set answers = ''[]'' where id = %L', :'ATT')), 0, 'submitted attempt is locked for the student');
reset role;
select t.eq(t.n(:'MENT_A', 'submission_received'), 1, 'notify: mentor A told about the submission');

select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.assessment_attempts), 0, 'mentor B sees no academy A submissions');
select t.fails(format('insert into public.feedback (attempt_id, mentor_id, score, status) values (%L, %L, 1, ''in_review'')', :'ATT', :'MENT_B'), 'mentor B cannot review academy A work');
reset role;

select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
insert into public.feedback (attempt_id, mentor_id, score, strengths, improvement_areas, status) values (:'ATT', :'MENT_A', 6, 'Clear roles', 'Use the helper rope', 'in_review');
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.feedback), 0, 'student cannot see a draft review');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.fails(format('update public.feedback set score = 7, status = ''reviewed'' where attempt_id = %L', :'ATT'), 'a review needs at least one dimension rating to be submitted');
select t.fails(format('update public.feedback set dimensions = ''[{"dimension":"gto","rating":"great","evidence":"Assigned roles","recommendation":"Plan aloud"}]'' where attempt_id = %L', :'ATT'), 'a rating must be one of the three levels');
select t.fails(format('update public.feedback set dimensions = ''[{"dimension":"gto","rating":"strong","evidence":"Assigned roles","recommendation":"Plan aloud"},{"dimension":"gto","rating":"developing","evidence":"Again","recommendation":"Again"}]'' where attempt_id = %L', :'ATT'), 'each dimension is rated once');
select t.fails(format('update public.feedback set dimensions = ''[{"dimension":"gto","rating":"strong","evidence":"","recommendation":"Plan aloud"}]'' where attempt_id = %L', :'ATT'), 'a rating needs its evidence');
update public.feedback set score = 7, status = 'reviewed', dimensions = '[{"dimension":"gto","rating":"developing","evidence":"Assigned clear roles but missed the helper rope","recommendation":"Inventory the material before planning"},{"dimension":"communication","rating":"strong","evidence":"Explained the plan in order","recommendation":"Keep summarising before acting"}]' where attempt_id = :'ATT';
select t.eq(t.affected(format('update public.feedback set score = 10 where attempt_id = %L', :'ATT')), 0, 'reviewed feedback is locked (update matches nothing)');
select t.eq((select score::bigint from public.feedback where attempt_id = :'ATT'), 7, 'reviewed score unchanged');
reset role;
select t.eq(t.n(:'S1', 'feedback_reviewed'), 1, 'notify: S1 told feedback is ready');

-- ---------- 5. Progress views at each scope ----------
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
insert into public.content_progress (content_id, student_id) values (:'CONTENT', :'S1');
select t.fails(format('insert into public.content_progress (content_id, student_id) values (%L, %L)', :'CONTENT', :'S2'), 'S1 cannot mark reading for S2');
select t.eq((select reviewed_count from public.student_progress where student_id = :'S1'), 1, 'S1 progress: 1 reviewed');
select t.eq((select avg_score_pct::bigint from public.student_progress where student_id = :'S1'), 70, 'S1 progress: average 70%');
select t.eq((select sessions_present from public.student_progress where student_id = :'S1'), 1, 'S1 progress: 1 present');
select t.eq((select content_completed from public.student_progress where student_id = :'S1'), 1, 'S1 progress: 1 Library item read');
reset role;

select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from public.student_scores where student_id = :'S1'), 0, 'S2 cannot see S1''s scores');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.student_scores where student_id = :'S1'), 1, 'mentor A sees their mentee''s score');
select t.eq((select sessions_absent from public.student_progress where student_id = :'S2'), 1, 'mentor A sees S2 attendance');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq((select count(*) from public.student_scores where student_id = :'S1'), 1, 'admin A sees academy A scores');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select t.eq((select count(*) from public.student_scores), 0, 'admin B sees no academy A scores');
select t.eq((select count(*) from public.sessions where academy_id = :'AC_A'), 0, 'admin B sees no academy A sessions');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.student_progress where student_id in (:'S1', :'S2') and reviewed_count > 0), 0, 'mentor B sees no academy A progress');
reset role;

-- ---------- 6. Content request: new, then quoted ----------
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
insert into public.content_requests (mentor_id, academy_id, title, details, category, type) values (:'MENT_A', :'AC_A', 'SRT practice pack', 'Twenty situations with model answers.', 'psychology', 'practice_exercise');
select id as "REQ" from public.content_requests \gset
reset role;
select t.eq(t.n(:'SUPER', 'content_request_new'), 1, 'notify: super admin told about the request');
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
update public.content_requests set status = 'quoted', quoted_fee_inr = 1500, quoted_at = now() where id = :'REQ';
reset role;
select t.eq(t.n(:'MENT_A', 'content_request_update'), 1, 'notify: mentor told the request was quoted');

-- ---------- 7. Notifications are private ----------
select id as "N_S1" from public.notifications where recipient_id = :'S1' limit 1 \gset
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from public.notifications where recipient_id = :'S1'), 0, 'S2 cannot read S1''s notifications');
select t.eq(t.affected(format('update public.notifications set read_at = now() where id = %L', :'N_S1')), 0, 'S2 cannot mark S1''s notification read');
select t.fails(format('insert into public.notifications (recipient_id, kind, title) values (%L, ''batch_assigned'', ''Fake'')', :'S1'), 'clients cannot create notifications');
select t.fails(format('select public.notify(%L, ''batch_assigned'', ''Fake'', null, null, null)', :'S1'), 'clients cannot call notify()');
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails(format('update public.notifications set title = ''Changed'' where id = %L', :'N_S1'), 'recipient cannot change the title');
select t.eq(t.affected(format('update public.notifications set read_at = now() where id = %L', :'N_S1')), 1, 'recipient can mark their own read');
reset role;

-- ---------- 8. Platform analytics ----------
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.fails('select public.platform_analytics(now() - interval ''30 days'')', 'academy admin cannot call platform analytics');
reset role;
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select public.platform_analytics(now() - interval '30 days') as "PA" \gset
select t.eq(((:'PA')::jsonb #>> '{totals,academies}')::bigint, 2, 'analytics: 2 academies');
select t.eq(((:'PA')::jsonb #>> '{totals,students}')::bigint, 4, 'analytics: 4 students (incl. the self-signup)');
select t.eq(((:'PA')::jsonb #>> '{activity,reviews}')::bigint, 1, 'analytics: 1 review');
select t.eq(((:'PA')::jsonb #>> '{activity,avgScorePct}')::numeric::bigint, 70, 'analytics: average 70%');
select t.eq(((:'PA')::jsonb #>> '{activity,attendancePct}')::numeric::bigint, 50, 'analytics: attendance 50%');
select t.eq(((:'PA')::jsonb #>> '{activity,sessionsHeld}')::bigint, 1, 'analytics: 1 session held');
select t.eq(jsonb_array_length((:'PA')::jsonb -> 'monthly'), 6, 'analytics: six months');
reset role;

-- ---------- 9. Practice banks and saved practice (0014) ----------
select id as "TAT1" from public.practice_items where bank_slug = 'tat' and key = 'tat-1' \gset
select id as "OIRT1" from public.practice_items where bank_slug = 'oir-verbal-test' and key = 'oir-t-1' \gset
select correct_option_id as "OIRT1_OK" from public.practice_items where id = :'OIRT1' \gset
select id as "OIRT2" from public.practice_items where bank_slug = 'oir-verbal-test' and key = 'oir-t-2' \gset
select t.eq((select count(*) from public.practice_items where bank_slug in ('tat', 'wat', 'srt', 'sdt', 'oir-verbal-practice', 'oir-verbal-test', 'oir-nonverbal-practice', 'oir-nonverbal-test', 'ppdt', 'interview', 'conference')), 311, 'seed: the 11 original banks hold 209 questions plus 102 added by 0045');
select t.eq((select count(*) from public.practice_items where bank_slug = 'lecturette' and key ~ '^lec-[emh]-'), 40, 'seed: 40 Lecturette topics across three levels (24 + 16 from 0045)');
select t.eq((select count(*) from public.practice_items where bank_slug = 'gpe' and prompt ~ 'Write your plan'), 8, 'seed: 8 Group Planning Exercise scenarios (6 + 2 from 0045)');
select t.eq((select count(*) from public.practice_items where bank_slug like 'diagnostic-%'), 12, 'seed: 12 diagnostic questions (8 multiple choice, 4 written)');

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.practice_items where bank_slug = 'tat'), 13, 'student reads the TAT bank');
select t.fails(format('insert into public.practice_items (bank_slug, prompt, created_by) values (%L, %L, %L)', 'tat', 'Mine', :'S1'), 'student cannot add bank questions');
insert into public.practice_answers (student_id, item_id, answer_text, done) values (:'S1', :'TAT1', 'A determined young officer...', true);
select t.fails(format('insert into public.practice_answers (student_id, item_id, answer_text) values (%L, %L, %L)', :'S2', :'TAT1', 'x'), 'student cannot save answers for another student');
insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers)
  values (:'S1', 'oir-verbal-test', 'test', 'run-0000000001', json_build_array(json_build_object('itemId', :'OIRT1', 'optionId', :'OIRT1_OK'), json_build_object('itemId', :'OIRT2', 'optionId', 'wrong'))::jsonb);
select t.eq((select correct from public.practice_attempts where client_key = 'run-0000000001'), 1, 'MCQ test scored by the database: 1 of 2');
select t.fails(format('insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers) values (%L, %L, %L, %L, %L)', :'S1', 'oir-verbal-test', 'test', 'run-0000000001', '[]'), 'a repeated submit (same client key) is refused');
select t.fails(format('insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers) values (%L, %L, %L, %L, %L::jsonb)', :'S1', 'tat', 'test', 'run-0000000002', json_build_array(json_build_object('itemId', :'OIRT1'))), 'an answer for another bank''s question is refused');
select t.fails(format('insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers) values (%L, %L, %L, %L, %L)', :'S1', 'interview', 'test', 'run-0000000003', '[{"prompt":"About Pune?","response":"Home"}]'), 'own (PIQ) questions only in mock runs');
insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers) values (:'S1', 'interview', 'mock', 'run-0000000004', '[{"prompt":"About Pune?","response":"Home"}]');
select t.eq(t.affected(format('update public.practice_attempts set self_review = %L where client_key = %L', '{"own-1":["Honest"]}', 'run-0000000004')), 1, 'student ticks self-review on their mock run');
select t.fails(format('update public.practice_attempts set answers = %L where client_key = %L', '[]', 'run-0000000004'), 'submitted answers can''t be changed');
reset role;

select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from public.practice_answers where student_id = :'S1'), 0, 'S2 cannot read S1''s practice');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.practice_answers where student_id = :'S1'), 1, 'mentor A reads their mentee''s practice answers');
select t.eq((select count(*) from public.practice_attempts where student_id = :'S1'), 2, 'mentor A sees their mentee''s tests and mock runs');
select t.fails(format('insert into public.practice_answers (student_id, item_id, answer_text) values (%L, %L, %L)', :'MENT_A', :'TAT1', 'x'), 'a mentor cannot save practice answers');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.practice_answers where student_id = :'S1'), 0, 'mentor B cannot read academy A practice');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq((select count(*) from public.practice_answers where student_id = :'S1'), 0, 'academy admin cannot read answer text');
select t.eq((select practice_done from public.student_progress where student_id = :'S1'), 1, 'academy admin sees the practice count');
select t.eq((select practice_tests from public.student_progress where student_id = :'S1'), 2, 'academy admin sees the test count');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select t.eq((select count(*) from public.practice_stats(:'S1') where practice_done is not null), 0, 'admin B gets no counts for academy A''s student');
reset role;

select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
insert into public.practice_items (bank_slug, key, prompt, created_by) values ('tat', 'tat-new', 'A new scene.', :'SUPER');
select t.eq((select position from public.practice_items where key = 'tat-new'), 14, 'new question goes to the end of the bank');
select t.fails(format('insert into public.practice_items (bank_slug, prompt, options, correct_option_id, created_by) values (%L, %L, %L, %L, %L)', 'oir-verbal-test', 'Q?', '[{"id":"a","label":"A"}]', 'a', :'SUPER'), 'an MCQ needs at least two options');
select public.practice_move_item(:'TAT1', 1);
select t.eq((select position from public.practice_items where id = :'TAT1'), 2, 'reorder swaps with the next question');
update public.practice_items set active = false where id = :'TAT1';
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.practice_items where id = :'TAT1'), 0, 'a hidden question disappears for students');
select t.eq((select count(*) from public.practice_answers where item_id = :'TAT1'), 1, '...and their saved answer is kept');
select t.fails('select public.practice_move_item(gen_random_uuid(), 1)', 'only a super admin can reorder');
reset role;

-- ---------- 10. AI jobs and evaluations (0017) ----------
select public.enqueue_ai_evaluation('practice_attempt', gen_random_uuid(), :'S1', 'general-response', 1, '{"items":[{"prompt":"Q","response":"My answer"}]}') as "AIJOB" \gset
select id as "AIJOB2" from public.ai_claim_jobs('w-check', 1) \gset
select public.ai_complete_job(:'AIJOB2', 'w-check', 'claude-opus-5-5',
  '[{"dimension":"relevance","rating":"strong","confidence":"high","evidence":["My answer"],"note":"ok"}]',
  '{"observation":"o","evidence":"e","impact":"i","improvement_action":"a","recommended_practice":"p"}', 'high');
select t.eq((select count(*) from public.ai_evaluations where job_id = :'AIJOB'), 1, 'worker stores an evaluation for the claimed job');

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.ai_evaluations where student_id = :'S1'), 1, 'student reads their own AI evaluation');
select t.eq((select count(*) from public.ai_jobs where student_id = :'S1'), 1, 'student sees their job status');
select t.fails(format('insert into public.ai_evaluations (job_id, subject_type, subject_id, student_id, rubric_id, rubric_version, model, dimensions, feedback, overall_confidence) values (%L, %L, gen_random_uuid(), %L, %L, 1, %L, %L, %L, %L)', :'AIJOB', 'x_x', :'S1', 'general-response', 'm', '[{}]', '{"observation":"o","evidence":"e","impact":"i","improvement_action":"a","recommended_practice":"p"}', 'high'), 'students cannot write AI evaluations');
select t.fails(format('select public.enqueue_ai_evaluation(%L, gen_random_uuid(), %L, %L, 1, %L)', 'practice_attempt', :'S1', 'general-response', '{"items":[]}'), 'clients cannot enqueue AI jobs');
select t.fails('select * from public.ai_claim_jobs(''me'', 1)', 'clients cannot claim AI jobs');
select t.eq((select count(*) from public.ai_usage), 0, 'students cannot read AI cost data');
reset role;
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from public.ai_evaluations where student_id = :'S1'), 0, 'another student cannot read it');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.ai_evaluations where student_id = :'S1'), 1, 'their mentor reads it');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.ai_evaluations where student_id = :'S1'), 0, 'another academy''s mentor cannot');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq((select count(*) from public.ai_evaluations where student_id = :'S1'), 0, 'academy admin cannot read AI feedback text');
reset role;
select t.fails(format('insert into public.ai_evaluations (job_id, subject_type, subject_id, student_id, rubric_id, rubric_version, model, label, dimensions, feedback, overall_confidence) values (gen_random_uuid(), %L, gen_random_uuid(), %L, %L, 1, %L, %L, %L, %L, %L)', 'x_x', :'S1', 'r', 'm', 'Official SSB score', '[{}]', '{"observation":"o","evidence":"e","impact":"i","improvement_action":"a","recommended_practice":"p"}', 'high'), 'every evaluation must carry the AI practice label');

-- ---------- 11. Psychology AI feedback (0018) ----------
select id as "TAT2" from public.practice_items where bank_slug = 'tat' and key = 'tat-2' \gset
select id as "WAT1" from public.practice_items where bank_slug = 'wat' and key = 'wat-1' \gset
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers)
  values (:'S1', 'tat', 'test', 'psy-0000000001', json_build_array(json_build_object('itemId', :'TAT2', 'response', 'Ravi calls a meeting and plans the relief work.'))::jsonb);
select id as "PSY_ATT" from public.practice_attempts where client_key = 'psy-0000000001' \gset
insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers)
  values (:'S1', 'wat', 'test', 'psy-0000000002', json_build_array(json_build_object('itemId', :'WAT1', 'response', '   '))::jsonb);
reset role;
select t.eq((select count(*) from public.ai_jobs where subject_id = :'PSY_ATT' and rubric_id = 'psychology-tat' and rubric_version = 1), 1, 'submitting a TAT test queues one AI evaluation');
select t.eq((select count(*) from public.ai_jobs where subject_id = :'PSY_ATT' and input->'items'->0->>'response' = 'Ravi calls a meeting and plans the relief work.' and input->'items'->0->>'prompt' <> ''), 1, '...with the question and answer snapshotted');
select t.eq((select count(*) from public.ai_jobs j join public.practice_attempts a on a.id = j.subject_id where a.client_key = 'psy-0000000002'), 0, 'a test with nothing written is not queued');
select t.eq((select count(*) from public.ai_jobs j join public.practice_attempts a on a.id = j.subject_id where a.client_key in ('run-0000000001', 'run-0000000004')), 0, 'OIR tests and mock interviews are not queued for psychology feedback');

select id as "PSYJOB" from public.ai_claim_jobs('w-psy', 5) where subject_id = :'PSY_ATT' \gset
select public.ai_complete_job(:'PSYJOB', 'w-psy', 'claude-opus-5-5',
  '[{"dimension":"action","name":"Action toward the goal","rating":"strong","confidence":"medium","evidence":["plans the relief work"],"note":"The character acts."}]',
  '{"observation":"o","evidence":"e","impact":"i","improvement_action":"a","recommended_practice":"p"}', 'medium');
select t.eq(t.n(:'S1', 'ai_feedback_ready'), 1, 'notify: student told their practice feedback is ready');
select t.eq((select count(*) from public.notifications where recipient_id = :'S1' and kind = 'ai_feedback_ready' and href = '/student/practice/psychology/results/' || :'PSY_ATT'), 1, '...linking to the results page');

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails('select public.set_practice_bank_timing(''srt'', ''{"mode":"budget","totalSeconds":1200}'')', 'a student cannot change timers');
reset role;
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select public.set_practice_bank_timing('srt', '{"mode":"budget","totalSeconds":1200}');
select t.eq((select (timing->>'totalSeconds')::bigint from public.practice_banks where slug = 'srt'), 1200, 'super admin sets the SRT timer');
select t.fails('select public.set_practice_bank_timing(''wat'', ''{"mode":"carousel","responseSeconds":1}'')', 'an out-of-range timer is refused');
reset role;

-- ---------- 12. AI interview (0019) ----------
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.start_interview_session('topic', 'hobbies', '{}') as "INT_S" \gset
select t.eq((select count(*) from public.interview_turns where session_id = :'INT_S' and seq = 1 and question = 'What do you do in your free time, and how did you get into it?'), 1, 'a topic interview opens with that topic''s question');
select id as "INT_T1" from public.interview_turns where session_id = :'INT_S' and seq = 1 \gset
select t.fails('select public.start_interview_session(''topic'', null, ''{}'')', 'a topic interview needs a topic');
select public.answer_interview_turn(:'INT_T1', 'I play hockey; I started at school.');
select t.fails(format('select public.answer_interview_turn(%L, %L)', :'INT_T1', 'again'), 'a question can be answered only once');
reset role;
select t.eq((select count(*) from public.ai_jobs where kind = 'interview_question' and subject_id = :'INT_T1'), 1, 'answering queues the next AI question');

select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from public.interview_turns where session_id = :'INT_S'), 0, 'another student cannot read the interview');
select t.fails(format('select public.skip_interview_wait(%L)', :'INT_S'), 'another student cannot change it');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.interview_turns where session_id = :'INT_S'), 1, 'their mentor reads the interview');
select t.fails('select public.start_interview_session(''mock'', null, ''{}'')', 'a mentor cannot start a student interview');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.interview_sessions where id = :'INT_S'), 0, 'another academy''s mentor cannot');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq((select count(*) from public.interview_turns where session_id = :'INT_S'), 0, 'the academy admin cannot read interview answers');
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails(format('select public.interview_append_question(%L, %L, ''new_topic'', null)', :'INT_S', 'Any question?'), 'students cannot write questions themselves');
select t.fails(format('update public.interview_turns set answer = %L where id = %L', 'changed', :'INT_T1'), 'answers cannot be edited afterwards');
select public.skip_interview_wait(:'INT_S');
select t.eq((select count(*) from public.interview_turns where session_id = :'INT_S' and seq = 2 and kind = 'bank'), 1, 'skipping the wait continues from the question bank');
reset role;

-- ---------- 13. Readiness signals (0020) ----------
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.readiness_signals(:'S1') as "RS" \gset
select t.eq(((:'RS')::jsonb -> 'mentor' -> 0 ->> 'n')::bigint, 1, 'readiness: the student''s mentor review is counted');
select t.eq(((:'RS')::jsonb -> 'mentor' -> 0 ->> 'avg_pct')::numeric::bigint, 70, '...with its average');
select t.eq((select count(*) from jsonb_array_elements((:'RS')::jsonb -> 'ai') x where x->>'rubric_id' = 'psychology-tat'), 1, 'readiness: AI practice feedback ratings are counted');
select t.eq((case when ((:'RS')::jsonb ->> 'active_days_28')::int >= 1 then 1 else 0 end), 1, 'readiness: active days are counted');
select t.eq((case when (:'RS')::jsonb::text ~ '(Ravi calls|plans the relief|My answer)' then 1 else 0 end), 0, 'readiness signals contain no answer or feedback text');
select t.fails(format('select public.readiness_signals(%L)', :'S2'), 'a student cannot read another student''s signals');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from (select public.readiness_signals(:'S1')) x), 1, 'their mentor reads the signals');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq((select count(*) from (select public.readiness_signals(:'S1')) x), 1, 'their academy admin reads the signals (states only in the app)');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.fails(format('select public.readiness_signals(%L)', :'S1'), 'another academy''s mentor cannot');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select t.fails(format('select public.readiness_signals(%L)', :'S1'), 'another academy''s admin cannot');
reset role;

-- ---------- 14. Preferences and diagnostic (0021) ----------
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select public.save_student_preferences('cds', current_date + 60, 'in_progress', 'en', 60, 'Clear the SSB');
select t.fails('select public.save_student_preferences(''cds'', current_date - 1, ''in_progress'', ''en'', 60, null)', 'a target date in the past is refused');
select t.fails('select public.save_student_preferences(''army'', null, ''in_progress'', ''en'', 60, null)', 'an unknown entry scheme is refused');
select public.submit_diagnostic('[{"key":"dk-1","optionId":"dk-1-a"},{"key":"dk-2","optionId":"dk-2-a"},{"key":"dr-1","optionId":"dr-1-c"},{"key":"dw-sit-1","response":"I give first aid and send two people for help."}]') as "DIAG1" \gset
select t.fails('select public.submit_diagnostic(''[]'')', 'the diagnostic can be retaken only once a week');
select t.fails(format('update public.diagnostic_attempts set kind = ''reassessment'' where id = %L', :'DIAG1'), 'the baseline can never be changed');
reset role;
select t.eq((select count(*) from public.student_profiles where user_id = :'S2' and entry_scheme = 'cds' and daily_study_minutes = 60 and onboarded_at is not null), 1, 'onboarding preferences are saved to the account');
select t.eq((select count(*) from public.diagnostic_attempts where id = :'DIAG1' and kind = 'baseline'), 1, 'the first diagnostic is the baseline');
select t.eq((select (sections->'knowledge'->>'correct')::bigint from public.diagnostic_attempts where id = :'DIAG1'), 1, 'knowledge is scored by the database (1 of 4)');
select t.eq((select (sections->'reasoning'->>'correct')::bigint from public.diagnostic_attempts where id = :'DIAG1'), 1, 'reasoning is scored by the database (1 of 4)');
select t.eq((select count(*) from public.ai_jobs where subject_type = 'diagnostic_attempt' and subject_id = :'DIAG1' and rubric_id = 'diagnostic'), 1, 'the written part is queued for AI feedback');
update public.diagnostic_attempts set submitted_at = now() - interval '8 days' where id = :'DIAG1';
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select public.submit_diagnostic('[{"key":"dk-1","optionId":"dk-1-a"}]') as "DIAG2" \gset
reset role;
select t.eq((select count(*) from public.diagnostic_attempts where id = :'DIAG2' and kind = 'reassessment'), 1, 'later attempts are re-assessments, kept separately');
select t.eq((select count(*) from public.ai_jobs where subject_id = :'DIAG2'), 0, 'a re-assessment with nothing written is not queued');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.diagnostic_attempts where student_id = :'S2'), 0, 'another student cannot read the diagnostic');
select t.eq((select count(*) from public.student_profiles where user_id = :'S2'), 0, '...or the preferences');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.diagnostic_attempts where student_id = :'S2'), 2, 'their mentor reads the diagnostic');
select t.eq((select count(*) from public.student_profiles where user_id = :'S2'), 1, 'their mentor reads the preferences');
select t.fails('select public.submit_diagnostic(''[]'')', 'a mentor cannot take a student diagnostic');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.diagnostic_attempts where student_id = :'S2'), 0, 'another academy''s mentor cannot');
reset role;
-- ---------- 15. Live meetings (0022, 0023): roles, academy isolation, daily cap ----------
-- t.ist(days ahead, 'HH:MM') = that IST wall-clock time; t.fails_with checks the SQLSTATE.
create function t.ist(d int, hm text) returns timestamptz language sql stable as $$
  select ((current_date + d)::timestamp + hm::time) at time zone 'Asia/Kolkata' $$;
create function t.fails_with(stmt text, state text, label text) returns void language plpgsql as $$
begin
  begin
    execute stmt;
  exception when others then
    if sqlstate <> state then raise exception 'FAIL %: expected %, got % (%)', label, state, sqlstate, sqlerrm; end if;
    raise notice 'pass  % (refused: %)', label, sqlerrm;
    return;
  end;
  raise exception 'FAIL %: statement was allowed', label;
end $$;
grant execute on all functions in schema t to authenticated, service_role;
grant usage on schema t to service_role;
-- as postgres: count rows regardless of RLS
create function t.cnt(q text) returns bigint language plpgsql security definer as $$
declare n bigint; begin execute q into n; return n; end $$;
grant execute on function t.cnt(text) to authenticated, service_role;

-- Admin A schedules on behalf of mentor A (host); the cap is mentor A's.
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select public.admin_schedule_live_meeting('batch', :'BA', null, :'MENT_A', 'Admin batch call', null, t.ist(20, '10:00'), t.ist(20, '11:00')) as "M1" \gset
select public.admin_schedule_live_meeting('one_to_one', null, :'S1', :'MENT_A', 'Admin 1:1', null, t.ist(20, '12:00'), t.ist(20, '13:00')) as "M2" \gset
select t.eq((select count(*) from public.sessions where id in (:'M1', :'M2') and mentor_id = :'MENT_A' and created_by = :'ADMIN_A'), 2, 'admin A schedules batch + one-to-one, hosted by mentor A');
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, %L, null, %L, %L, null, t.ist(21, %L), t.ist(21, %L))', 'batch', :'BB', :'MENT_B', 'Cross academy', '10:00', '11:00'), 'MT003', 'admin A cannot schedule for academy B''s batch');
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, null, %L, %L, %L, null, t.ist(21, %L), t.ist(21, %L))', 'one_to_one', :'S3', :'MENT_A', 'Cross student', '10:00', '11:00'), 'MT003', 'admin A cannot pick academy B''s student');
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, %L, null, %L, %L, null, t.ist(21, %L), t.ist(21, %L))', 'batch', :'BA', :'MENT_B', 'Wrong host', '10:00', '11:00'), 'MT009', 'host must be a mentor of the batch');
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, %L, null, %L, %L, null, t.ist(20, %L), t.ist(20, %L))', 'batch', :'BA', :'MENT_A', 'Over cap', '15:00', '15:15'), 'MT001', 'admin booking hits mentor A''s 120-minute day');
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, %L, null, %L, %L, null, t.ist(22, %L), t.ist(22, %L))', 'batch', :'BA', :'MENT_A', 'Too long', '10:00', '12:30'), 'MT001', '150-minute meeting refused');
select t.eq(t.affected(format('update public.sessions set title = %L where id = %L', 'Hijack', :'M1')), 0, 'admin A cannot PATCH a session row directly');
select t.fails(format('insert into public.sessions (batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_kind, for_whole_batch) values (%L, %L, %L, %L, t.ist(23, %L), t.ist(23, %L), %L, %L, true)', :'BA', :'MENT_A', :'ADMIN_A', 'Direct insert', '10:00', '11:00', 'online', 'batch'), 'admin A cannot insert a session row directly');
select t.fails_with(format('select public.start_live_meeting(%L)', :'M1'), 'MT007', 'admin A cannot start before the room opens');
reset role;

select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.sessions where id in (:'M1', :'M2')), 2, 'mentor A sees meetings booked on their behalf');
select t.fails_with(format('select public.save_live_meeting(null, %L, %L, null, %L, null, t.ist(20, %L), t.ist(20, %L))', 'batch', :'BA', 'Mentor over cap', '16:00', '16:15'), 'MT001', 'mentor A''s own booking shares the same daily cap');
reset role;

select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select t.eq((select count(*) from public.sessions where id = :'M1'), 0, 'admin B cannot see academy A''s meeting');
select t.fails_with(format('select public.cancel_live_meeting(%L, %L)', :'M1', 'Not mine'), 'P0002', 'admin B cannot cancel it');
select t.fails_with(format('select public.start_live_meeting(%L)', :'M1'), 'P0002', 'admin B cannot start it');
select t.fails_with(format('select public.end_live_meeting(%L)', :'M1'), 'P0002', 'admin B cannot end it');
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, %L, null, %L, %L, null, t.ist(21, %L), t.ist(21, %L))', 'batch', :'BA', :'MENT_A', 'B into A', '10:00', '11:00'), 'MT003', 'admin B cannot schedule for academy A''s batch');
select t.eq((select count(*) from public.live_meeting_attendance where session_id = :'M1'), 0, 'admin B reads no attendance of academy A');
reset role;

select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.sessions where id = :'M1'), 0, 'mentor B cannot see academy A''s meeting');
select t.fails_with(format('select public.cancel_live_meeting(%L, %L)', :'M1', 'Not mine'), 'P0002', 'mentor B cannot cancel it');
reset role;

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.sessions where id in (:'M1', :'M2')), 2, 'S1 sees the batch meeting and their one-to-one');
select t.fails_with(format('select public.cancel_live_meeting(%L, %L)', :'M1', 'Student try'), 'P0002', 'a student cannot cancel');
select t.fails_with(format('select public.start_live_meeting(%L)', :'M1'), 'P0002', 'a student cannot start');
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, %L, null, %L, %L, null, t.ist(21, %L), t.ist(21, %L))', 'batch', :'BA', :'MENT_A', 'Student books', '10:00', '11:00'), '42501', 'a student cannot schedule');
reset role;
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from public.sessions where id in (:'M1', :'M2')), 1, 'S2 sees the batch meeting, not S1''s one-to-one');
reset role;
select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select t.eq((select count(*) from public.sessions where id in (:'M1', :'M2')), 0, 'academy B''s student sees neither');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, %L, null, %L, %L, null, t.ist(21, %L), t.ist(21, %L))', 'batch', :'BA', :'MENT_A', 'Mentor uses admin path', '10:00', '11:00'), '42501', 'a mentor cannot use the admin scheduling path');
reset role;

-- Admin A cancels the one-to-one: the mentor's day frees up again.
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select public.cancel_live_meeting(:'M2', 'Student travelling');
select t.eq(t.cnt(format('select count(*) from public.sessions where id = %L and status = %L and cancelled_by = %L and cancelled_at is not null', :'M2', 'cancelled', :'ADMIN_A')), 1, 'admin A cancels; server records who and when');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from (select public.save_live_meeting(null, 'batch', :'BA', null, 'Freed slot', null, t.ist(20, '16:00'), t.ist(20, '16:30'))) x), 1, 'cancelled time no longer counts against mentor A');
reset role;

-- A meeting about to start: admin A starts and ends it; admin B can't.
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select public.admin_schedule_live_meeting('batch', :'BA', null, :'MENT_A', 'Starting soon', null, now() + interval '10 minutes', now() + interval '40 minutes') as "M3" \gset
select t.eq((select count(*) from (select public.start_live_meeting(:'M3')) x), 1, 'admin A starts within the 15-minute window');
select t.fails(format('select public.cancel_live_meeting(%L, %L)', :'M3', 'Too late'), 'a started meeting cannot be cancelled');
insert into public.live_meeting_removals (session_id, user_id, removed_by) values (:'M3', :'S2', :'ADMIN_A');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select t.fails(format('insert into public.live_meeting_removals (session_id, user_id, removed_by) values (%L, %L, %L)', :'M3', :'S1', :'ADMIN_B'), 'admin B cannot remove anyone from academy A''s meeting');
reset role;

-- Webhook writes: service role only; staff and the audience recorded, outsiders ignored.
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.fails(format('select public.record_live_meeting_event(%L, %L, %L, %L, now(), now())', :'M3', :'ADMIN_A', 'PA_x', 'participant_joined'), 'a signed-in user cannot write attendance');
reset role;
set role service_role;
select public.record_live_meeting_event(:'M3', :'ADMIN_A', 'PA_admin', 'participant_joined', now(), now());
select public.record_live_meeting_event(:'M3', :'S1', 'PA_s1', 'participant_joined', now(), now());
select public.record_live_meeting_event(:'M3', :'MENT_B', 'PA_mb', 'participant_joined', now(), now());
select public.record_live_meeting_event(:'M3', :'S3', 'PA_s3', 'participant_joined', now(), now());
reset role;
select t.eq(t.cnt(format('select count(*) from public.live_meeting_attendance where session_id = %L', :'M3')), 2, 'webhook: academy A admin + S1 recorded, academy B mentor/student ignored');

select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq((select count(*) from public.live_meeting_attendance where session_id = :'M3'), 2, 'admin A reads its attendance');
select t.eq((select count(*) from (select public.end_live_meeting(:'M3')) x), 1, 'admin A ends it');
select t.eq((select count(*) from public.sessions where id = :'M3' and status = 'completed' and actual_ended_at is not null), 1, 'ended: completed with a server end time');
reset role;

-- Batch limit: 101 enrolled students → batch meetings refused (MT002).
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  select gen_random_uuid(), format('big%s@x.test', g), json_build_object('role','student','academy_id',:'AC_A')::jsonb, '{"full_name":"Big"}'
  from generate_series(1, 101) g;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
insert into public.batches (academy_id, name) values (:'AC_A', 'Alpha big');
select id as "BIG" from public.batches where name = 'Alpha big' \gset
insert into public.batch_students (batch_id, student_id) select :'BIG', p.id from public.profiles p where p.email like 'big%@x.test';
insert into public.batch_mentors (batch_id, mentor_id) values (:'BIG', :'MENT_A');
select t.fails_with(format('select public.admin_schedule_live_meeting(%L, %L, null, %L, %L, null, t.ist(25, %L), t.ist(25, %L))', 'batch', :'BIG', :'MENT_A', 'Too big', '10:00', '11:00'), 'MT002', 'batch meeting refused for 101 enrolled students');
reset role;

-- ---------- 16. Connected-time attendance (75% rule), chat, enrollment (0025) ----------
\set MENT_C '00000000-0000-4000-8000-0000000000d0'
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  (:'MENT_C', 'mentc@x.test', json_build_object('role','mentor','academy_id',:'AC_A')::jsonb, '{"full_name":"Mentor C"}');
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data)
  select ('00000000-0000-4000-8000-0000000000e' || g)::uuid, format('att%s@x.test', g), json_build_object('role','student','academy_id',:'AC_A')::jsonb, json_build_object('full_name', 'Att ' || g)
  from generate_series(1, 9) g;
-- Adults with a date of birth on file: live meetings need consent status 'ok' (0049).
insert into public.student_consents (student_id, date_of_birth) select ('00000000-0000-4000-8000-0000000000e' || g)::uuid, '2000-01-01' from generate_series(1, 9) g;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
insert into public.batches (academy_id, name) values (:'AC_A', 'Alpha 75');
select id as "BC" from public.batches where name = 'Alpha 75' \gset
insert into public.batch_students (batch_id, student_id) select :'BC', ('00000000-0000-4000-8000-0000000000e' || g)::uuid from generate_series(1, 9) g;
insert into public.batch_mentors (batch_id, mentor_id) values (:'BC', :'MENT_C');
reset role;

-- A 60-minute meeting that started 70 minutes ago (test-only: the schedule
-- guard forbids past times, so it is switched off for this insert).
create table t.base as select date_trunc('second', now()) - interval '70 minutes' as t0;
create function t.m(n numeric) returns timestamptz language sql stable as $$ select t0 + make_interval(secs => n * 60) from t.base $$;
grant select on t.base to authenticated, service_role;
grant execute on function t.m(numeric) to authenticated, service_role;
\set M75 '00000000-0000-4000-8000-00000000f075'
alter table public.sessions disable trigger sessions_live_guard;
insert into public.sessions (id, batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_kind, for_whole_batch, actual_started_at)
  values (:'M75', :'BC', :'MENT_C', :'MENT_C', '75 rule', t.m(0), t.m(60), 'online', 'batch', true, t.m(-3));
alter table public.sessions enable trigger sessions_live_guard;

set role service_role;
-- e1: exactly 45:00 → present
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e1', 'e1a', 'participant_joined', t.m(0), t.m(0));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e1', 'e1a', 'participant_left', t.m(0), t.m(45));
-- e2: 44:59 → absent
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e2', 'e2a', 'participant_joined', t.m(0), t.m(0));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e2', 'e2a', 'participant_left', t.m(0), t.m(44 + 59/60.0));
-- e3: two visits 20 + 26 = 46 → present; every event delivered twice
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e3', 'e3a', 'participant_joined', t.m(0), t.m(0));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e3', 'e3a', 'participant_joined', t.m(0), t.m(0));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e3', 'e3a', 'participant_left', t.m(0), t.m(20));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e3', 'e3a', 'participant_left', t.m(0), t.m(20));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e3', 'e3b', 'participant_joined', t.m(30), t.m(30));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e3', 'e3b', 'participant_left', t.m(30), t.m(56));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e3', 'e3b', 'participant_left', t.m(30), t.m(56));
-- e4: two tabs overlapping 0–30 and 10–40 → union 40 (not 60) → absent
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e4', 'e4a', 'participant_joined', t.m(0), t.m(0));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e4', 'e4b', 'participant_joined', t.m(10), t.m(10));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e4', 'e4a', 'participant_left', t.m(0), t.m(30));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e4', 'e4b', 'participant_left', t.m(10), t.m(40));
-- e5: leave arrives BEFORE its join (out of order): 5–55 = 50 → present
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e5', 'e5a', 'participant_left', t.m(5), t.m(55));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e5', 'e5a', 'participant_joined', t.m(5), t.m(5));
-- e6: joined 20 min early, left at 40 → only 0–40 counts → absent
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e6', 'e6a', 'participant_joined', t.m(-20), t.m(-20));
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e6', 'e6a', 'participant_left', t.m(-20), t.m(40));
-- e7: late join at 20, browser closed, no leave event → clipped at the end: 40 → absent
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e7', 'e7a', 'participant_joined', t.m(20), t.m(20));
-- e8: joined at 10, no leave event, stayed to the end → 50 → present
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e8', 'e8a', 'participant_joined', t.m(10), t.m(10));
-- e9: never joined → absent (0). An outsider's event is ignored.
select public.record_live_meeting_event(:'M75', :'S3', 'sx', 'participant_joined', t.m(0), t.m(0));
reset role;

select t.eq(t.cnt(format('select count(*) from public.session_attendance where session_id = %L', :'M75')), 0, 'nobody is marked while the meeting is still in progress');
select t.eq(t.cnt(format('select count(*) from public.live_meeting_attendance where session_id = %L and user_id = %L', :'M75', :'S3')), 0, 'an outsider''s webhook event is ignored');

-- The mentor marks e2 present by hand before the end: kept, seconds still recorded.
select set_config('request.jwt.claim.sub', :'MENT_C', false); set role authenticated;
insert into public.session_attendance (session_id, student_id, status, marked_by) values (:'M75', '00000000-0000-4000-8000-0000000000e2', 'present', :'MENT_C');
select t.fails(format('update public.sessions set attendance_finalized_at = now() where id = %L', :'M75'), 'a client cannot mark attendance as finalized');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', false); set role authenticated;
select t.fails(format('select public.record_live_meeting_event(%L, %L, %L, %L, now(), now())', :'M75', '00000000-0000-4000-8000-0000000000e2', 'fake', 'participant_joined'), 'a student cannot submit their own attendance events');
select t.eq(t.affected(format('update public.session_attendance set connected_seconds = 9999, status = %L where session_id = %L', 'present', :'M75')), 0, 'a student cannot change attendance or durations');
select t.fails('select public.finish_overdue_live_meetings()', 'a signed-in user cannot run the end-of-meeting sweep');
reset role;

-- The scheduled end passed with nobody ending it: the server sweep finishes it.
set role service_role;
select t.eq((select count(*) from public.finish_overdue_live_meetings() x where x = :'M75'::uuid), 1, 'the sweep completes the overdue meeting');
reset role;
select t.eq(t.cnt(format('select count(*) from public.sessions where id = %L and status = %L and actual_ended_at = ends_at and attendance_finalized_at is not null', :'M75', 'completed')), 1, '...ending it at the scheduled end, attendance finalized');
create function t.att(n int) returns text language sql security definer as $$
  select status::text || ':' || connected_seconds || '/' || required_seconds from public.session_attendance
  where session_id = '00000000-0000-4000-8000-00000000f075' and student_id = ('00000000-0000-4000-8000-0000000000e' || n)::uuid $$;
grant execute on function t.att(int) to authenticated, service_role;
create function t.is(actual text, expected text, label text) returns void language plpgsql as $$
begin
  if actual is distinct from expected then raise exception 'FAIL %: expected %, got %', label, expected, actual; end if;
  raise notice 'pass  %', label;
end $$;
select t.is(t.att(1), 'present:2700/2700', 'exactly 75% (45:00 of 60) → present');
select t.is(t.att(2), 'present:2699/2700', '44:59 recorded; the mentor''s own "present" mark is kept');
select t.is(t.att(3), 'present:2760/2700', 'two visits add up (46 min); duplicate events not double-counted');
select t.is(t.att(4), 'absent:2400/2700', 'overlapping tabs count once (40 min, not 60) → absent');
select t.is(t.att(5), 'present:3000/2700', 'leave-before-join events give the same 50 min → present');
select t.is(t.att(6), 'absent:2400/2700', 'time before the scheduled start does not count → absent');
select t.is(t.att(7), 'absent:2400/2700', 'late join + missing leave event, clipped at the end (40 min) → absent');
select t.is(t.att(8), 'present:3000/2700', 'missing leave event, stayed to the end (50 min) → present');
select t.is(t.att(9), 'absent:0/2700', 'never joined → absent with 0 seconds');

-- Idempotent: sweeping again, or ending again, changes nothing and adds no rows.
set role service_role;
select count(*) from public.finish_overdue_live_meetings();
reset role;
select set_config('request.jwt.claim.sub', :'MENT_C', false); set role authenticated;
select t.eq((select count(*) from (select public.end_live_meeting(:'M75')) x), 1, 'ending a finished meeting again is safe');
select t.eq((select count(*) from public.session_attendance where session_id = :'M75'), 9, 'still exactly one attendance row per student');
select t.eq((select count(*) from public.live_meeting_attendance_summary(:'M75')), 8, 'the host sees connected time for the 8 who joined');
reset role;
select t.is(t.att(1) || ' ' || t.att(4), 'present:2700/2700 absent:2400/2700', 'results unchanged after retries');

-- A late webhook after finalization recomputes: e9's late-delivered 0–50 visit → present.
set role service_role;
select public.record_live_meeting_event(:'M75', '00000000-0000-4000-8000-0000000000e9', 'e9a', 'participant_left', t.m(0), t.m(50));
reset role;
select t.is(t.att(9), 'present:3000/2700', 'a late event after finalization is recomputed idempotently');

-- A meeting ended early by the host: judged against the SCHEDULED 60 minutes.
\set MEARLY '00000000-0000-4000-8000-00000000f076'
alter table public.sessions disable trigger sessions_live_guard;
insert into public.sessions (id, batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_kind, for_whole_batch, actual_started_at)
  values (:'MEARLY', :'BC', :'MENT_C', :'MENT_C', 'Ended early', now() - interval '30 minutes', now() + interval '30 minutes', 'online', 'batch', true, now() - interval '31 minutes');
alter table public.sessions enable trigger sessions_live_guard;
set role service_role;
select public.record_live_meeting_event(:'MEARLY', '00000000-0000-4000-8000-0000000000e1', 'early1', 'participant_joined', now() - interval '30 minutes', now() - interval '30 minutes');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_C', false); set role authenticated;
select public.end_live_meeting(:'MEARLY');
reset role;
select t.eq(t.cnt(format('select count(*) from public.session_attendance where session_id = %L and student_id = %L and status = %L and connected_seconds between 1795 and 1805', :'MEARLY', '00000000-0000-4000-8000-0000000000e1', 'absent')), 1, 'ended after 30 of 60 scheduled minutes → absent (30 min < 45)');

-- Chat: only people in the meeting, only while it is live.
\set MLIVE '00000000-0000-4000-8000-00000000f077'
alter table public.sessions disable trigger sessions_live_guard;
insert into public.sessions (id, batch_id, mentor_id, created_by, title, starts_at, ends_at, mode, meeting_kind, for_whole_batch, actual_started_at)
  values (:'MLIVE', :'BC', :'MENT_C', :'MENT_C', 'Live chat', now() + interval '31 minutes', now() + interval '60 minutes', 'online', 'batch', true, now());
alter table public.sessions enable trigger sessions_live_guard;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e1', false); set role authenticated;
select t.eq((select count(*) from public.post_live_meeting_message(:'MLIVE', '  Hello everyone  ')), 1, 'a batch student posts in the live meeting');
select t.eq((select count(*) from public.live_meeting_messages where session_id = :'MLIVE' and body = 'Hello everyone'), 1, '...stored trimmed, readable by them');
select t.fails('insert into public.live_meeting_messages (session_id, sender_id, body) select ''00000000-0000-4000-8000-00000000f077'', auth.uid(), ''direct''', 'messages cannot be inserted directly');
select t.fails_with(format('select * from public.post_live_meeting_message(%L, %L)', :'M75', 'late'), 'MT008', 'no chat in a meeting that has ended');
select t.eq((select public.live_meeting_audience_count(:'MLIVE')), 9, 'a participant sees the audience size (9)');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_C', false); set role authenticated;
select t.eq((select count(*) from public.post_live_meeting_message(:'MLIVE', 'Welcome!')), 1, 'the host posts');
select t.eq((select count(*) from public.live_meeting_messages where session_id = :'MLIVE'), 2, 'the host reads the chat');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq((select count(*) from public.live_meeting_messages where session_id = :'MLIVE'), 2, 'the academy admin reads it');
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails_with(format('select * from public.post_live_meeting_message(%L, %L)', :'MLIVE', 'hi'), 'P0002', 'a student of another batch cannot post');
select t.eq((select count(*) from public.live_meeting_messages where session_id = :'MLIVE'), 0, '...or read');
select t.eq((select count(*) from (select public.live_meeting_audience_count(:'MLIVE') c) x where c is not null), 0, '...or see the audience size');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select t.eq((select count(*) from public.live_meeting_messages where session_id = :'MLIVE'), 0, 'another academy''s admin cannot read it');
select t.fails_with(format('select * from public.post_live_meeting_message(%L, %L)', :'MLIVE', 'hi'), 'P0002', '...or post');
reset role;
insert into public.live_meeting_removals (session_id, user_id, removed_by) values (:'MLIVE', '00000000-0000-4000-8000-0000000000e2', :'MENT_C');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e2', false); set role authenticated;
select t.fails_with(format('select * from public.post_live_meeting_message(%L, %L)', :'MLIVE', 'still here?'), 'P0002', 'a removed student cannot post');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e3', false); set role authenticated;
select count(*) from (select public.post_live_meeting_message(:'MLIVE', 'spam ' || g) from generate_series(1, 20) g) x;
select t.fails_with(format('select * from public.post_live_meeting_message(%L, %L)', :'MLIVE', 'one more'), 'MT010', 'chat is rate-limited (20 per 30 s)');
reset role;

-- Enrollment decides access, live: a newly enrolled student can join; one who
-- left the batch cannot.
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values
  ('00000000-0000-4000-8000-0000000000ea', 'newbie@x.test', json_build_object('role','student','academy_id',:'AC_A')::jsonb, '{"full_name":"Newbie"}');
insert into public.student_consents (student_id, date_of_birth) values ('00000000-0000-4000-8000-0000000000ea', '2000-01-01');
select t.eq((select count(*) from (select public.can_join_live_meeting(:'MLIVE', '00000000-0000-4000-8000-0000000000ea') ok) x where ok), 0, 'not in the batch yet → cannot join');
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
insert into public.batch_students (batch_id, student_id) values (:'BC', '00000000-0000-4000-8000-0000000000ea');
delete from public.batch_students where student_id = '00000000-0000-4000-8000-0000000000e4';
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000ea', false); set role authenticated;
select t.eq((select count(*) from public.sessions where id = :'MLIVE'), 1, 'newly enrolled student sees the batch meeting at once');
select t.eq((select count(*) from (select public.can_join_live_meeting(:'MLIVE', auth.uid()) ok) x where ok), 1, '...and may join it');
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e4', false); set role authenticated;
select t.eq((select count(*) from public.sessions where id = :'MLIVE'), 0, 'a student who left the batch no longer sees it');
select t.eq((select count(*) from (select public.can_join_live_meeting(:'MLIVE', auth.uid()) ok) x where ok), 0, '...or may join');
reset role;

-- Host names for students (session_host_names, 0025): only for visible sessions.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000ea', false); set role authenticated;
select t.eq((select count(*) from public.session_host_names(array[:'MLIVE'::uuid]) where host_name = 'Mentor C'), 1, 'a batch student sees the host''s name');
select t.eq((select count(*) from public.profiles where id = :'MENT_C'), 0, '...without being able to read the mentor''s profile');
reset role;
select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select t.eq((select count(*) from public.session_host_names(array[:'MLIVE'::uuid])), 0, 'another academy''s student gets no host name');
reset role;

-- ---------- 17. Courses and lesson review (0034) ----------
\set SUPER2 '00000000-0000-4000-8000-000000000002'
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values (:'SUPER2', 'super2@x.test', '{"role":"super_admin"}', '{"full_name":"Reviewer"}');
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select public.save_course(null, 'check-course', 'Check course', 'A test course', 'general', 'draft') as "CRS" \gset
select public.add_course_module(:'CRS', 'Basics') as "MOD" \gset
select public.add_lesson(:'MOD', 'First lesson') as "LES" \gset
select id as "V1" from public.lesson_versions where lesson_id = :'LES' and version = 1 \gset
select t.fails(format('select public.save_course(%L, ''check-course'', ''Check course'', null, ''general'', ''published'')', :'CRS'), 'a course with no published lesson cannot be published');
select t.fails(format('select public.transition_lesson_version(%L, ''review'', null)', :'V1'), 'an empty lesson cannot be sent for review');
select public.save_lesson_draft(:'V1', 'First lesson', 'text', 'The Officer Like Qualities are fifteen traits the board looks for.', null, 5, false);
select t.fails(format('select public.save_lesson_draft(%L, ''First lesson'', ''video'', ''body text'', ''https://evil.example/v'', null, false)', :'V1'), 'a video link outside YouTube/Vimeo is refused');
select public.transition_lesson_version(:'V1', 'review', 'ready');
select t.fails(format('select public.save_lesson_draft(%L, ''Changed'', ''text'', ''Changed body text here, long enough.'', null, null, false)', :'V1'), 'a lesson in review cannot be edited');
select t.fails(format('select public.transition_lesson_version(%L, ''approved'', null)', :'V1'), 'the author cannot approve their own lesson');
reset role;
select t.fails(format('update public.lesson_versions set body = ''sneaky'' where id = %L', :'V1'), 'content outside a draft cannot change even directly');
select set_config('request.jwt.claim.sub', :'SUPER2', false); set role authenticated;
select t.fails(format('select public.transition_lesson_version(%L, ''draft'', null)', :'V1'), 'sending back needs a reason');
select t.fails(format('select public.transition_lesson_version(%L, ''published'', null)', :'V1'), 'a lesson cannot skip approval');
select public.transition_lesson_version(:'V1', 'approved', null);
select public.transition_lesson_version(:'V1', 'published', null);
reset role;
select t.eq((select count(*) from public.lessons where id = :'LES' and published_version_id = :'V1'), 1, 'publishing makes v1 the live version');
select t.eq((select count(*) from public.lesson_versions where id = :'V1' and approved_by = :'SUPER2'), 1, 'the approver is recorded');
select t.eq((select count(distinct action) from public.audit_log where action in ('lesson.created', 'lesson.review', 'lesson.approved', 'lesson.published')), 4, 'every step is in the audit log');
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select t.eq((select count(*) from public.lesson_versions where lesson_id = :'LES'), 1, 'super admin reads all versions');
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.courses where id = :'CRS'), 0, 'students cannot see a draft course');
select t.fails(format('select public.complete_lesson(%L)', :'LES'), '...or complete its lessons');
reset role;
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select public.save_course(:'CRS', 'check-course', 'Check course', 'A test course', 'general', 'published');
select public.add_lesson(:'MOD', 'Second lesson') as "LES2" \gset
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.courses where id = :'CRS'), 1, 'students see a published course');
select t.eq((select count(*) from public.lesson_versions where lesson_id = :'LES'), 1, 'students see the published version');
select t.eq((select count(*) from public.lesson_versions where lesson_id = :'LES2'), 0, '...but never a draft');
select public.complete_lesson(:'LES');
select t.eq((select count(*) from public.lesson_progress where student_id = :'S1' and lesson_id = :'LES' and version_id = :'V1'), 1, 'completion is pinned to the version read');
select t.fails(format('select public.complete_lesson(%L)', :'LES2'), 'an unpublished lesson cannot be completed');
select t.fails(format('insert into public.lesson_progress (student_id, lesson_id, version_id) values (%L, %L, %L)', :'S1', :'LES', :'V1'), 'progress cannot be written directly');
select t.fails(format('select public.add_lesson(%L, ''Mine'')', :'MOD'), 'a student cannot author lessons');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.lesson_progress where student_id = :'S1'), 1, 'their mentor sees lesson progress');
select t.fails(format('select public.save_course(null, ''m-course'', ''Mentor course'', null, ''general'', ''draft'')'), 'a mentor cannot create courses');
select t.fails('select public.complete_lesson(gen_random_uuid())', 'a mentor cannot complete lessons');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.fails(format('select public.transition_lesson_version(%L, ''archived'', null)', :'V1'), 'an academy admin cannot change lessons');
reset role;
select set_config('request.jwt.claim.sub', :'SUPER2', false); set role authenticated;
select t.fails(format('select public.new_lesson_version(%L)', :'LES2'), 'a new version waits for the one in progress');
select public.new_lesson_version(:'LES') as "V2" \gset
select public.save_lesson_draft(:'V2', 'First lesson', 'text', 'Updated: fifteen OLQs in four groups, with examples.', null, 6, true);
select public.transition_lesson_version(:'V2', 'review', null);
reset role;
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select public.transition_lesson_version(:'V2', 'approved', null);
select public.transition_lesson_version(:'V2', 'published', null);
reset role;
select t.eq((select count(*) from public.lesson_versions where id = :'V1' and state = 'deprecated'), 1, 'publishing v2 retires v1');
select t.eq((select count(*) from public.lessons where id = :'LES' and published_version_id = :'V2'), 1, '...and v2 is live');
select t.eq((select count(*) from public.lesson_progress where student_id = :'S1' and version_id = :'V1'), 1, 'the student''s completion still names v1 (shown as "updated")');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.complete_lesson(:'LES');
reset role;
select t.eq((select count(*) from public.lesson_progress where student_id = :'S1' and version_id = :'V2'), 1, 're-reading records the new version');
-- ---------- 18. Structured mentor feedback and session briefings (0035) ----------
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.readiness_signals(:'S1') as "RS2" \gset
reset role;
select t.eq((select count(*) from jsonb_array_elements((:'RS2')::jsonb -> 'mentor_dims') x where x->>'dimension' = 'gto' and x->>'rating' = 'developing'), 1, 'readiness counts the mentor''s dimension ratings');
select t.eq((case when (:'RS2')::jsonb::text ~ '(helper rope|Inventory the material)' then 1 else 0 end), 0, '...as counts only, without the mentor''s words');
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select public.request_briefing(:'SES_WHOLE', :'S1') as "BR1" \gset
select t.eq((select count(*) from public.session_briefings where id = :'BR1' and status = 'preparing'), 1, 'the mentor prepares a briefing for a student on their session');
select t.eq((select count(*) from public.session_briefings where id = :'BR1' and facts->'mentor_reviews'->0->'ratings' @> '[{"dimension":"gto","rating":"developing"}]'), 1, 'its facts include the latest structured review');
select t.eq((select count(*) from public.session_briefings where id = :'BR1' and facts->'student'->>'first_name' <> '' and facts ? 'activity_28d' and facts ? 'ai_practice_feedback'), 1, '...the student, recent activity and AI practice feedback');
select t.eq(case when public.request_briefing(:'SES_WHOLE', :'S1') = :'BR1' then 1 else 0 end, 1, 'asking again within six hours reuses it');
select t.eq((select count(*) from public.session_briefing_roster(:'SES_WHOLE')), 2, 'the roster lists both students on the session');
select t.eq((select count(*) from public.session_briefing_roster(:'SES_WHOLE') where briefing_id = :'BR1'), 1, '...with the briefing');
select t.fails(format('select public.request_briefing(%L, %L)', :'SES_WHOLE', :'S3'), 'a student not on the session cannot be briefed');
select t.fails(format('select public.request_briefing(%L, %L)', :'SES_ONE', :'S1'), 'a cancelled session cannot be briefed');
select t.fails(format('select public.briefing_facts(%L)', :'S2'), 'the facts function is internal');
select t.fails(format('insert into public.session_briefings (session_id, student_id, mentor_id, facts) values (%L, %L, %L, ''{}'')', :'SES_WHOLE', :'S2', :'MENT_A'), 'briefings cannot be written directly');
reset role;
select t.eq((select count(*) from public.ai_jobs where kind = 'session_briefing' and subject_id = :'BR1'), 1, 'one AI summary job is queued');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.session_briefings), 0, 'the student never sees a briefing');
select t.fails(format('select public.request_briefing(%L, %L)', :'SES_WHOLE', :'S1'), '...or prepares one');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.session_briefings), 0, 'another academy''s mentor sees none');
select t.fails(format('select public.request_briefing(%L, %L)', :'SES_WHOLE', :'S1'), '...and cannot prepare one');
select t.fails(format('select * from public.session_briefing_roster(%L)', :'SES_WHOLE'), '...or list the roster');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq((select count(*) from public.session_briefings), 0, 'the academy admin does not read briefings');
reset role;
update public.ai_jobs set status = 'running', locked_by = 'w-brief', locked_at = now(), attempts = attempts + 1 where subject_id = :'BR1';
select (select id from public.ai_jobs where subject_id = :'BR1') as "BRJOB" \gset
select t.fails(format('select public.ai_complete_briefing(%L, ''w-brief'', ''m'', ''{"overview":"x"}'')', :'BRJOB'), 'a summary missing its parts is refused');
select public.ai_complete_briefing(:'BRJOB', 'w-brief', 'claude-opus-5-5', '{"overview":"Steady practice.","focus_points":[{"point":"Plan with all material","evidence":"GTO review: developing"}],"questions":["How would you use the helper rope?"]}');
select t.eq((select count(*) from public.session_briefings where id = :'BR1' and status = 'ready' and label = 'AI-prepared briefing' and model = 'claude-opus-5-5'), 1, 'the AI summary completes the briefing, labelled AI-prepared');
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select public.request_briefing(:'SES_PAST', :'S2') as "BR2" \gset
reset role;
update public.ai_jobs set status = 'running', locked_by = 'w-brief', locked_at = now(), attempts = attempts + 1 where subject_id = :'BR2';
select public.ai_fail_job((select id from public.ai_jobs where subject_id = :'BR2'), 'w-brief', 'provider_error', false);
select t.eq((select count(*) from public.session_briefings where id = :'BR2' and status = 'unavailable' and facts ? 'activity_28d'), 1, 'if the AI gives up, the facts remain and the summary is marked unavailable');
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq(case when public.request_briefing(:'SES_PAST', :'S2') <> :'BR2' then 1 else 0 end, 1, 'asking again after a failure prepares a fresh briefing');
reset role;
select t.eq((select count(*) from public.session_briefings where session_id = :'SES_PAST' and student_id = :'S2'), 1, '...replacing the failed one');
-- ---------- 19. AI Mentor (0036) ----------
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select conversation_id as "CONV", reply_id as "R1" from public.send_mentor_message(null, 'What are the OLQs and how many are there?', '{"focus":["gto"]}') \gset
select t.eq((select count(*) from public.ai_mentor_messages where conversation_id = :'CONV'), 2, 'asking stores the question and a pending reply');
select t.eq((select count(*) from public.ai_mentor_messages where id = :'R1' and status = 'pending' and role = 'assistant'), 1, '...the reply is pending');
select t.fails(format('select * from public.send_mentor_message(%L, ''And the second part?'', null)', :'CONV'), 'one reply at a time per conversation');
select t.fails('select * from public.send_mentor_message(null, ''x'', null)', 'a question needs at least two characters');
select t.fails('select public.mentor_sources(''olq'')', 'retrieval is internal');
reset role;
select t.eq((select jsonb_array_length(input->'sources') from public.ai_jobs where kind = 'mentor_reply' and subject_id = :'R1'), 1, 'the published OLQ lesson is retrieved as a source');
select t.eq((select count(*) from public.ai_jobs where kind = 'mentor_reply' and subject_id = :'R1' and input->'sources'->0->>'id' = :'V2'), 1, '...in its live version');
select t.eq((select count(*) from public.ai_jobs where kind = 'mentor_reply' and subject_id = :'R1' and input ? 'facts' and input->'plan'->'focus' ? 'gto'), 1, 'the student''s own facts and plan go with the question');
select t.eq((select jsonb_array_length(public.mentor_sources('cricket batting average'))), 0, 'nothing unrelated is retrieved');
select t.eq((select jsonb_array_length(public.mentor_sources('First lesson draft'))), 1, 'only the live version of a lesson is retrieved, never older or draft ones');
-- The worker answers, citing one real source and one it was never given.
update public.ai_jobs set status = 'running', locked_by = 'w-chat', locked_at = now(), attempts = attempts + 1 where subject_id = :'R1';
select public.ai_complete_mentor_reply((select id from public.ai_jobs where subject_id = :'R1'), 'w-chat', 'claude-opus-5-5',
  format('{"reply":"There are fifteen OLQs in four groups.","sources":[%s,"00000000-0000-4000-8000-00000000dead"],"evidence":[{"statement":"Fifteen OLQs","from":"lesson","ref":%s}],"escalate":false,"escalate_reason":null}', to_json(:'V2'::text), to_json(:'V2'::text))::jsonb);
select t.eq((select count(*) from public.ai_mentor_messages where id = :'R1' and status = 'done' and jsonb_array_length(sources) = 1 and sources->0->>'course_slug' = 'check-course'), 1, 'the reply keeps only sources it was given, with links');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.rate_mentor_reply(:'R1', true);
select t.eq((select count(*) from public.ai_mentor_messages where id = :'R1' and helpful), 1, 'the student rates a reply');
select conversation_id as "CONV2", reply_id as "R2" from public.send_mentor_message(:'CONV', 'My mentor gave me 4/10 on GTO, I think that is unfair', null) \gset
reset role;
update public.ai_jobs set status = 'running', locked_by = 'w-chat', locked_at = now(), attempts = attempts + 1 where subject_id = :'R2';
select public.ai_fail_job((select id from public.ai_jobs where subject_id = :'R2'), 'w-chat', 'overloaded', false);
select t.eq((select count(*) from public.ai_mentor_messages where id = :'R2' and status = 'failed'), 1, 'if the AI gives up, the reply is marked failed');
select t.eq((select count(*) from public.ai_mentor_messages where conversation_id = :'CONV' and role = 'student' and body like 'My mentor gave me%'), 1, '...and the question is kept');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.retry_mentor_reply(:'R2', null);
reset role;
select t.eq((select count(*) from public.ai_jobs where kind = 'mentor_reply' and subject_id = :'R2' and status = 'queued'), 1, 'trying again queues a fresh job');
update public.ai_jobs set status = 'running', locked_by = 'w-chat', locked_at = now(), attempts = attempts + 1 where subject_id = :'R2';
select public.ai_complete_mentor_reply((select id from public.ai_jobs where subject_id = :'R2'), 'w-chat', 'm', '{"reply":"Your mentor''s review stands; you can ask them about it.","sources":[],"evidence":[],"escalate":true,"escalate_reason":"disputed evaluation"}');
select t.eq((select count(*) from public.ai_mentor_messages where id = :'R2' and escalate_suggested), 1, 'a disputed evaluation is flagged for a mentor');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.escalate_mentor_reply(:'R2') as "ESC" \gset
select t.eq(case when public.escalate_mentor_reply(:'R2') = :'ESC' then 1 else 0 end, 1, 'escalating twice is one question');
reset role;
select t.eq(t.n(:'MENT_A', 'ai_mentor_question'), 1, 'notify: the student''s mentor is told');
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.ai_mentor_escalations where id = :'ESC' and question like 'My mentor gave me%'), 1, 'the mentor sees the escalated question');
select t.eq((select count(*) from public.ai_mentor_messages), 0, '...but never the student''s chats');
select public.answer_mentor_escalation(:'ESC', 'Let''s go through the GTO review together on Friday.');
select t.fails(format('select public.answer_mentor_escalation(%L, ''Again'')', :'ESC'), 'an answered question is closed');
reset role;
select t.eq((select count(*) from public.ai_mentor_messages where conversation_id = :'CONV' and role = 'mentor' and author_id = :'MENT_A'), 1, 'the mentor''s answer joins the conversation');
select t.eq(t.n(:'S1', 'ai_mentor_answer'), 1, 'notify: the student is told');
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.ai_mentor_escalations), 0, 'another academy''s mentor sees no questions');
select t.fails(format('select public.answer_mentor_escalation(%L, ''Hello there'')', :'ESC'), '...and cannot answer');
reset role;
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from public.ai_mentor_messages where conversation_id = :'CONV'), 0, 'another student cannot read the chat');
select t.fails(format('select * from public.send_mentor_message(%L, ''Hi there'', null)', :'CONV'), '...or post in it');
select t.fails(format('select public.delete_mentor_conversation(%L)', :'CONV'), '...or delete it');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.fails('select * from public.send_mentor_message(null, ''Hello there'', null)', 'only students use the AI Mentor');
reset role;
-- Rate limit: 30 questions a day.
insert into public.ai_mentor_messages (conversation_id, student_id, seq, role, body) select :'CONV', :'S1', 100 + g, 'student', 'q' from generate_series(1, 30) g;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails('select * from public.send_mentor_message(null, ''One more question'', null)', 'the daily limit is enforced');
select t.fails(format('insert into public.ai_mentor_messages (conversation_id, student_id, seq, role, body) values (%L, %L, 999, ''assistant'', ''fake'')', :'CONV', :'S1'), 'nobody writes replies directly');
select public.delete_mentor_conversation(:'CONV');
reset role;
select t.eq((select count(*) from public.ai_mentor_conversations where id = :'CONV'), 0, 'the student deletes a conversation');
select t.eq((select count(*) from public.ai_jobs where kind = 'mentor_reply' and subject_id in (:'R1', :'R2')), 0, '...with the job copies of it');
select t.eq((select count(*) from public.ai_mentor_escalations where id = :'ESC'), 0, '...and its escalations');
-- Retention.
insert into public.ai_mentor_conversations (student_id, title, last_message_at) values (:'S2', 'old', now() - interval '181 days'), (:'S2', 'recent', now() - interval '10 days');
select t.eq(public.purge_ai_mentor_memory(), 1, 'conversations idle for 180 days are purged');
select t.eq((select count(*) from public.ai_mentor_conversations where student_id = :'S2' and title = 'recent'), 1, '...recent ones are kept');
-- ---------- 20. Guardian consent for under-18 students (0037) ----------
\set S4 '00000000-0000-4000-8000-0000000000a5'
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values (:'S4', 's4@x.test', json_build_object('role','student','academy_id',:'AC_A')::jsonb, '{"full_name":"Student Four"}');
select set_config('request.jwt.claim.sub', :'S4', false); set role authenticated;
select t.eq(case when public.consent_status(:'S4') = 'needs_dob' then 1 else 0 end, 1, 'a new student is asked for a date of birth first');
select t.fails('select public.save_student_preferences(''nda'', null, ''just_starting'', ''en'', 60, null)', 'nothing is recorded before the date of birth');
select t.fails(format('select public.set_my_date_of_birth(%L)', (current_date - interval '10 years')::date), 'an implausible date of birth is refused');
select t.eq(case when public.set_my_date_of_birth((current_date - interval '16 years')::date) = 'needs_consent' then 1 else 0 end, 1, 'a 16-year-old needs guardian consent');
select t.fails(format('select public.set_my_date_of_birth(%L)', (current_date - interval '20 years')::date), 'the student cannot change their date of birth afterwards');
select t.fails('select public.save_student_preferences(''nda'', null, ''just_starting'', ''en'', 60, null)', 'an under-18 without consent cannot save preparation data');
select t.fails('select * from public.send_mentor_message(null, ''What are the OLQs?'', null)', '...or use the AI Mentor');
select t.fails('select public.submit_diagnostic(''[]'')', '...or take the diagnostic');
select t.fails(format('select public.record_guardian_consent(%L, ''Parent'', ''mother'', ''signed_paper_form'')', :'S4'), 'a student cannot record their own consent');
reset role;
select t.eq(t.n(:'ADMIN_A', 'consent_needed'), 1, 'notify: the academy admin is asked for consent');
select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select t.fails(format('select public.record_guardian_consent(%L, ''Parent'', ''mother'', ''signed_paper_form'')', :'S4'), 'another academy''s admin cannot record consent');
select t.eq((select count(*) from public.student_consents where student_id = :'S4'), 0, '...or see the student''s date of birth');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.fails(format('select public.record_guardian_consent(%L, ''Parent'', ''mother'', ''signed_paper_form'')', :'S4'), 'a mentor cannot record consent');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.fails(format('select public.record_guardian_consent(%L, ''Parent'', ''aunt'', ''signed_paper_form'')', :'S4'), 'only a parent or legal guardian can consent');
select t.fails(format('select public.record_guardian_consent(%L, ''Parent'', ''mother'', ''verbal'')', :'S4'), 'consent must be a signed form');
select public.record_guardian_consent(:'S4', 'Meera Four', 'mother', 'signed_paper_form');
select t.eq(case when public.consent_status(:'S4') = 'ok' then 1 else 0 end, 1, 'the academy admin records the signed consent');
reset role;
select t.eq((select count(*) from public.audit_log where action = 'consent.recorded' and target_id = :'S4' and actor_id = :'ADMIN_A'), 1, '...and it is audited');
select t.eq(t.n(:'S4', 'consent_recorded'), 1, 'notify: the student is told they can start');
select set_config('request.jwt.claim.sub', :'S4', false); set role authenticated;
select public.save_student_preferences('nda', null, 'just_starting', 'en', 60, null);
reset role;
select t.eq((select count(*) from public.student_profiles where user_id = :'S4' and entry_scheme = 'nda'), 1, 'with consent the student can start');
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.fails(format('select public.withdraw_guardian_consent(%L, '''')', :'S4'), 'withdrawing needs a reason');
select public.withdraw_guardian_consent(:'S4', 'Parent asked to stop');
reset role;
select set_config('request.jwt.claim.sub', :'S4', false); set role authenticated;
select t.fails('select public.save_student_preferences(''nda'', null, ''in_progress'', ''en'', 60, null)', 'after withdrawal the student is paused again');
reset role;
select t.eq((select count(*) from public.student_profiles where user_id = :'S4'), 1, '...while what they did is kept for the academy to handle');
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select public.correct_date_of_birth(:'S4', (current_date - interval '19 years')::date, 'Typo at signup');
select t.eq(case when public.consent_status(:'S4') = 'ok' then 1 else 0 end, 1, 'a corrected adult date of birth needs no guardian');
reset role;
select t.eq((select count(*) from public.audit_log where action = 'consent.dob_corrected' and target_id = :'S4'), 1, '...and the correction is audited');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails(format('select public.consent_status(%L)', :'S4'), 'another student cannot check someone''s consent');
reset role;
-- Staff and the worker are never blocked by a student's consent state.
update public.student_consents set withdrawn_at = null, recorded_at = null, guardian_name = null, consent_method = null, guardian_relationship = null, date_of_birth = (current_date - interval '15 years')::date where student_id = :'S4';
select t.eq(t.affected(format('update public.student_profiles set goals = ''x'' where user_id = %L', :'S4')), 1, 'the database owner (worker) can still write');
-- ---------- 21. Security hardening (0038) ----------
-- A mentor who moves academy loses their old batches at once.
\set MENT_D '00000000-0000-4000-8000-0000000000a6'
insert into auth.users (id, email, raw_app_meta_data, raw_user_meta_data) values (:'MENT_D', 'mentd@x.test', json_build_object('role','mentor','academy_id',:'AC_A')::jsonb, '{"full_name":"Mentor D"}');
insert into public.batch_mentors (batch_id, mentor_id) values (:'BA', :'MENT_D');
select set_config('request.jwt.claim.sub', :'MENT_D', false); set role authenticated;
select t.eq(case when public.is_my_mentee(:'S1') then 1 else 0 end, 1, 'a batch mentor reads their mentee');
reset role;
select set_config('app.trusted_change', 'on', false);
update public.profiles set academy_id = :'AC_B' where id = :'MENT_D';
select set_config('app.trusted_change', 'off', false);
select t.eq((select count(*) from public.batch_mentors where mentor_id = :'MENT_D'), 0, 'moving academy removes the old batch memberships');
select set_config('request.jwt.claim.sub', :'MENT_D', false); set role authenticated;
select t.eq(case when public.is_my_mentee(:'S1') then 1 else 0 end, 0, '...so the old academy''s students are out of reach');
select t.eq((select count(*) from public.ai_evaluations where student_id = :'S1'), 0, '...including their AI feedback');
reset role;
-- Even a stale membership row never grants access across academies.
alter table public.batch_mentors disable trigger user;
insert into public.batch_mentors (batch_id, mentor_id) values (:'BA', :'MENT_D');
alter table public.batch_mentors enable trigger user;
select set_config('request.jwt.claim.sub', :'MENT_D', false); set role authenticated;
select t.eq(case when public.is_my_mentee(:'S1') or public.is_batch_mentor(:'BA') then 1 else 0 end, 0, 'a membership row in another academy''s batch is ignored');
reset role;
delete from public.batch_mentors where mentor_id = :'MENT_D';
-- Suspension.
select set_config('app.trusted_change', 'on', false);
update public.profiles set status = 'suspended' where id = :'MENT_A';
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq(case when public.is_my_mentee(:'S1') then 1 else 0 end, 0, 'a suspended mentor loses mentee access in the database');
select t.fails(format('select public.request_briefing(%L, %L)', :'SES_WHOLE', :'S1'), '...and briefings');
reset role;
update public.profiles set status = 'active' where id = :'MENT_A';
select set_config('app.trusted_change', 'off', false);
select set_config('request.jwt.claim.sub', '', false);
update public.academies set status = 'suspended' where id = :'AC_A';
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.eq(case when public.current_admin_academy_id() is null then 1 else 0 end, 1, 'a suspended academy''s admin loses admin scope');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq(case when public.is_my_mentee(:'S1') then 1 else 0 end, 0, '...and its mentors lose mentee access');
reset role;
select set_config('request.jwt.claim.sub', '', false);
update public.academies set status = 'active' where id = :'AC_A';
-- A mentor removed from a batch loses that batch's briefings, even for their own sessions.
delete from public.batch_mentors where batch_id = :'BA' and mentor_id = :'MENT_A';
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.fails(format('select * from public.session_briefing_roster(%L)', :'SES_WHOLE'), 'a removed mentor cannot list the session''s students');
select t.eq((select count(*) from public.session_briefings where session_id = :'SES_WHOLE'), 0, '...or read its briefings');
reset role;
insert into public.batch_mentors (batch_id, mentor_id) values (:'BA', :'MENT_A');
-- Invites never apply metadata chosen by an existing account's owner.
\set EVIL2 '00000000-0000-4000-8000-0000000000fe'
insert into auth.users (id, email, raw_user_meta_data) values (:'EVIL2', 'evil2@x.test', json_build_object('role','mentor','academy_id',:'AC_A')::jsonb);
update auth.users set invited_at = now() where id = :'EVIL2';
select t.eq((select count(*) from public.profiles where id = :'EVIL2' and role = 'student' and academy_id is null), 1, 'inviting an existing account does not make it a mentor of the academy it named');
-- Daily caps on AI cost.
insert into public.student_consents (student_id, date_of_birth) values ('00000000-0000-4000-8000-0000000000ff', '2000-01-01') on conflict do nothing;
insert into public.interview_sessions (student_id, mode, max_questions) select :'S3', 'guided', 5 from generate_series(1, 10);
select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select t.fails('select public.start_interview_session(''guided'', null, ''{}'')', 'an 11th AI interview in a day is refused');
reset role;
insert into public.ai_jobs (kind, subject_type, subject_id, student_id, rubric_id, rubric_version, input) select 'evaluation', 'practice_attempt', gen_random_uuid(), :'S3', 'psychology-wat', 1, '{"items":[]}' from generate_series(1, 25);
select t.eq((select count(*) from public.ai_jobs where student_id = :'S3' and rubric_id like 'psychology-%' and created_at > now() - interval '1 day'), 20, 'psychology AI evaluations stop at 20 a day');
delete from public.ai_jobs where student_id = :'S3' and rubric_id like 'psychology-%';
delete from public.interview_sessions where student_id = :'S3';
-- Length limits hold for direct API writes.
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.fails(format('update public.profiles set full_name = %L where id = %L', repeat('x', 500), :'S2'), 'a 500-character name is refused');
reset role;
-- Adding a student by email reveals nothing about other academies.
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.fails('select * from public.academy_add_student(''s3@x.test'')', 'another academy''s student cannot be added');
select t.fails('select * from public.academy_add_student(''mentb@x.test'')', 'a non-student cannot be added');
reset role;
-- Lookup helpers are not callable anonymously.
grant usage on schema t to anon;
grant execute on all functions in schema t to anon;
set role anon;
select t.fails(format('select public.batch_academy(%L)', :'BA'), 'anonymous callers cannot use lookup helpers');
reset role;

-- ---------- 22. File materials (0039–0040) ----------
-- A mentor's file, assigned to their batch (BA: S1, S2).
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
insert into public.contents (title, category, type, status, owner_type, owner_id, created_by) values ('GTO notes (PDF)', 'gto', 'document', 'draft', 'mentor', :'MENT_A', :'MENT_A') returning id as "MC" \gset
insert into public.content_assignments (content_id, batch_id, created_by) values (:'MC', :'BA', :'MENT_A');
select format('content/%s/%s.pdf', :'MC', gen_random_uuid()) as "MPATH" \gset
select format('content/%s/%s.pdf', :'MC', gen_random_uuid()) as "MPATH2" \gset
select t.fails(format('update public.contents set status = ''published'' where id = %L', :'MC'), 'an empty item cannot be published before its file is attached');
insert into storage.objects (bucket_id, name, owner) values ('materials', :'MPATH', :'MENT_A');
select t.fails(format('insert into storage.objects (bucket_id, name) values (''materials'', %L)', 'content/' || :'MC' || '/evil.exe'), 'the upload path must be server-shaped with an allowed type');
select t.fails(format('insert into storage.objects (bucket_id, name) values (''materials'', %L)', format('content/%s/%s.pdf', :'CONTENT', gen_random_uuid())), 'a mentor cannot upload into the platform''s item');
select t.fails(format('update public.contents set file_path = %L, file_name = ''x.pdf'', file_type = ''application/pdf'', file_size = 10 where id = %L', :'MPATH', :'MC'), 'file columns cannot be written directly');
select t.fails(format('select public.attach_content_file(%L, %L, ''notes.pdf'', ''application/pdf'', 10)', :'MC', :'MPATH2'), 'a file that was never uploaded cannot be attached');
select t.fails(format('select public.attach_content_file(%L, %L, ''notes.exe'', ''application/x-msdownload'', 10)', :'MC', :'MPATH'), 'only allowed types can be attached');
select t.fails(format('select public.attach_content_file(%L, %L, ''notes.pdf'', ''application/pdf'', 60000000)', :'MC', :'MPATH'), 'files over 50 MB are refused');
select t.eq(case when public.attach_content_file(:'MC', :'MPATH', 'notes.pdf', 'application/pdf', 12345) is null then 1 else 0 end, 1, 'the mentor attaches the uploaded PDF');
update public.contents set status = 'published' where id = :'MC';
select t.eq((select count(*) from storage.objects where name = :'MPATH'), 1, 'the mentor can read their own file');
reset role;
select t.eq((select count(*) from public.audit_log where action = 'content.file_attached' and target_id = :'MC'), 1, '...and the attachment is audited');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from storage.objects where name = :'MPATH'), 1, 'a student in the assigned batch can open the file');
select t.fails(format('insert into storage.objects (bucket_id, name) values (''materials'', %L)', format('content/%s/%s.pdf', :'MC', gen_random_uuid())), 'students cannot upload');
reset role;
select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select t.eq((select count(*) from storage.objects where name = :'MPATH'), 0, 'another academy''s student cannot, even knowing the path');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from storage.objects where name = :'MPATH'), 0, '...nor another academy''s mentor');
select t.fails(format('select public.attach_content_file(%L, %L, ''x.pdf'', ''application/pdf'', 10)', :'MC', :'MPATH'), '...who cannot attach files to it either');
reset role;
-- Replacing keeps the item; the old object stops being readable and can be cleaned up.
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
insert into storage.objects (bucket_id, name, owner) values ('materials', :'MPATH2', :'MENT_A');
select t.eq(case when public.attach_content_file(:'MC', :'MPATH2', 'notes v2.pdf', 'application/pdf', 23456) = :'MPATH' then 1 else 0 end, 1, 'replacing returns the old file for clean-up');
select t.eq(t.affected(format('delete from storage.objects where name = %L', :'MPATH2')), 0, 'the current file cannot be deleted by its mentor');
select t.eq(t.affected(format('delete from storage.objects where name = %L', :'MPATH')), 1, '...the replaced one can');
select t.fails(format('select public.remove_content_file(%L)', :'MC'), 'only a super admin deletes a file');
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from storage.objects where name = :'MPATH2'), 1, 'students see the new file');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
update public.contents set status = 'archived' where id = :'MC';
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from storage.objects where name = :'MPATH2'), 0, 'archiving hides the file');
reset role;
-- Academy documents: the whole academy, nobody else.
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
insert into public.contents (title, category, type, status, target_role, owner_type, owner_id, owner_academy_id, created_by) values ('Academy timetable', 'general', 'document', 'draft', 'both', 'academy', :'ADMIN_A', :'AC_A', :'ADMIN_A') returning id as "AD" \gset
select format('content/%s/%s.pdf', :'AD', gen_random_uuid()) as "APATH" \gset
insert into storage.objects (bucket_id, name, owner) values ('materials', :'APATH', :'ADMIN_A');
select public.attach_content_file(:'AD', :'APATH', 'timetable.pdf', 'application/pdf', 999);
update public.contents set status = 'published' where id = :'AD';
select t.eq((select count(*) from public.content_assignments where content_id = :'AD' and academy_id = :'AC_A'), 1, 'an academy document is assigned to its whole academy');
select t.fails(format('insert into public.contents (title, category, type, owner_type, owner_id, owner_academy_id, created_by) values (''Sneaky'', ''general'', ''document'', ''academy'', %L, %L, %L)', :'ADMIN_A', :'AC_B', :'ADMIN_A'), 'an academy admin cannot create documents for another academy');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from storage.objects where name = :'APATH'), 1, 'the academy''s mentors can open its documents');
reset role;
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from storage.objects where name = :'APATH'), 1, '...and its students');
reset role;
select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select t.eq((select count(*) from storage.objects where name = :'APATH'), 0, 'another academy cannot');
select t.eq((select count(*) from public.contents where id = :'AD'), 0, '...or see the document at all');
reset role;
set role anon;
select t.eq((select count(*) from storage.objects where bucket_id = 'materials'), 0, 'nothing in the bucket is public');
reset role;
-- Super admin removes a file.
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select t.eq(case when public.remove_content_file(:'AD') = :'APATH' then 1 else 0 end, 1, 'a super admin can delete a file');
select t.eq((select count(*) from public.contents where id = :'AD' and status = 'archived' and file_path is null), 1, '...and a published item left empty is archived');
reset role;
-- ---------- 23. Mentor review of AI evaluations (0041) ----------
select id as "EV", dimensions->0->>'dimension' as "EVDIM", dimensions->0->>'rating' as "EVRATE" from public.ai_evaluations where student_id = :'S1' and rubric_id = 'psychology-tat' order by created_at desc limit 1 \gset
select (case :'EVRATE' when 'strong' then 'needs_attention' else 'strong' end) as "NEWRATE" \gset
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.readiness_signals(:'S1') as "RS_BEFORE" \gset
select t.fails(format('select public.review_ai_evaluation(%L, ''agree'', ''Looks right'', ''[]'')', :'EV'), 'a student cannot review their own AI feedback');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.fails(format('select public.review_ai_evaluation(%L, ''agree'', ''Looks right'', ''[]'')', :'EV'), 'another academy''s mentor cannot review it');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.fails(format('select public.review_ai_evaluation(%L, ''disagree'', ''Not right'', ''[]'')', :'EV'), 'disagreeing means saying which rating is wrong');
select t.fails(format('select public.review_ai_evaluation(%L, ''agree'', ''Fine'', %L)', :'EV', json_build_array(json_build_object('dimension', :'EVDIM', 'rating', :'NEWRATE', 'reason', 'Because'))), 'agreeing leaves nothing to correct');
select t.fails(format('select public.review_ai_evaluation(%L, ''partly'', ''Mixed'', ''[{"dimension":"made_up","rating":"strong","reason":"Because"}]'')', :'EV'), 'only the evaluation''s own dimensions can be corrected');
select t.fails(format('select public.review_ai_evaluation(%L, ''partly'', ''x'', ''[]'')', :'EV'), 'a review needs a note for the student');
select public.review_ai_evaluation(:'EV', 'partly', 'The stories are better planned than the AI says.', json_build_array(json_build_object('dimension', :'EVDIM', 'rating', :'NEWRATE', 'reason', 'The hero plans before acting in three stories.'))::jsonb);
reset role;
select t.eq((select count(*) from public.ai_evaluations where id = :'EV' and dimensions->0->>'rating' = :'EVRATE'), 1, 'the AI''s own evaluation is never changed');
select t.eq((select count(*) from public.ai_evaluation_reviews where evaluation_id = :'EV' and verdict = 'partly' and mentor_id = :'MENT_A'), 1, 'the mentor''s review is kept beside it');
select t.eq(t.n(:'S1', 'ai_feedback_reviewed'), 1, 'notify: the student is told');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.ai_evaluation_reviews where evaluation_id = :'EV'), 1, 'the student sees their mentor''s review');
select public.readiness_signals(:'S1') as "RS_AFTER" \gset
select t.fails('insert into public.ai_evaluation_reviews (evaluation_id, student_id, verdict, note) select id, student_id, ''agree'', ''fake'' from public.ai_evaluations limit 1', 'nobody writes reviews directly');
reset role;
select t.eq((select count(*) from jsonb_array_elements((:'RS_AFTER')::jsonb -> 'ai') x where x->>'rubric_id' = 'psychology-tat' and x->>'dimension' = :'EVDIM' and x->>'rating' = :'NEWRATE' and x->>'confidence' = 'high'), 1, 'readiness uses the mentor''s corrected rating, as final');
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.ai_evaluation_reviews), 0, 'other academies see no reviews');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select public.review_ai_evaluation(:'EV', 'agree', 'On a second read, I agree.', '[]');
reset role;
select t.eq((select count(*) from public.audit_log where action = 'ai_evaluation.reviewed' and target_id = :'EV' and details->'previous'->>'verdict' = 'partly'), 1, 'changing a review keeps the earlier one in the audit log');
select t.eq(t.n(:'S1', 'ai_feedback_reviewed'), 2, '...and the student is told again');
-- ---------- 24. Lecturette practice (0042) ----------
select id as "LEC" from public.practice_items where bank_slug = 'lecturette' and key = 'lec-m-3' \gset
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers)
  values (:'S2', 'lecturette', 'test', 'lec-run-0001', json_build_array(json_build_object('itemId', :'LEC', 'response', E'PREPARATION NOTES\n- intro: water stress\n- causes, solutions\n\nWHAT I SAID\nI covered rainwater harvesting and drip irrigation.\n\nSPEAKING TIME: 2 min 40 s'))::jsonb);
insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers)
  values (:'S2', 'lecturette', 'test', 'lec-run-0002', json_build_array(json_build_object('itemId', :'LEC', 'response', 'short'))::jsonb);
reset role;
select t.eq((select count(*) from public.ai_jobs j join public.practice_attempts a on a.id = j.subject_id where a.client_key = 'lec-run-0001' and j.rubric_id = 'lecturette' and j.input->'items'->0->>'prompt' = 'Water conservation in India'), 1, 'a Lecturette is queued for AI feedback with its topic');
select t.eq((select count(*) from public.ai_jobs j join public.practice_attempts a on a.id = j.subject_id where a.client_key = 'lec-run-0002'), 0, 'a Lecturette with almost nothing written is not queued');
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.fails(format('insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers) values (%L, ''lecturette'', ''test'', ''lec-run-0003'', %L)', :'S2', json_build_array(json_build_object('itemId', :'TAT1', 'response', 'not a lecturette topic at all'))), 'only Lecturette topics can be answered in a Lecturette');
reset role;
update public.ai_jobs set status = 'running', locked_by = 'w-lec', locked_at = now(), attempts = attempts + 1
  where subject_id = (select id from public.practice_attempts where client_key = 'lec-run-0001');
select public.ai_complete_job((select j.id from public.ai_jobs j join public.practice_attempts a on a.id = j.subject_id where a.client_key = 'lec-run-0001'), 'w-lec', 'm',
  '[{"dimension":"structure","name":"Structure","rating":"developing","confidence":"medium","evidence":[],"note":"n"}]',
  '{"observation":"o","evidence":"e","impact":"i","improvement_action":"a","recommended_practice":"p"}', 'medium');
select t.eq((select count(*) from public.notifications where recipient_id = :'S2' and kind = 'ai_feedback_ready' and href = '/student/practice/lecturette/results/' || (select id from public.practice_attempts where client_key = 'lec-run-0001')), 1, 'notify: the student gets a link to their Lecturette feedback');
-- Every kind of AI feedback still notifies the student with its own link (guards later redefinitions).
select t.eq((select count(*) from (values ('practice_attempt', 'psychology-tat', '/student/practice/psychology/results/'), ('practice_attempt', 'lecturette', '/student/practice/lecturette/results/'), ('interview_session', 'interview', '/student/practice/interview/ai/'), ('diagnostic_attempt', 'diagnostic', '/student/diagnostic/')) v(st, rub, link)
  where position(link in pg_get_functiondef('public.notify_ai_feedback'::regproc)) > 0 and position(st in pg_get_functiondef('public.notify_ai_feedback'::regproc)) > 0), 4, 'AI feedback notifications cover psychology, Lecturette, interviews and the diagnostic');
-- ---------- 25. GTO Group Planning Exercise (0043) ----------
select id as "GPE" from public.practice_items where bank_slug = 'gpe' and key = 'gpe-3' \gset
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers)
  values (:'S2', 'gpe', 'test', 'gpe-run-0001', json_build_array(json_build_object('itemId', :'GPE', 'response', 'Priority 1: two of us cycle to the railway line to stop the train with a red cloth; one phones the station master. Priority 2: first aid at the car.'))::jsonb);
reset role;
select t.eq((select count(*) from public.ai_jobs j join public.practice_attempts a on a.id = j.subject_id where a.client_key = 'gpe-run-0001' and j.rubric_id = 'gto-gpe' and j.input->'items'->0->>'prompt' like 'Railway line at Daulatpur%'), 1, 'a planning exercise is queued for GTO planning feedback with its scenario');
update public.ai_jobs set status = 'running', locked_by = 'w-gpe', locked_at = now(), attempts = attempts + 1
  where subject_id = (select id from public.practice_attempts where client_key = 'gpe-run-0001');
select public.ai_complete_job((select j.id from public.ai_jobs j join public.practice_attempts a on a.id = j.subject_id where a.client_key = 'gpe-run-0001'), 'w-gpe', 'm',
  '[{"dimension":"prioritisation","name":"Prioritisation","rating":"strong","confidence":"medium","evidence":[],"note":"n"}]',
  '{"observation":"o","evidence":"e","impact":"i","improvement_action":"a","recommended_practice":"p"}', 'medium');
select t.eq((select count(*) from public.notifications where recipient_id = :'S2' and href = '/student/practice/gto/gpe/results/' || (select id from public.practice_attempts where client_key = 'gpe-run-0001')), 1, 'notify: the student gets a link to their planning feedback');
select t.eq((select count(*) from (values ('/student/practice/psychology/results/'), ('/student/practice/lecturette/results/'), ('/student/practice/gto/gpe/results/'), ('/student/practice/interview/ai/'), ('/student/diagnostic/')) v(link)
  where position(link in pg_get_functiondef('public.notify_ai_feedback'::regproc)) > 0), 5, 'AI feedback notifications still cover every kind after 0043');
select t.eq(case when position('gto-gpe' in pg_get_functiondef('public.cap_psychology_evaluations'::regproc)) > 0 and position('lecturette' in pg_get_functiondef('public.cap_psychology_evaluations'::regproc)) > 0 then 1 else 0 end, 1, 'planning feedback shares the daily practice cap');
-- ---------- 26. GTO Group Discussion with simulated participants (0044) ----------
select t.eq((select count(*) from public.practice_items where bank_slug = 'gd' and active), 20, 'seed: 20 Group Discussion topics (8 + 12 from 0045)');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.start_gd_session('gd-3') as "GD" \gset
select t.eq((select count(*) from public.gd_messages where session_id = :'GD' and seq = 1 and speaker = 'moderator' and body like '%Online classes can replace classroom teaching.%'), 1, 'a discussion opens with the moderator stating the topic');
select t.fails('select public.start_gd_session(''no-such-topic'')', 'a discussion needs a real topic');
select public.post_gd_message(:'GD', 'Online classes reach students in remote areas, but labs and sports need a classroom.');
select t.fails(format('select public.post_gd_message(%L, %L)', :'GD', 'And another point.'), 'the student waits for the others before speaking again');
select t.fails(format('select public.gd_append_replies(%L, (select id from public.gd_messages where session_id = %L and seq = 2), %L)', :'GD', :'GD', '[{"speaker":"arjun","text":"I disagree."}]'), 'students cannot write the simulated replies');
reset role;
select id as "GD_M2" from public.gd_messages where session_id = :'GD' and seq = 2 \gset
select t.eq((select count(*) from public.ai_jobs where kind = 'gd_turn' and subject_id = :'GD_M2' and jsonb_array_length(input->'messages') = 2), 1, 'a contribution queues simulated replies with the discussion so far');
update public.ai_jobs set status = 'running', locked_by = 'w-gd', locked_at = now(), attempts = attempts + 1 where subject_id = :'GD_M2';
select public.ai_complete_gd_turn((select id from public.ai_jobs where subject_id = :'GD_M2'), 'w-gd', '[{"speaker":"arjun","text":"But many villages still lack a steady internet connection."},{"speaker":"meera","text":"Hybrid classes could combine both."}]');
select t.eq((select count(*) from public.gd_messages where session_id = :'GD' and speaker in ('arjun', 'meera')), 2, 'the worker''s simulated replies join the discussion');
select t.fails(format('select public.ai_complete_gd_turn((select id from public.ai_jobs where subject_id = %L), %L, %L)', :'GD_M2', 'w-gd', '[]'), 'a finished reply job cannot be completed again');

select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.eq((select count(*) from public.gd_messages where session_id = :'GD'), 0, 'another student cannot read the discussion');
select t.fails(format('select public.post_gd_message(%L, %L)', :'GD', 'Hello there'), 'another student cannot join it');
select t.fails(format('select public.skip_gd_wait(%L)', :'GD'), 'another student cannot move it on');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.gd_messages where session_id = :'GD'), 4, 'their mentor reads the discussion');
select t.fails('select public.start_gd_session(''gd-1'')', 'a mentor cannot start a discussion');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.gd_sessions where id = :'GD'), 0, 'another academy''s mentor cannot');
reset role;

-- A reply job that gives up: the moderator moves the discussion on.
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.post_gd_message(:'GD', 'Hybrid is fine, but teachers need training for it.');
reset role;
update public.ai_jobs set status = 'dead' where kind = 'gd_turn' and subject_id = (select id from public.gd_messages where session_id = :'GD' and seq = 5);
select t.eq((select count(*) from public.gd_messages where session_id = :'GD' and seq = 6 and speaker = 'moderator'), 1, 'a failed reply job hands the floor to the moderator');
-- A stale reply (the student has moved on) is dropped.
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.post_gd_message(:'GD', 'The first step is a pilot in a few districts.');
select public.skip_gd_wait(:'GD');
reset role;
select t.eq((select count(*) from public.gd_messages where session_id = :'GD' and seq = 8 and speaker = 'moderator'), 1, '"Move on" lets the moderator take the floor');
update public.ai_jobs set status = 'running', locked_by = 'w-gd', locked_at = now(), attempts = attempts + 1 where subject_id = (select id from public.gd_messages where session_id = :'GD' and seq = 7);
select public.ai_complete_gd_turn((select id from public.ai_jobs where subject_id = (select id from public.gd_messages where session_id = :'GD' and seq = 7)), 'w-gd', '[{"speaker":"kabir","text":"Late reply."}]');
select t.eq((select count(*) from public.gd_messages where session_id = :'GD' and speaker = 'kabir'), 0, 'a late reply after the student moved on is dropped');

-- The last contribution ends the discussion and queues feedback on the student's contributions only.
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.post_gd_message(:'GD', 'To sum up: online helps reach, classrooms keep labs and teamwork.');
select t.eq((select count(*) from public.gd_sessions where id = :'GD' and status = 'active'), 1, 'the discussion continues until the last contribution');
reset role;
select public.gd_append_moderator(:'GD');
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.post_gd_message(:'GD', 'I agree with Meera: a hybrid model, starting with teacher training.');
select t.eq((select count(*) from public.gd_sessions where id = :'GD' and status = 'completed'), 1, 'the fifth contribution ends the discussion');
select t.fails(format('select public.post_gd_message(%L, %L)', :'GD', 'One more thing'), 'nothing can be added after it ends');
reset role;
select t.eq((select count(*) from public.ai_jobs where subject_type = 'gd_session' and subject_id = :'GD' and rubric_id = 'gto-gd' and jsonb_array_length(input->'items') = 5
  and input->'items'->1->>'prompt' like 'Topic: Online classes%Arjun (simulated): But many villages%'), 1, 'feedback is queued on the 5 contributions, each with what was said just before');
update public.ai_jobs set status = 'running', locked_by = 'w-gd', locked_at = now(), attempts = attempts + 1 where subject_type = 'gd_session' and subject_id = :'GD';
select public.ai_complete_job((select id from public.ai_jobs where subject_type = 'gd_session' and subject_id = :'GD'), 'w-gd', 'm',
  '[{"dimension":"building_on_others","name":"Building on others","rating":"developing","confidence":"medium","evidence":[],"note":"n"}]',
  '{"observation":"o","evidence":"e","impact":"i","improvement_action":"a","recommended_practice":"p"}', 'medium');
select t.eq((select count(*) from public.notifications where recipient_id = :'S1' and kind = 'ai_feedback_ready' and href = '/student/practice/gto/gd/' || :'GD'), 1, 'notify: the student gets a link to their discussion feedback');
select t.eq((select count(*) from (values ('/student/practice/psychology/results/'), ('/student/practice/lecturette/results/'), ('/student/practice/gto/gpe/results/'), ('/student/practice/gto/gd/'), ('/student/practice/interview/ai/'), ('/student/diagnostic/')) v(link)
  where position(link in pg_get_functiondef('public.notify_ai_feedback'::regproc)) > 0), 6, 'AI feedback notifications still cover every kind after 0044');
select t.eq((select count(*) from (values ('practice_attempt', 'lecturette', '/student/practice/lecturette/results/'), ('practice_attempt', 'gto-gpe', '/student/practice/gto/gpe/results/'), ('practice_attempt', 'psychology-wat', '/student/practice/psychology/results/'), ('gd_session', 'gto-gd', '/student/practice/gto/gd/'), ('interview_session', 'interview', '/student/practice/interview/ai/')) v(st, rub, link)
  where public.ai_feedback_link(st, rub, :'GD') = link || :'GD'), 5, 'a mentor''s review links to the right feedback page for every kind');
select t.eq(case when position('ai_feedback_link' in pg_get_functiondef('public.review_ai_evaluation(uuid, public.ai_review_verdict, text, jsonb)'::regprocedure)) > 0 then 1 else 0 end, 1, 'review notifications use the shared link function');

-- Six discussions a day.
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.start_gd_session('gd-1') from generate_series(1, 5);
select t.fails('select public.start_gd_session(''gd-2'')', 'a seventh discussion in a day is refused');
reset role;
-- ---------- 27. Independent mentors and academy moves (0024) ----------
\set INDIE '00000000-0000-4000-8000-0000000000c1'
-- A super admin's invite (service role): role mentor, no academy.
insert into auth.users (id, email, invited_at, raw_user_meta_data) values (:'INDIE', 'indie@x.test', now(), '{"role":"mentor","full_name":"Indie Mentor"}');
select t.eq((select count(*) from public.profiles where id = :'INDIE' and role = 'mentor' and academy_id is null), 1, 'an invite without an academy creates an independent mentor');
insert into auth.users (id, email, raw_user_meta_data) values ('00000000-0000-4000-8000-0000000000c2', 'fakementor@x.test', '{"role":"mentor"}');
select t.eq((select count(*) from public.profiles where id = '00000000-0000-4000-8000-0000000000c2' and role = 'student'), 1, 'a browser signup claiming mentor (no invite) is still a student');

select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.fails(format('insert into public.batch_mentors (batch_id, mentor_id) values (%L, %L)', :'BA', :'INDIE'), 'an academy admin cannot put an independent mentor on their batch');
select t.eq((select count(*) from public.profiles where id = :'INDIE'), 0, 'an academy admin cannot see independent mentors');
reset role;

select set_config('request.jwt.claim.sub', :'INDIE', false); set role authenticated;
select t.eq((select count(*) from public.batches), 0, 'independent mentor sees no batches');
select t.eq((select count(*) from public.batch_students), 0, '...no rosters');
select t.eq((select count(*) from public.profiles where role = 'student'), 0, '...no students');
select t.eq((select count(*) from public.sessions), 0, '...no sessions');
select t.eq((select count(*) from public.academies), 0, '...no academies');
select t.fails_with(format('select public.save_live_meeting(null, %L, %L, null, %L, null, t.ist(30, %L), t.ist(30, %L))', 'batch', :'BA', 'Indie call', '10:00', '11:00'), 'MT003', '...and cannot schedule for an academy batch');
insert into public.contents (title, category, type, status, body, created_by, owner_type, owner_id, visibility, target_role) values ('Indie notes', 'gto', 'article', 'draft', 'Mine.', :'INDIE', 'mentor', :'INDIE', 'assigned', 'student');
select t.eq((select count(*) from public.contents where created_by = :'INDIE'), 1, 'independent mentor creates their own content');
reset role;

-- A super admin moves mentor A out of academy A: their batch access goes with it.
select t.eq(t.cnt(format('select count(*) from public.batch_mentors where mentor_id = %L', :'MENT_A')), 2, 'mentor A teaches two batches before the move');
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
update public.profiles set academy_id = null where id = :'MENT_A';
update public.profiles set academy_id = :'AC_B' where id = :'S2';
reset role;
select t.eq(t.cnt(format('select count(*) from public.batch_mentors where mentor_id = %L', :'MENT_A')), 0, 'moving a mentor out drops their batch assignments');
select t.eq(t.cnt(format('select count(*) from public.batch_students where student_id = %L', :'S2')), 0, 'moving a student to another academy drops their old batch');
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.eq((select count(*) from public.batch_students where batch_id = :'BA'), 0, 'the now-independent mentor no longer reads the old roster');
select t.eq((select count(*) from public.profiles where id = :'S1'), 0, '...or its students');
reset role;

-- ---------- 28. Problem set (0046) ----------
select t.eq((select count(*) from public.practice_items where bank_slug = 'oir-problems' and active), 117, 'the problem set holds 117 original problems');
select t.eq((select count(*) from public.practice_items where bank_slug = 'oir-problems' and (difficulty is null or cardinality(tags) = 0 or guidance is null or source <> 'EliteCadet')), 0, 'every problem has a difficulty, tags, a solution and the EliteCadet label');
select t.fails('insert into public.practice_items (bank_slug, key, prompt, options, correct_option_id, difficulty) values (''oir-problems'', ''pr-bad'', ''Q'', ''[{"id":"a","label":"1"},{"id":"b","label":"2"}]'', ''a'', ''extreme'')', 'an unknown difficulty is refused');
select correct_option_id as "C1" from public.practice_items where bank_slug = 'oir-problems' and key = 'pr-001' \gset
select o ->> 'id' as "W1" from public.practice_items i, jsonb_array_elements(i.options) o where i.bank_slug = 'oir-problems' and i.key = 'pr-001' and o ->> 'id' <> i.correct_option_id limit 1 \gset
select correct_option_id as "C2" from public.practice_items where bank_slug = 'oir-problems' and key = 'pr-002' \gset
select correct_option_id as "C3" from public.practice_items where bank_slug = 'oir-problems' and key = 'pr-003' \gset
select id as "P1" from public.practice_items where bank_slug = 'oir-problems' and key = 'pr-001' \gset

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.practice_items where bank_slug = 'oir-problems'), 0, 'a student cannot read problem items or their answers directly');
select t.eq(case when (select count(*) from public.practice_items where bank_slug = 'oir-verbal-practice') > 0 then 1 else 0 end, 1, '...while other banks still read as before');
select t.eq((select count(*) from public.problem_list()), 117, 'the student lists every problem');
select t.eq((select count(*) from public.problem_list() where my_status is null and tried is null), 117, '...none tried, and no acceptance shown below 5 students');
select t.eq(case when public.problem_get('pr-001') ->> 'correctOptionId' is null and public.problem_get('pr-001') ->> 'solution' is null then 1 else 0 end, 1, 'an unsolved problem hides its answer and solution');
select t.eq(case when public.problem_get('pr-002') ->> 'prevKey' = 'pr-001' and public.problem_get('pr-002') ->> 'nextKey' = 'pr-003' then 1 else 0 end, 1, 'a problem links to the previous and next one');
select t.fails_with('select public.problem_get(''pr-999'')', 'P0002', 'an unknown problem is not found');
select t.eq(case when (public.problem_submit('pr-001', :'W1', 'key-s1-0001') ->> 'correct')::boolean = false then 1 else 0 end, 1, 'a wrong answer is marked wrong');
select t.eq(case when public.problem_submit('pr-001', :'W1', 'key-s1-0001') ->> 'correctOptionId' is null then 1 else 0 end, 1, '...a retry with the same key returns it again, still without the answer');
select t.eq((select count(*) from public.problem_submissions where student_id = :'S1'), 1, '...and records it once');
select t.fails_with('select public.problem_submit(''pr-001'', ''not-an-option'', ''key-s1-0002'')', '23514', 'an option from outside the problem is refused');
select t.fails_with(format('select public.problem_submit(%L, %L, %L)', 'pr-002', :'C2', 'key-s1-0001'), '22023', 'a request key reused for another problem is refused');
select t.fails(format('insert into public.problem_submissions (student_id, item_id, selected_option_id, correct, client_key) values (%L, %L, %L, true, %L)', :'S1', :'P1', :'C1', 'key-forged-01'), 'a student cannot write a submission directly');
select t.fails(format('insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers) values (%L, ''oir-problems'', ''test'', ''key-attempt-1'', %L)', :'S1', json_build_array(json_build_object('itemId', :'P1', 'optionId', :'C1'))), 'a timed attempt cannot be used to score problem-set answers');
select t.fails(format('insert into public.practice_answers (student_id, item_id, selected_option_id) values (%L, %L, %L)', :'S1', :'P1', :'C1'), '...nor a self-paced answer');
select t.fails_with('select public.problem_reveal(''pr-002'')', 'EC428', 'the solution opens only after a try');
select t.eq(case when public.problem_reveal('pr-001') ->> 'correctOptionId' = :'C1' then 1 else 0 end, 1, 'after a wrong try the student can open the solution');
select t.eq(case when public.problem_submit('pr-001', :'C1', 'key-s1-0003') ->> 'status' = 'solved_after_solution' then 1 else 0 end, 1, 'a correct answer after the solution is marked "solved after solution"');
select t.eq(case when public.problem_submit('pr-002', :'C2', 'key-s1-0004') ->> 'status' = 'solved' then 1 else 0 end, 1, 'a clean correct answer is solved');
select t.eq(case when public.problem_get('pr-002') ->> 'correctOptionId' = :'C2' then 1 else 0 end, 1, '...and the problem now shows its answer');
select t.eq((public.problem_stats() -> 'solved' ->> 'easy')::bigint, 1, 'stats count clean solves only');
select t.eq((public.problem_stats() -> 'total' ->> 'easy')::bigint + (public.problem_stats() -> 'total' ->> 'medium')::bigint + (public.problem_stats() -> 'total' ->> 'hard')::bigint, 117, '...out of every problem');
select t.eq((select count(*) from public.problem_leaderboard('all')), 0, 'a student who has not opted in is not on the leaderboard');
insert into public.problem_leaderboard_optins (student_id) values (:'S1');
select t.eq((select count(*) from public.problem_leaderboard('all') where name = 'Student' and solved = 1 and is_me), 1, 'after opting in: first name only, clean solves only');
select t.eq((select count(*) from public.problem_leaderboard('week') where is_me), 1, '...this week too');
select t.fails('select * from public.problem_leaderboard(''year'')', 'an unknown leaderboard period is refused');
reset role;

select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select public.problem_submit('pr-002', :'C2', 'key-s3-0001');
select public.problem_submit('pr-003', :'C3', 'key-s3-0002');
select t.eq((select count(*) from public.problem_submissions where student_id = :'S1'), 0, 'a student cannot read another student''s submissions');
insert into public.problem_leaderboard_optins (student_id) values (:'S3');
select t.eq((select rank from public.problem_leaderboard('all') where is_me)::bigint, 1, 'another academy''s student ranks by solved count');
select t.eq((select count(*) from public.problem_leaderboard('all')), 2, '...and sees both opted-in students');
reset role;
-- 30 answers in the last minute: the next is refused.
insert into public.problem_submissions (student_id, item_id, selected_option_id, correct, client_key)
select :'S3', :'P1', :'C1', true, 'key-flood-' || g from generate_series(1, 30) g;
select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select t.fails_with(format('select public.problem_submit(%L, %L, %L)', 'pr-001', :'C1', 'key-s3-0099'), 'EC429', 'more than 30 answers a minute is refused');
reset role;

select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq(case when (select count(*) from public.problem_submissions where student_id = :'S3') > 0 then 1 else 0 end, 1, 'a batch mentor reads their mentee''s submissions');
select t.eq(case when (public.problem_stats(:'S3') -> 'solved') is not null then 1 else 0 end, 1, '...and their problem stats');
select t.fails(format('select public.problem_stats(%L)', :'S1'), '...but not another academy''s student');
select t.fails(format('select public.problem_submit(%L, %L, %L)', 'pr-001', :'C1', 'key-mentor-01'), 'a mentor cannot submit answers');
reset role;

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
delete from public.problem_leaderboard_optins where student_id = :'S1';
select t.eq((select count(*) from public.problem_leaderboard('all') where is_me), 0, 'opting out removes the student at once');
reset role;

select set_config('request.jwt.claim.sub', :'S4', false); set role authenticated;
select t.fails(format('select public.problem_submit(%L, %L, %L)', 'pr-001', :'C1', 'key-s4-0001'), 'an under-18 without guardian consent cannot submit');
select t.fails(format('insert into public.problem_leaderboard_optins (student_id) values (%L)', :'S4'), '...or join the leaderboard');
reset role;

-- ---------- 29. Weekly contest (0047) ----------
select t.eq((select count(*) from public.practice_items where bank_slug = 'oir-contest' and active and source = 'EliteCadet' and difficulty is not null), 240, 'the contest bank holds 240 original questions (12 weekly contests)');
select t.eq((select count(distinct prompt) from public.practice_items where bank_slug = 'oir-contest'), 240, '...no two of them alike');
-- A code question with only the example word changed asks the same thing ("How is RIFLE written?" → the same answer).
select t.eq((select count(*) from (
    select substring(i.prompt from '(?:How is|code for) ([A-Z]+)') as word, o ->> 'label' as answer
    from public.practice_items i cross join lateral jsonb_array_elements(i.options) o
    where i.bank_slug = 'oir-contest' and 'coding-decoding' = any(i.tags) and o ->> 'id' = i.correct_option_id
    group by 1, 2 having count(*) > 1) d), 0, '...and no code question asks for the same coded word twice');
select t.eq((select count(*) from (select (i.position - 1) / 20 as wk from public.practice_items i where i.bank_slug = 'oir-contest' group by 1
  having count(*) filter (where difficulty = 'easy') = 7 and count(*) filter (where difficulty = 'medium') = 9 and count(*) filter (where difficulty = 'hard') = 4) x), 12, '...each week 7 easy, 9 medium and 4 hard');
select t.eq((select count(*) from public.practice_items i join public.practice_items p on p.prompt = i.prompt and p.bank_slug = 'oir-problems' where i.bank_slug = 'oir-contest'), 0, '...none of them repeats a problem-set question');

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.practice_items where bank_slug = 'oir-contest'), 0, 'a student cannot read contest questions directly');
select t.eq((select count(*) from public.problem_list()), 117, '...and they never appear in the problem set');
select public.contest_current() ->> 'id' as "CT1" \gset
select t.eq(case when public.contest_current() ->> 'number' = '1' and (public.contest_current() ->> 'questionCount')::int = 20 then 1 else 0 end, 1, 'the first visit creates this week''s contest #1 with 20 questions');
select t.eq(case when public.contest_current() ->> 'id' = :'CT1' then 1 else 0 end, 1, '...later visits get the same contest');
select t.eq(case when extract(isodow from ((public.contest_current() ->> 'startsAt')::timestamptz at time zone 'Asia/Kolkata')) = 6
  and ((public.contest_current() ->> 'startsAt')::timestamptz at time zone 'Asia/Kolkata')::time = '00:00'
  and ((public.contest_current() ->> 'endsAt')::timestamptz - (public.contest_current() ->> 'startsAt')::timestamptz) = interval '2 days' then 1 else 0 end, 1, 'it opens Saturday 00:00 IST and runs for the weekend');
select t.eq((select count(*) from public.contest_items), 0, 'a student cannot read which questions a contest holds');
reset role;
select t.eq((select count(*) from public.contests), 1, 'only one contest exists for the week');
select t.eq((select count(*) from public.contest_items ci join public.practice_items i on i.id = ci.item_id where i.key between 'ct-001' and 'ct-020'), 20, '...made of the first 20 unused contest questions');
-- Open it now for the checks below.
update public.contests set starts_at = now() - interval '1 hour', ends_at = now() + interval '2 days' where id = :'CT1';
select i.id as "I1", i.key as "K1", i.correct_option_id as "CK1" from public.contest_items ci join public.practice_items i on i.id = ci.item_id where ci.contest_id = :'CT1' and ci.position = 1 \gset
select i.key as "K2", i.correct_option_id as "CK2", (select o ->> 'id' from jsonb_array_elements(i.options) o where o ->> 'id' <> i.correct_option_id limit 1) as "WK2" from public.contest_items ci join public.practice_items i on i.id = ci.item_id where ci.contest_id = :'CT1' and ci.position = 2 \gset

select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails_with(format('select public.contest_sheet(%L)', :'CT1'), 'EC428', 'questions stay hidden until the student starts');
select t.eq(case when public.contest_start(:'CT1') -> 'entry' ->> 'finished' = 'false' then 1 else 0 end, 1, 'a student starts the contest');
select public.contest_start(:'CT1') -> 'entry' ->> 'startedAt' as "ST1" \gset
select t.eq(case when public.contest_start(:'CT1') -> 'entry' ->> 'startedAt' = :'ST1' then 1 else 0 end, 1, '...starting again resumes the same attempt');
select t.eq((select count(*) from public.contest_entries where student_id = :'S1'), 1, '...one attempt only');
select t.eq(jsonb_array_length(public.contest_sheet(:'CT1') -> 'questions'), 20, 'the student sees 20 questions');
select t.eq((select count(*) from jsonb_array_elements(public.contest_sheet(:'CT1') -> 'questions') q where q ->> 'correctOptionId' is not null or q ->> 'solution' is not null or q ->> 'correct' is not null), 0, '...with no answers or solutions while the contest is open');
select t.eq((public.contest_answer(:'CT1', :'K1', :'CK1') ->> 'answered')::int, 1, 'an answer is saved');
select public.contest_answer(:'CT1', :'K2', :'WK2');
select t.eq((public.contest_answer(:'CT1', :'K2', :'CK2') ->> 'answered')::int, 2, '...and can be changed before finishing');
select t.fails('select * from public.contest_answers', 'a student cannot read the answers table during the contest (so they cannot check their picks)');
select t.eq((select count(*) from pg_catalog.pg_attribute where attrelid = 'public.contest_answers'::regclass and attname = 'correct' and not attisdropped), 0, '...and no answer row stores whether it is right');
select t.fails_with(format('select public.contest_answer(%L, %L, %L)', :'CT1', :'K1', 'not-an-option'), '23514', 'an option from outside the question is refused');
select t.fails_with(format('select public.contest_answer(%L, %L, %L)', :'CT1', 'pr-001', :'CK1'), 'P0002', 'a question from outside the contest is refused');
select t.fails(format('insert into public.contest_answers (contest_id, student_id, item_id, selected_option_id) values (%L, %L, %L, %L)', :'CT1', :'S1', :'I1', :'CK1'), 'a student cannot write an answer directly');
select t.fails(format('update public.contest_entries set started_at = now() where student_id = %L', :'S1'), 'a student cannot change their start time');
select t.eq(case when public.contest_finish(:'CT1') -> 'entry' ->> 'score' = '2' and public.contest_finish(:'CT1') -> 'entry' ->> 'rank' = '1' then 1 else 0 end, 1, 'finishing shows the score and rank');
select t.fails_with(format('select public.contest_answer(%L, %L, %L)', :'CT1', :'K1', :'CK1'), 'EC408', 'no answers after finishing');
select t.eq((select count(*) from jsonb_array_elements(public.contest_sheet(:'CT1') -> 'questions') q where q ->> 'correctOptionId' is not null), 0, '...and answers stay hidden until the contest closes');
select t.eq((select count(*) from public.contest_ranking(:'CT1') where is_me and name = 'Cadet' and score = 2), 1, 'a student not on the leaderboard ranks as "Cadet"');
reset role;

select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select public.contest_start(:'CT1');
select public.contest_answer(:'CT1', :'K1', :'CK1');
select t.eq((select count(*) from public.contest_entries where student_id = :'S1'), 0, 'a student cannot read another student''s entry');
reset role;
-- S3's 30 minutes run out.
update public.contest_entries set started_at = now() - interval '31 minutes' where contest_id = :'CT1' and student_id = :'S3';
select set_config('request.jwt.claim.sub', :'S3', false); set role authenticated;
select t.fails_with(format('select public.contest_answer(%L, %L, %L)', :'CT1', :'K2', :'CK2'), 'EC408', 'answers after the 30 minutes are refused');
select t.eq(case when public.contest_current() -> 'entry' ->> 'finished' = 'true' and public.contest_current() -> 'entry' ->> 'seconds' = '1800' then 1 else 0 end, 1, '...the attempt counts as finished at the deadline');
select t.eq((select count(*) from public.contest_ranking(:'CT1') where is_me and rank = 2 and name = 'Student' and score = 1), 1, 'a student on the leaderboard shows by first name, ranked by score');
select t.eq((select count(*) from public.contest_ranking(:'CT1')), 2, '...everyone who finished is ranked');
reset role;

select set_config('request.jwt.claim.sub', :'MENT_B', false); set role authenticated;
select t.eq((select count(*) from public.contest_entries where student_id = :'S3'), 1, 'a batch mentor reads their mentee''s contest entry');
select t.fails('select * from public.contest_answers', '...but cannot read contest answers directly');
select t.fails_with(format('select public.contest_start(%L)', :'CT1'), '42501', 'a mentor cannot take part');
reset role;

select set_config('request.jwt.claim.sub', :'S4', false); set role authenticated;
select t.fails(format('select public.contest_start(%L)', :'CT1'), 'an under-18 without guardian consent cannot take part');
reset role;

-- The contest closes.
update public.contests set starts_at = now() - interval '2 days', ends_at = now() - interval '1 minute' where id = :'CT1';
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.fails_with(format('select public.contest_start(%L)', :'CT1'), 'EC425', 'a closed contest cannot be started');
select t.eq((select count(*) from jsonb_array_elements(public.contest_sheet(:'CT1') -> 'questions') q where q ->> 'correctOptionId' is not null and jsonb_array_length(q -> 'solution') > 0), 20, 'after it closes anyone can review every answer and solution');
select t.eq(case when public.contest_current() ->> 'state' = 'closed' and (public.contest_current() ->> 'participants')::int = 2 then 1 else 0 end, 1, '...and it shows as closed with its participants');
select t.eq(jsonb_array_length(public.contest_list()), 1, 'past contests are listed');
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from jsonb_array_elements(public.contest_sheet(:'CT1') -> 'questions') q where (q ->> 'correct')::boolean), 2, 'an entrant sees which of their answers were right');
reset role;
-- An answer key is corrected after the contest: results follow the new key.
update public.practice_items set correct_option_id = :'WK2' where key = :'K2' and bank_slug = 'oir-contest';
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq((select count(*) from public.contest_ranking(:'CT1') where is_me and score = 1), 1, 'fixing an answer key rescores the contest');
reset role;
update public.practice_items set correct_option_id = :'CK2' where key = :'K2' and bank_slug = 'oir-contest';

-- With fewer than 20 unused questions there is no contest.
update public.practice_items set active = false where bank_slug = 'oir-contest' and key > 'ct-020';
delete from public.contests where id = :'CT1';
update public.practice_items set active = false where bank_slug = 'oir-contest' and key = 'ct-020';
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.eq(case when public.contest_current() is null then 1 else 0 end, 1, 'fewer than 20 unused questions: no contest this week');
reset role;
update public.practice_items set active = true where bank_slug = 'oir-contest';

-- ---------- 30. Consent for students who signed up on their own (0048) ----------
\set S5 '00000000-0000-4000-8000-0000000000a8'
\set S6 '00000000-0000-4000-8000-0000000000a9'
insert into auth.users (id, email, raw_user_meta_data) values (:'S5', 's5@x.test', '{"full_name":"Solo Five"}'), (:'S6', 's6@x.test', '{"full_name":"Solo Six"}');
select t.eq((select count(*) from public.profiles where id in (:'S5', :'S6') and role = 'student' and academy_id is null), 2, 'self-signup: students with no academy');
select set_config('request.jwt.claim.sub', :'S5', false); set role authenticated;
select t.eq(case when public.set_my_date_of_birth((current_date - interval '16 years')::date) = 'needs_consent' then 1 else 0 end, 1, 'a 16-year-old with no academy needs guardian consent');
select t.fails('select public.save_student_preferences(''nda'', null, ''just_starting'', ''en'', 60, null)', '...and is paused until it is recorded');
reset role;
select t.eq((select count(*) from public.notifications where kind = 'consent_needed' and ref_id = :'S5' and href = '/admin/users/' || :'S5'),
  (select count(*) from public.profiles where role = 'super_admin' and status = 'active'), 'notify: every active super admin is asked for consent');
select t.eq((select count(*) from public.notifications n join public.profiles p on p.id = n.recipient_id where n.ref_id = :'S5' and p.role <> 'super_admin'), 0, '...and nobody else');
select set_config('request.jwt.claim.sub', :'ADMIN_A', false); set role authenticated;
select t.fails(format('select public.record_guardian_consent(%L, ''Parent'', ''mother'', ''signed_paper_form'')', :'S5'), 'an academy admin cannot record consent for a student outside their academy');
select t.fails(format('select public.correct_date_of_birth(%L, %L, ''Typo'')', :'S5', (current_date - interval '20 years')::date), '...or correct their date of birth');
reset role;
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select t.eq(case when public.consent_status(:'S5') = 'needs_consent' then 1 else 0 end, 1, 'a super admin sees the student is waiting for consent');
select public.correct_date_of_birth(:'S5', (current_date - interval '17 years')::date, 'Typo at signup');
select t.eq(case when public.consent_status(:'S5') = 'needs_consent' then 1 else 0 end, 1, 'a super admin corrects the date of birth (still under 18, still waiting)');
select public.record_guardian_consent(:'S5', 'Asha Five', 'mother', 'signed_digital_form');
select t.eq(case when public.consent_status(:'S5') = 'ok' then 1 else 0 end, 1, 'a super admin records the guardian''s consent');
reset role;
select t.eq((select count(*) from public.audit_log where target_id = :'S5' and actor_id = :'SUPER' and action in ('consent.recorded', 'consent.dob_corrected')), 2, '...both audited');
select t.eq((select count(*) from public.notifications where recipient_id = :'S5' and kind = 'consent_recorded' and body like 'The EliteCadet team recorded%'), 1, 'notify: the student is told the EliteCadet team recorded it');
select set_config('request.jwt.claim.sub', :'S5', false); set role authenticated;
select public.save_student_preferences('nda', null, 'just_starting', 'en', 60, null);
reset role;
select t.eq((select count(*) from public.student_profiles where user_id = :'S5'), 1, 'with consent the student with no academy can start');

-- A student still waiting for consent joins an academy: its admins are told too.
select set_config('request.jwt.claim.sub', :'S6', false); set role authenticated;
select public.set_my_date_of_birth((current_date - interval '15 years')::date);
reset role;
select t.eq((select count(*) from public.notifications where kind = 'consent_needed' and ref_id = :'S6' and recipient_id = :'ADMIN_B'), 0, 'before joining, no academy admin is told');
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
update public.profiles set academy_id = :'AC_B' where id = :'S6';
reset role;
select t.eq((select count(*) from public.notifications where kind = 'consent_needed' and ref_id = :'S6' and recipient_id = :'ADMIN_B' and href = '/academy/students/' || :'S6'), 1, 'notify: a waiting student who joins an academy is flagged to its admin');
select t.eq((select count(*) from public.notifications where kind = 'consent_needed' and ref_id = :'S1' and recipient_id = :'ADMIN_B'), 0, '...but not students who don''t need consent');
select set_config('request.jwt.claim.sub', :'ADMIN_B', false); set role authenticated;
select public.record_guardian_consent(:'S6', 'Ravi Six', 'father', 'signed_paper_form');
select t.eq(case when public.consent_status(:'S6') = 'ok' then 1 else 0 end, 1, '...who can then record consent');
reset role;
select t.eq((select count(*) from public.notifications where recipient_id = :'S6' and kind = 'consent_recorded' and body like 'Your academy recorded%'), 1, 'notify: the student is told their academy recorded it');

-- ---------- 31. The consent gate covers live meetings, GD and interview turns (0049) ----------
-- Live meeting: e5 is in the live meeting's batch. Without consent they can't join, read or post.
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e5', false); set role authenticated;
select t.eq((select count(*) from (select public.can_join_live_meeting(:'MLIVE', auth.uid()) ok) x where ok), 1, 'with consent a batch student may join the live meeting');
select t.eq(case when (select count(*) from public.live_meeting_messages where session_id = :'MLIVE') > 0 then 1 else 0 end, 1, '...and read its chat');
reset role;
update public.student_consents set date_of_birth = (current_date - interval '16 years')::date where student_id = '00000000-0000-4000-8000-0000000000e5';
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000e5', false); set role authenticated;
select t.eq((select count(*) from (select public.can_join_live_meeting(:'MLIVE', auth.uid()) ok) x where ok), 0, 'an under-18 without consent cannot join a live meeting');
select t.eq((select count(*) from public.live_meeting_messages where session_id = :'MLIVE'), 0, '...or read its chat');
select t.fails_with(format('select * from public.post_live_meeting_message(%L, %L)', :'MLIVE', 'hello'), '42501', '...or post in it');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_C', false); set role authenticated;
select t.eq((select count(*) from (select public.can_join_live_meeting(:'MLIVE', '00000000-0000-4000-8000-0000000000e5') ok) x where ok), 0, 'the host sees they cannot join either');
reset role;
update public.student_consents set date_of_birth = '2000-01-01' where student_id = '00000000-0000-4000-8000-0000000000e5';

-- GD and AI interview turns: S1 loses consent (as if withdrawn) mid-way.
select id as "GD_OPEN" from public.gd_sessions where student_id = :'S1' and status = 'active' order by created_at limit 1 \gset
select id as "INT_T2" from public.interview_turns where session_id = :'INT_S' and seq = 2 \gset
update public.student_consents set date_of_birth = (current_date - interval '16 years')::date where student_id = :'S1';
select count(*) as "GD_N" from public.gd_messages where session_id = :'GD_OPEN' \gset
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails_with(format('select public.post_gd_message(%L, %L)', :'GD_OPEN', 'My first point is about teamwork.'), '42501', 'an under-18 without consent cannot add to a Group Discussion');
select t.fails_with(format('select public.skip_gd_wait(%L)', :'GD_OPEN'), '42501', '...or move it on');
select t.fails_with(format('select public.answer_interview_turn(%L, %L)', :'INT_T2', 'I read about history.'), '42501', '...or answer an AI interview question');
select t.fails_with(format('select public.skip_interview_wait(%L)', :'INT_S'), '42501', '...or skip to the next one');
reset role;
select t.eq((select count(*) from public.gd_messages where session_id = :'GD_OPEN'), :GD_N, '...and nothing was stored');
select t.eq((select count(*) from public.interview_turns where id = :'INT_T2' and answered_at is null), 1, '...for the interview either');
update public.student_consents set date_of_birth = '2000-01-01' where student_id = :'S1';
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select public.answer_interview_turn(:'INT_T2', 'I read about history.');
reset role;
select t.eq((select count(*) from public.interview_turns where id = :'INT_T2' and answered_at is not null), 1, 'with consent in place the answer is accepted');

-- ---------- 32. Contest question supply for the super admin (0049) ----------
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select t.eq((public.contest_questions_left() ->> 'unused')::int, 240, 'the bank editor sees 240 unused contest questions');
select t.eq((public.contest_questions_left() ->> 'weeks')::int, 12, '...enough for 12 weekly contests');
reset role;
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails_with('select public.contest_questions_left()', '42501', 'a student cannot read the question supply');
select public.contest_current();
reset role;
select set_config('request.jwt.claim.sub', :'SUPER', false); set role authenticated;
select t.eq(case when (public.contest_questions_left() ->> 'weeks')::int = 11 and (public.contest_questions_left() ->> 'thisWeekCreated')::boolean then 1 else 0 end, 1, '...this week''s contest takes 20: 11 weeks left');
reset role;

-- ---------- 33. AI feedback recovery (0050) ----------
-- A fresh attempt id for this section (S2 is an adult student in academy A, mentored by MENT_A).
select public.enqueue_ai_evaluation('practice_attempt', gen_random_uuid(), :'S2', 'lecturette', 1, '{"items":[{"prompt":"Topic","response":"My talk"}]}') as "RJOB" \gset
select subject_id as "RSUBJ" from public.ai_jobs where id = :'RJOB' \gset
select t.eq((select count(*) from public.ai_jobs where id = :'RJOB' and student_retries = 0), 1, 'a new feedback job starts with no student retries');
update public.ai_jobs set status = 'running', locked_by = 'w-retry', locked_at = now(), attempts = max_attempts where id = :'RJOB';
select public.ai_fail_job(:'RJOB', 'w-retry', 'provider_error', true);
select t.eq((select count(*) from public.ai_jobs where id = :'RJOB' and status = 'dead'), 1, 'feedback job dies after its last attempt');
select t.eq((select count(*) from public.notifications where recipient_id = :'S2' and ref_id = :'RJOB' and title = 'We couldn''t prepare your feedback' and body like 'Tap to try again%' and href = '/student/practice/lecturette/results/' || :'RSUBJ'), 1, 'notify: student told feedback failed, with a link to try again');
select date_of_birth as "S2DOB" from public.student_consents where student_id = :'S2' \gset
update public.student_consents set date_of_birth = (current_date - interval '16 years')::date where student_id = :'S2';
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.fails(format('select public.retry_my_ai_feedback(%L)', :'RJOB'), 'an under-18 without guardian consent cannot retry');
reset role;
update public.student_consents set date_of_birth = :'S2DOB' where student_id = :'S2';
select set_config('request.jwt.claim.sub', :'S1', false); set role authenticated;
select t.fails(format('select public.retry_my_ai_feedback(%L)', :'RJOB'), 'another student cannot retry someone else''s feedback');
reset role;
select set_config('request.jwt.claim.sub', :'MENT_A', false); set role authenticated;
select t.fails(format('select public.retry_my_ai_feedback(%L)', :'RJOB'), 'their mentor cannot retry it either');
reset role;
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.fails(format('update public.ai_jobs set status = %L where id = %L', 'queued', :'RJOB'), 'a student cannot re-queue a job directly');
select t.eq((select count(*) from public.ai_jobs where id = :'RJOB' and public.retry_my_ai_feedback(:'RJOB') = 'queued'), 1, 'the student retries their failed feedback');
select t.eq((select count(*) from public.ai_jobs where id = :'RJOB' and status = 'queued' and attempts = 0 and student_retries = 1), 1, '...it is queued again with fresh worker attempts');
select t.eq((select count(*) from public.ai_jobs where id = :'RJOB' and public.retry_my_ai_feedback(:'RJOB') = 'pending'), 1, 'a double tap while queued changes nothing');
select t.eq((select student_retries from public.ai_jobs where id = :'RJOB'), 1, '...and does not use up a retry');
select t.fails('select public.retry_my_ai_feedback(gen_random_uuid())', 'an unknown job is refused');
reset role;
-- Fail twice more (retries 2 and 3), then the cap holds.
update public.ai_jobs set status = 'running', locked_by = 'w-retry', locked_at = now(), attempts = max_attempts where id = :'RJOB';
select public.ai_fail_job(:'RJOB', 'w-retry', 'provider_error', false);
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select public.retry_my_ai_feedback(:'RJOB');
reset role;
update public.ai_jobs set status = 'running', locked_by = 'w-retry', locked_at = now(), attempts = max_attempts where id = :'RJOB';
select public.ai_fail_job(:'RJOB', 'w-retry', 'provider_error', false);
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select public.retry_my_ai_feedback(:'RJOB');
reset role;
update public.ai_jobs set status = 'running', locked_by = 'w-retry', locked_at = now(), attempts = max_attempts where id = :'RJOB';
select public.ai_fail_job(:'RJOB', 'w-retry', 'provider_error', false);
select t.eq((select count(*) from public.notifications where recipient_id = :'S2' and ref_id = :'RJOB'), 4, 'the student is told each time it fails (1 + 3 retries)');
select t.eq((select count(*) from public.notifications where recipient_id = :'S2' and ref_id = :'RJOB' and body like 'Your answers are saved. Feedback isn''t available%'), 1, '...the last one does not offer another try');
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.fails(format('select public.retry_my_ai_feedback(%L)', :'RJOB'), 'retries are capped at 3 per attempt');
reset role;
-- Feedback that was prepared cannot be queued again.
update public.ai_jobs set status = 'running', locked_by = 'w-retry', locked_at = now() where id = :'RJOB';
select public.ai_complete_job(:'RJOB', 'w-retry', 'm',
  '[{"dimension":"structure","rating":"developing","confidence":"medium","evidence":["My talk"],"note":"n"}]',
  '{"observation":"o","evidence":"e","impact":"i","improvement_action":"a","recommended_practice":"p"}', 'medium');
update public.ai_jobs set student_retries = 0 where id = :'RJOB';
select set_config('request.jwt.claim.sub', :'S2', false); set role authenticated;
select t.fails(format('select public.retry_my_ai_feedback(%L)', :'RJOB'), 'feedback that was prepared cannot be queued again');
reset role;

\echo
\echo ALL CHECKS PASSED
