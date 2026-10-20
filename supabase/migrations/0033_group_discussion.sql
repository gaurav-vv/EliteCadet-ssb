-- SSB Academy — GTO Group Discussion with AI-simulated participants
-- (PRD §11.3, §18.7, FR-GTO-03). Run AFTER 0032.
--
--  * A 'gd' bank of discussion topics, editable in Practice Banks.
--  * A discussion is a sequence of messages: a moderator, the student, and
--    three simulated participants (Arjun, Meera, Kabir). They are always
--    labelled "simulated" in the app; they are not real people.
--  * After each contribution from the student the worker writes one or two
--    replies from the simulated participants (job kind 'gd_turn'). After the
--    student's last contribution the discussion ends and is queued for
--    feedback with the 'gto-gd' v1 rubric, judged on the student's
--    contributions only.
--  * The AI never blocks practice: if replies can't be written, the
--    moderator moves the discussion on with a neutral prompt — automatically
--    when the job gives up, or when the student chooses "Move on".
--  * Students write only through the functions below; reads follow the usual
--    rule (the student, and the mentors of their batch). Six discussions a
--    day per student (each one runs several AI calls).
--  * Also fixes the link in a mentor-review notification (0030): Lecturette
--    and planning feedback linked to the psychology results page.
--  * The functions below extend 0032's / 0030's versions — never older ones.

insert into public.practice_banks (slug, title, item_kind) values ('gd', 'Group Discussion topics', 'response');

insert into public.practice_items (bank_slug, key, position, prompt) values
  ('gd', 'gd-1', 1, 'Social media does young people more harm than good.'),
  ('gd', 'gd-2', 2, 'A year of national service should be compulsory for every young Indian.'),
  ('gd', 'gd-3', 3, 'Online classes can replace classroom teaching.'),
  ('gd', 'gd-4', 4, 'Electric vehicles are the answer to air pollution in Indian cities.'),
  ('gd', 'gd-5', 5, 'Sport deserves as much time in schools as academics.'),
  ('gd', 'gd-6', 6, 'Artificial intelligence will create more jobs in India than it takes away.'),
  ('gd', 'gd-7', 7, 'Tourism does the Himalayan states more good than harm.'),
  ('gd', 'gd-8', 8, 'Cities, not villages, should be the focus of India''s development.');

create table public.gd_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  topic_key text not null,
  topic text not null,
  max_turns integer not null default 5,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint gd_sessions_status check (status in ('active', 'completed')),
  constraint gd_sessions_max check (max_turns between 3 and 8),
  constraint gd_sessions_topic check (char_length(topic) between 5 and 300)
);

create index gd_sessions_student_idx on public.gd_sessions (student_id, created_at desc);

create table public.gd_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.gd_sessions(id) on delete cascade,
  seq integer not null,
  speaker text not null,
  body text not null,
  created_at timestamptz not null default now(),
  constraint gd_messages_seq unique (session_id, seq),
  constraint gd_messages_speaker check (speaker in ('moderator', 'student', 'arjun', 'meera', 'kabir')),
  constraint gd_messages_body check (char_length(btrim(body)) between 2 and 1500)
);

alter table public.gd_sessions enable row level security;
alter table public.gd_messages enable row level security;

create policy "gd_sessions_own_read" on public.gd_sessions for select using (student_id = auth.uid());
create policy "gd_sessions_mentor_read" on public.gd_sessions for select using (public.is_my_mentee(student_id));
create policy "gd_messages_read" on public.gd_messages for select using (
  exists (select 1 from public.gd_sessions s where s.id = session_id and (s.student_id = auth.uid() or public.is_my_mentee(s.student_id)))
);
revoke insert, update, delete on public.gd_sessions, public.gd_messages from authenticated, anon;
grant select on public.gd_sessions, public.gd_messages to authenticated;

create trigger consent_gate before insert or update on public.gd_sessions for each row execute function public.require_student_consent('student_id');

alter table public.ai_jobs drop constraint ai_jobs_kind;
alter table public.ai_jobs add constraint ai_jobs_kind check (kind in ('evaluation', 'interview_question', 'session_briefing', 'mentor_reply', 'gd_turn'));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create function public.gd_speaker_label(p_speaker text)
returns text
language sql immutable
as $$
  select case p_speaker
    when 'student' then 'You'
    when 'moderator' then 'Moderator'
    else initcap(p_speaker) || ' (simulated)' end
$$;

-- What the worker sees while the discussion runs: the topic and the last 20 messages.
create function public.gd_turn_input(p_session uuid)
returns jsonb
language sql
stable
security definer set search_path = public
as $$
  select jsonb_build_object(
    'session', jsonb_build_object('topic', s.topic, 'max_turns', s.max_turns,
                                  'student_turns', (select count(*) from public.gd_messages where session_id = s.id and speaker = 'student')),
    'messages', coalesce((select jsonb_agg(jsonb_build_object('speaker', m.speaker, 'text', left(m.body, 1500)) order by m.seq)
                          from (select * from public.gd_messages where session_id = s.id order by seq desc limit 20) m), '[]'::jsonb))
  from public.gd_sessions s
  where s.id = p_session;
$$;

-- What feedback sees at the end: each of the student's contributions, with
-- the topic and the (up to) three messages just before it as its prompt.
create function public.gd_feedback_input(p_session uuid)
returns jsonb
language sql
stable
security definer set search_path = public
as $$
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'prompt', 'Topic: ' || s.topic || E'\n\nJust before the student spoke:\n' ||
                  coalesce((select string_agg(public.gd_speaker_label(p.speaker) || ': ' || left(p.body, 500), E'\n' order by p.seq)
                            from (select * from public.gd_messages where session_id = s.id and seq < m.seq order by seq desc limit 3) p), '(the discussion had just opened)'),
        'response', m.body) order by m.seq)
      from public.gd_messages m where m.session_id = s.id and m.speaker = 'student'), '[]'::jsonb),
    'context', jsonb_build_object('test', 'gd', 'topic', s.topic))
  from public.gd_sessions s
  where s.id = p_session;
$$;

-- The moderator's neutral prompts, used when simulated replies can't be written.
create function public.gd_moderator_prompt(p_session uuid)
returns text
language sql
stable
security definer set search_path = public
as $$
  select (array[
    'Let''s hear a different angle. What would be the most practical first step?',
    'Who is affected most by this, and how?',
    'Can someone give an example from India that supports their view?',
    'What are the strongest arguments on the other side?',
    'We are halfway through. Can someone sum up where the group agrees so far?',
    'What would you recommend if you had to decide today?'
  ])[1 + (select count(*) from public.gd_messages where session_id = p_session and speaker = 'moderator')::int % 6];
$$;

-- Append simulated replies after the student's contribution p_after, only if
-- it is still the latest message (a stale job never talks over the student).
create function public.gd_append_replies(p_session uuid, p_after uuid, p_replies jsonb)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  s public.gd_sessions%rowtype;
  last public.gd_messages%rowtype;
  r jsonb;
  n integer;
begin
  select * into s from public.gd_sessions where id = p_session for update;
  if not found or s.status <> 'active' then
    return false;
  end if;
  select * into last from public.gd_messages where session_id = p_session order by seq desc limit 1;
  if last.id is distinct from p_after or last.speaker <> 'student' then
    return false;
  end if;
  if jsonb_typeof(p_replies) <> 'array' or jsonb_array_length(p_replies) not between 1 and 2 then
    raise exception 'one or two replies' using errcode = '23514';
  end if;
  n := last.seq;
  for r in select * from jsonb_array_elements(p_replies) loop
    if coalesce(r->>'speaker', '') not in ('arjun', 'meera', 'kabir') or char_length(btrim(coalesce(r->>'text', ''))) not between 2 and 800 then
      raise exception 'invalid reply' using errcode = '23514';
    end if;
    n := n + 1;
    insert into public.gd_messages (session_id, seq, speaker, body) values (p_session, n, r->>'speaker', btrim(r->>'text'));
  end loop;
  return true;
end;
$$;

-- The moderator moves the discussion on (fallback, or "Move on").
create function public.gd_append_moderator(p_session uuid)
returns boolean
language plpgsql
security definer set search_path = public
as $$
declare
  s public.gd_sessions%rowtype;
  last public.gd_messages%rowtype;
begin
  select * into s from public.gd_sessions where id = p_session for update;
  if not found or s.status <> 'active' then
    return false;
  end if;
  select * into last from public.gd_messages where session_id = p_session order by seq desc limit 1;
  if last.speaker <> 'student' then
    return false;
  end if;
  insert into public.gd_messages (session_id, seq, speaker, body) values (p_session, last.seq + 1, 'moderator', public.gd_moderator_prompt(p_session));
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Student actions
-- ---------------------------------------------------------------------------

create function public.start_gd_session(p_topic text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  sid uuid;
  topic text;
begin
  if me is null or public.current_user_role() <> 'student' then
    raise exception 'only a student can start a discussion' using errcode = '42501';
  end if;
  select prompt into topic from public.practice_items where bank_slug = 'gd' and key = p_topic and active;
  if topic is null then
    raise exception 'choose a topic' using errcode = '23514';
  end if;
  if (select count(*) from public.gd_sessions where student_id = me and created_at > now() - interval '24 hours') >= 6 then
    raise exception 'daily limit' using errcode = '23514', detail = 'gd_daily_limit';
  end if;
  insert into public.gd_sessions (student_id, topic_key, topic) values (me, p_topic, topic) returning id into sid;
  insert into public.gd_messages (session_id, seq, speaker, body)
  values (sid, 1, 'moderator', 'The topic is: "' || topic || '" Anyone may begin. Speak in turn, and keep each point short.');
  return sid;
end;
$$;

-- Add the student's contribution, then queue the simulated replies — or,
-- after the last one, end the discussion and queue the feedback.
create function public.post_gd_message(p_session uuid, p_body text)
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

-- "Move on" when the others are slow: the moderator takes the floor.
create function public.skip_gd_wait(p_session uuid)
returns boolean
language plpgsql
security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.gd_sessions where id = p_session and student_id = auth.uid()) then
    raise exception 'not your discussion' using errcode = '42501';
  end if;
  return public.gd_append_moderator(p_session);
end;
$$;

-- ---------------------------------------------------------------------------
-- Worker side (internal)
-- ---------------------------------------------------------------------------

create function public.ai_complete_gd_turn(p_job uuid, p_worker text, p_replies jsonb)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  j public.ai_jobs%rowtype;
  sid uuid;
begin
  select * into j from public.ai_jobs where id = p_job for update;
  if not found or j.status <> 'running' or j.locked_by is distinct from p_worker or j.kind <> 'gd_turn' then
    raise exception 'job % is not held by this worker', p_job using errcode = '55000';
  end if;
  select session_id into sid from public.gd_messages where id = j.subject_id;
  perform public.gd_append_replies(sid, j.subject_id, p_replies);
  update public.ai_jobs set status = 'succeeded', locked_at = null, locked_by = null, last_error_code = null, updated_at = now() where id = p_job;
end;
$$;

-- When a reply job gives up, the moderator moves the discussion on.
create function public.gd_fallback_on_dead()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  sid uuid;
begin
  if new.kind = 'gd_turn' and new.status = 'dead' and old.status <> 'dead' then
    select session_id into sid from public.gd_messages where id = new.subject_id;
    if (select id from public.gd_messages where session_id = sid order by seq desc limit 1) = new.subject_id then
      perform public.gd_append_moderator(sid);
    end if;
  end if;
  return new;
end;
$$;

create trigger ai_jobs_gd_fallback after update of status on public.ai_jobs
  for each row execute function public.gd_fallback_on_dead();

-- Feedback ready → notify (0032's version + group discussion).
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
  elsif new.subject_type = 'practice_attempt' and new.rubric_id = 'gto-gpe' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your planning exercise feedback is ready',
      'Group Planning Exercise', '/student/practice/gto/gpe/results/' || new.subject_id, new.id);
  elsif new.subject_type = 'gd_session' then
    perform public.notify(new.student_id, 'ai_feedback_ready', 'Your group discussion feedback is ready',
      'Group Discussion practice', '/student/practice/gto/gd/' || new.subject_id, new.id);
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

-- Where a feedback result lives, by kind (one place for review links).
create function public.ai_feedback_link(p_subject_type text, p_rubric text, p_subject uuid)
returns text
language sql immutable
as $$
  select case
    when p_subject_type = 'practice_attempt' and p_rubric = 'lecturette' then '/student/practice/lecturette/results/' || p_subject
    when p_subject_type = 'practice_attempt' and p_rubric = 'gto-gpe' then '/student/practice/gto/gpe/results/' || p_subject
    when p_subject_type = 'practice_attempt' then '/student/practice/psychology/results/' || p_subject
    when p_subject_type = 'gd_session' then '/student/practice/gto/gd/' || p_subject
    when p_subject_type = 'interview_session' then '/student/practice/interview/ai/' || p_subject
    when p_subject_type = 'diagnostic_attempt' then '/student/diagnostic/' || p_subject
    else '/student' end
$$;

-- 0030's version, with the link from ai_feedback_link().
create or replace function public.review_ai_evaluation(p_evaluation uuid, p_verdict public.ai_review_verdict, p_note text, p_overrides jsonb)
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
  perform public.notify(e.student_id, 'ai_feedback_reviewed', 'Your mentor reviewed your AI feedback',
    case p_verdict when 'agree' then 'They agree with it.' when 'partly' then 'They agree in part and added notes.' else 'They see it differently — read their view.' end,
    public.ai_feedback_link(e.subject_type, e.rubric_id, e.subject_id), p_evaluation, prev.evaluation_id is null);
end;
$$;

revoke execute on function public.gd_turn_input(uuid) from public, anon, authenticated;
revoke execute on function public.gd_feedback_input(uuid) from public, anon, authenticated;
revoke execute on function public.gd_moderator_prompt(uuid) from public, anon, authenticated;
revoke execute on function public.gd_append_replies(uuid, uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.gd_append_moderator(uuid) from public, anon, authenticated;
revoke execute on function public.ai_complete_gd_turn(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.start_gd_session(text) from public, anon;
revoke execute on function public.post_gd_message(uuid, text) from public, anon;
revoke execute on function public.skip_gd_wait(uuid) from public, anon;
grant execute on function public.start_gd_session(text) to authenticated;
grant execute on function public.post_gd_message(uuid, text) to authenticated;
grant execute on function public.skip_gd_wait(uuid) to authenticated;
