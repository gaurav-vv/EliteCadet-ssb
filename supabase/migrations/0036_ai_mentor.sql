-- SSB Academy — T108: AI Mentor (grounded chat). FR-AI-01/02, PRD §12.1, §12.7, §12.11–12.
-- Run once in the Supabase SQL Editor, AFTER 0023.
--
--  * A student asks a question; the database stores it, retrieves the most
--    relevant published lessons (full-text search over the approved
--    knowledge base, T106), gathers the student's own facts (0023
--    briefing_facts) and queues a reply job. The worker answers from those
--    sources only, citing them; the app shows "why" (sources + evidence) on
--    request. The question is stored first, so a failed reply loses nothing.
--  * Escalation: the AI flags disputed or high-stakes questions; the student
--    chooses to send the question to their batch mentors, who answer in the
--    same conversation. Mentors see only escalated questions, never chats.
--  * Rate limits: one reply in flight per conversation, 30 questions a day.
--
-- Memory layers and retention (specs.md §0.5, PRD §12.7):
--  * Working: the question plus the last 8 messages of the conversation,
--    sent with each request; nothing else is kept by the model.
--  * Session: the conversation itself — kept 180 days after its last
--    message, or until the student deletes it (immediately, with its jobs).
--  * Learner: never stored as AI memory; gathered fresh per question from the
--    student's own records (preferences, reviews, practice, activity).
--  * Knowledge: published lessons, shared and versioned (T106).
--  * Job inputs (which snapshot the above) are emptied after 30 days.
--  purge_ai_mentor_memory() applies the policy; schedule it daily (pg_cron).

alter type public.notification_kind add value if not exists 'ai_mentor_question';
alter type public.notification_kind add value if not exists 'ai_mentor_answer';

alter table public.ai_jobs drop constraint ai_jobs_kind;
alter table public.ai_jobs add constraint ai_jobs_kind check (kind in ('evaluation', 'interview_question', 'session_briefing', 'mentor_reply'));

-- ---------------------------------------------------------------------------
-- Knowledge retrieval over published lessons
-- ---------------------------------------------------------------------------

alter table public.lesson_versions
  add column search tsvector generated always as (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(body, ''))) stored;
create index lesson_versions_search_idx on public.lesson_versions using gin (search);

-- The live version of each lesson in a published course, best matches first.
create function public.mentor_sources(p_query text, p_limit integer default 4)
returns jsonb
language sql stable security definer set search_path = public
as $$
  select coalesce(jsonb_agg(x.src order by x.rank desc), '[]'::jsonb)
  from (
    select jsonb_build_object(
      'id', v.id, 'lesson_id', l.id, 'course_slug', c.slug, 'course', c.title,
      'title', v.title, 'version', v.version, 'text', left(v.body, 2500)) as src,
      ts_rank(v.search, q) as rank
    from public.lesson_versions v
    join public.lessons l on l.published_version_id = v.id
    join public.course_modules m on m.id = l.module_id
    join public.courses c on c.id = m.course_id and c.status = 'published',
    websearch_to_tsquery('english', left(coalesce(p_query, ''), 500)) q0,
    -- Match any meaningful word, not all of them: questions are phrased loosely.
    lateral (select nullif(replace(q0::text, '&', '|'), '')::tsquery as q) qq
    where q is not null and v.search @@ q
    order by rank desc
    limit greatest(1, least(p_limit, 6))
  ) x
$$;

-- ---------------------------------------------------------------------------
-- Conversations
-- ---------------------------------------------------------------------------

create type public.mentor_message_role as enum ('student', 'assistant', 'mentor');
create type public.mentor_message_status as enum ('done', 'pending', 'failed');

create table public.ai_mentor_conversations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create index ai_mentor_conversations_student_idx on public.ai_mentor_conversations (student_id, last_message_at desc);

create table public.ai_mentor_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_mentor_conversations(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  seq integer not null,
  role public.mentor_message_role not null,
  body text not null default '',
  status public.mentor_message_status not null default 'done',
  -- Assistant only: [{"id","lesson_id","course_slug","title","version"}] and
  -- [{"statement","from": "lesson"|"your_progress"|"your_plan","ref"}].
  sources jsonb not null default '[]'::jsonb,
  evidence jsonb not null default '[]'::jsonb,
  escalate_suggested boolean not null default false,
  escalate_reason text,
  helpful boolean,
  model text,
  author_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint ai_mentor_messages_seq unique (conversation_id, seq),
  constraint ai_mentor_messages_body check (char_length(body) <= 6000),
  constraint ai_mentor_messages_shapes check (jsonb_typeof(sources) = 'array' and jsonb_typeof(evidence) = 'array'),
  constraint ai_mentor_messages_helpful check (helpful is null or role = 'assistant')
);
create index ai_mentor_messages_student_day_idx on public.ai_mentor_messages (student_id, created_at) where role = 'student';

create type public.escalation_status as enum ('open', 'answered');

create table public.ai_mentor_escalations (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_mentor_conversations(id) on delete cascade,
  -- The AI reply the student escalated from; the question is the message before it.
  message_id uuid not null unique references public.ai_mentor_messages(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  question text not null,
  ai_reply text not null,
  status public.escalation_status not null default 'open',
  answered_by uuid references public.profiles(id) on delete set null,
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index ai_mentor_escalations_student_idx on public.ai_mentor_escalations (student_id, created_at desc);

alter table public.ai_mentor_conversations enable row level security;
alter table public.ai_mentor_messages enable row level security;
alter table public.ai_mentor_escalations enable row level security;

-- Chats are the student's own. Mentors see only what was escalated to them.
create policy "mentor_conv_own" on public.ai_mentor_conversations for select using (student_id = auth.uid());
create policy "mentor_msg_own" on public.ai_mentor_messages for select using (student_id = auth.uid());
create policy "mentor_esc_own" on public.ai_mentor_escalations for select using (student_id = auth.uid());
create policy "mentor_esc_mentor" on public.ai_mentor_escalations for select using (public.is_my_mentee(student_id));

revoke insert, update, delete on public.ai_mentor_conversations, public.ai_mentor_messages, public.ai_mentor_escalations from authenticated, anon;
grant select on public.ai_mentor_conversations, public.ai_mentor_messages, public.ai_mentor_escalations to authenticated;

-- ---------------------------------------------------------------------------
-- Student side
-- ---------------------------------------------------------------------------

-- Queue a reply for the pending assistant message p_reply, answering p_question.
create function public.enqueue_mentor_reply(p_reply uuid, p_question text, p_plan jsonb)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  m public.ai_mentor_messages%rowtype;
  history jsonb;
  prev_question text;
begin
  select * into m from public.ai_mentor_messages where id = p_reply;
  select coalesce(jsonb_agg(jsonb_build_object('role', role, 'text', left(body, 1500)) order by seq), '[]'::jsonb) into history
  from (select role, body, seq from public.ai_mentor_messages
        where conversation_id = m.conversation_id and seq < m.seq - 1 and status = 'done'
        order by seq desc limit 8) h;
  -- Retrieval also looks at the previous question, for short follow-ups ("and for WAT?").
  select body into prev_question from public.ai_mentor_messages
  where conversation_id = m.conversation_id and seq < m.seq - 1 and role = 'student' order by seq desc limit 1;
  delete from public.ai_jobs where kind = 'mentor_reply' and subject_id = p_reply;
  insert into public.ai_jobs (kind, subject_type, subject_id, student_id, rubric_id, rubric_version, input, max_attempts)
  values ('mentor_reply', 'ai_mentor_message', p_reply, m.student_id, 'ai-mentor', 1,
    jsonb_build_object(
      'items', '[]'::jsonb,
      'question', p_question,
      'history', history,
      'sources', public.mentor_sources(p_question || ' ' || coalesce(prev_question, '')),
      'facts', public.briefing_facts(m.student_id),
      'plan', coalesce(p_plan, '{}'::jsonb)),
    2);
end;
$$;

-- Ask a question (in a new conversation when p_conversation is null).
-- p_plan is the student's current roadmap summary, computed by the app.
create function public.send_mentor_message(p_conversation uuid, p_text text, p_plan jsonb)
returns table (conversation_id uuid, reply_id uuid)
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  cid uuid := p_conversation;
  q text := btrim(coalesce(p_text, ''));
  next_seq integer;
  rid uuid;
begin
  if me is null or public.current_user_role() <> 'student' then
    raise exception 'only a student uses the AI Mentor' using errcode = '42501';
  end if;
  if char_length(q) not between 2 and 2000 then
    raise exception 'ask in 2 to 2,000 characters' using errcode = '23514';
  end if;
  if p_plan is not null and (jsonb_typeof(p_plan) <> 'object' or length(p_plan::text) > 4000) then
    raise exception 'invalid plan context' using errcode = '23514';
  end if;
  if (select count(*) from public.ai_mentor_messages where student_id = me and role = 'student' and created_at > now() - interval '24 hours') >= 30 then
    raise exception 'daily limit reached: you can ask 30 questions a day' using errcode = '54000';
  end if;
  if cid is null then
    insert into public.ai_mentor_conversations (student_id, title) values (me, left(q, 80)) returning id into cid;
  else
    perform 1 from public.ai_mentor_conversations c where c.id = cid and c.student_id = me for update;
    if not found then
      raise exception 'not your conversation' using errcode = '42501';
    end if;
    if exists (select 1 from public.ai_mentor_messages x where x.conversation_id = cid and x.status = 'pending') then
      raise exception 'wait for the current reply first' using errcode = '55000';
    end if;
  end if;
  select coalesce(max(seq), 0) + 1 into next_seq from public.ai_mentor_messages x where x.conversation_id = cid;
  insert into public.ai_mentor_messages (conversation_id, student_id, seq, role, body) values (cid, me, next_seq, 'student', q);
  insert into public.ai_mentor_messages (conversation_id, student_id, seq, role, status) values (cid, me, next_seq + 1, 'assistant', 'pending') returning id into rid;
  update public.ai_mentor_conversations set last_message_at = now() where id = cid;
  perform public.enqueue_mentor_reply(rid, q, p_plan);
  return query select cid, rid;
end;
$$;

-- Try a failed reply again.
create function public.retry_mentor_reply(p_message uuid, p_plan jsonb)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  m public.ai_mentor_messages%rowtype;
  q text;
begin
  select * into m from public.ai_mentor_messages where id = p_message for update;
  if not found or m.student_id is distinct from auth.uid() or m.role <> 'assistant' then
    raise exception 'not your message' using errcode = '42501';
  end if;
  if m.status <> 'failed' then
    raise exception 'only a failed reply can be retried' using errcode = '23514';
  end if;
  select body into q from public.ai_mentor_messages where conversation_id = m.conversation_id and seq = m.seq - 1;
  update public.ai_mentor_messages set status = 'pending', created_at = now() where id = p_message;
  perform public.enqueue_mentor_reply(p_message, q, p_plan);
end;
$$;

create function public.rate_mentor_reply(p_message uuid, p_helpful boolean)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  update public.ai_mentor_messages set helpful = p_helpful
  where id = p_message and student_id = auth.uid() and role = 'assistant' and status = 'done';
  if not found then
    raise exception 'not your reply' using errcode = '42501';
  end if;
end;
$$;

-- Send the question behind an AI reply to my mentors (the student's choice).
create function public.escalate_mentor_reply(p_message uuid)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  m public.ai_mentor_messages%rowtype;
  q text;
  eid uuid;
  mentor uuid;
begin
  select * into m from public.ai_mentor_messages where id = p_message;
  if not found or m.student_id is distinct from auth.uid() or m.role <> 'assistant' or m.status <> 'done' then
    raise exception 'not your reply' using errcode = '42501';
  end if;
  if not exists (select 1 from public.batch_students where student_id = m.student_id) then
    raise exception 'you are not in a batch with a mentor yet' using errcode = '23514';
  end if;
  select id into eid from public.ai_mentor_escalations where message_id = p_message;
  if eid is not null then
    return eid;
  end if;
  select body into q from public.ai_mentor_messages where conversation_id = m.conversation_id and seq = m.seq - 1;
  insert into public.ai_mentor_escalations (conversation_id, message_id, student_id, question, ai_reply)
  values (m.conversation_id, p_message, m.student_id, coalesce(q, ''), left(m.body, 3000))
  returning id into eid;
  for mentor in select distinct bm.mentor_id from public.batch_students bs join public.batch_mentors bm on bm.batch_id = bs.batch_id where bs.student_id = m.student_id loop
    perform public.notify(mentor, 'ai_mentor_question', 'A student asked for your view',
      left(coalesce(q, ''), 140), '/mentor/questions', eid);
  end loop;
  return eid;
end;
$$;

create function public.delete_mentor_conversation(p_conversation uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.ai_mentor_conversations where id = p_conversation and student_id = auth.uid()) then
    raise exception 'not your conversation' using errcode = '42501';
  end if;
  -- The queued/finished jobs hold copies of the messages: remove them too.
  delete from public.ai_jobs where kind = 'mentor_reply'
    and subject_id in (select id from public.ai_mentor_messages where conversation_id = p_conversation);
  delete from public.ai_mentor_conversations where id = p_conversation;
end;
$$;

-- ---------------------------------------------------------------------------
-- Mentor side
-- ---------------------------------------------------------------------------

create function public.answer_mentor_escalation(p_escalation uuid, p_answer text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  e public.ai_mentor_escalations%rowtype;
  a text := btrim(coalesce(p_answer, ''));
begin
  select * into e from public.ai_mentor_escalations where id = p_escalation for update;
  if not found or not public.is_my_mentee(e.student_id) then
    raise exception 'not your mentee''s question' using errcode = '42501';
  end if;
  if e.status = 'answered' then
    raise exception 'this question has already been answered' using errcode = '23514';
  end if;
  if char_length(a) not between 3 and 4000 then
    raise exception 'answer in 3 to 4,000 characters' using errcode = '23514';
  end if;
  insert into public.ai_mentor_messages (conversation_id, student_id, seq, role, body, author_id)
  values (e.conversation_id, e.student_id, (select coalesce(max(seq), 0) + 1 from public.ai_mentor_messages where conversation_id = e.conversation_id), 'mentor', a, auth.uid());
  update public.ai_mentor_conversations set last_message_at = now() where id = e.conversation_id;
  update public.ai_mentor_escalations set status = 'answered', answered_by = auth.uid(), answered_at = now() where id = e.id;
  perform public.notify(e.student_id, 'ai_mentor_answer', 'Your mentor answered your question', left(a, 140), '/student/mentor?c=' || e.conversation_id, e.id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Worker side (internal)
-- ---------------------------------------------------------------------------

-- p_reply: {"reply", "sources": [source ids], "evidence": [...], "escalate", "escalate_reason"}.
-- Only sources that were actually given to the model are kept.
create function public.ai_complete_mentor_reply(p_job uuid, p_worker text, p_model text, p_reply jsonb)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  j public.ai_jobs%rowtype;
  srcs jsonb;
begin
  select * into j from public.ai_jobs where id = p_job for update;
  if not found or j.status <> 'running' or j.locked_by is distinct from p_worker or j.kind <> 'mentor_reply' then
    raise exception 'job % is not held by this worker', p_job using errcode = '55000';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', s->>'id', 'lesson_id', s->>'lesson_id', 'course_slug', s->>'course_slug', 'title', s->>'title', 'version', (s->>'version')::int)), '[]'::jsonb)
  into srcs
  from jsonb_array_elements(j.input->'sources') s
  where (p_reply->'sources') ? (s->>'id');
  update public.ai_mentor_messages
  set body = left(p_reply->>'reply', 6000), status = 'done', sources = srcs,
      evidence = coalesce(p_reply->'evidence', '[]'::jsonb),
      escalate_suggested = coalesce((p_reply->>'escalate')::boolean, false),
      escalate_reason = left(p_reply->>'escalate_reason', 300), model = p_model
  where id = j.subject_id and status = 'pending';
  update public.ai_jobs set status = 'succeeded', locked_at = null, locked_by = null, last_error_code = null, updated_at = now() where id = p_job;
end;
$$;

create function public.mentor_reply_failed_on_dead()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.kind = 'mentor_reply' and new.status = 'dead' and old.status <> 'dead' then
    update public.ai_mentor_messages set status = 'failed' where id = new.subject_id and status = 'pending';
  end if;
  return new;
end;
$$;

create trigger ai_jobs_mentor_reply_dead after update of status on public.ai_jobs
  for each row execute function public.mentor_reply_failed_on_dead();

-- Retention (see the header). Returns how many conversations were removed.
create function public.purge_ai_mentor_memory()
returns integer
language plpgsql
security definer set search_path = public
as $$
declare
  n integer;
begin
  delete from public.ai_jobs where kind = 'mentor_reply'
    and subject_id in (select m.id from public.ai_mentor_messages m join public.ai_mentor_conversations c on c.id = m.conversation_id
                       where c.last_message_at < now() - interval '180 days');
  delete from public.ai_mentor_conversations where last_message_at < now() - interval '180 days';
  get diagnostics n = row_count;
  update public.ai_jobs set input = '{"items": []}'::jsonb
  where kind in ('mentor_reply', 'session_briefing') and status in ('succeeded', 'dead')
    and updated_at < now() - interval '30 days' and input <> '{"items": []}'::jsonb;
  return n;
end;
$$;

revoke execute on function public.mentor_sources(text, integer) from public, anon, authenticated;
revoke execute on function public.enqueue_mentor_reply(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.ai_complete_mentor_reply(uuid, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.purge_ai_mentor_memory() from public, anon, authenticated;
revoke execute on function public.send_mentor_message(uuid, text, jsonb) from public, anon;
revoke execute on function public.retry_mentor_reply(uuid, jsonb) from public, anon;
revoke execute on function public.rate_mentor_reply(uuid, boolean) from public, anon;
revoke execute on function public.escalate_mentor_reply(uuid) from public, anon;
revoke execute on function public.delete_mentor_conversation(uuid) from public, anon;
revoke execute on function public.answer_mentor_escalation(uuid, text) from public, anon;
grant execute on function public.send_mentor_message(uuid, text, jsonb) to authenticated;
grant execute on function public.retry_mentor_reply(uuid, jsonb) to authenticated;
grant execute on function public.rate_mentor_reply(uuid, boolean) to authenticated;
grant execute on function public.escalate_mentor_reply(uuid) to authenticated;
grant execute on function public.delete_mentor_conversation(uuid) to authenticated;
grant execute on function public.answer_mentor_escalation(uuid, text) to authenticated;
