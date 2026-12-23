-- 0047: Weekly contest (T121, specs.md §8a.4j).
--
-- One timed, ranked OIR contest per IST week, on top of the problem set (0046).
--
--  * Opens Saturday 00:00 IST, closes Monday 00:00 IST. One attempt per student, 30 minutes from
--    the student's start, cut short if the contest closes first. The deadline is enforced here.
--  * Questions come from a separate hidden bank flagged `contest` (never the problem set). Each
--    week's contest is created on first visit from the next 20 contest questions not used before;
--    a question is used once. With fewer than 20 left there is no contest that week.
--  * Correct options and solutions stay hidden until the contest closes. Score and rank show as
--    soon as the student finishes. Rank: score, then less time, then earlier start.
--  * Answers store only the chosen option. Whether it is right is worked out when results are
--    read (so nothing a student can read gives it away, and fixing an answer key rescores), and
--    students and mentors can't read the answers table at all: only the functions below do.
--  * The ranking shows first names only for students who joined the problem-set leaderboard
--    (0046); everyone else is "Cadet". Entries and answers are written only by the functions
--    below; the consent gate (0037) applies.
--  * Nothing existing changes for other banks. Safe to run again (if-not-exists, or dropped and
--    recreated identically; the seed skips questions that already exist). Every question was
--    written for EliteCadet (scripts/content/generate_oir_contest.py checks every answer).

-- ---------------------------------------------------------------------------
-- The contest bank (hidden like the problem set)
-- ---------------------------------------------------------------------------

alter table public.practice_banks add column if not exists contest boolean not null default false;

insert into public.practice_banks (slug, title, item_kind, contest)
values ('oir-contest', 'OIR weekly contest questions', 'mcq', true)
on conflict (slug) do nothing;

-- Hidden banks: students never read these items directly (0046 policy and triggers use this).
create or replace function public.is_problem_bank(p_slug text)
returns boolean
language sql
stable
security definer set search_path = public
as $$
  select coalesce((select problem_set or contest from public.practice_banks where slug = p_slug), false)
$$;

revoke execute on function public.is_problem_bank(text) from public, anon;
grant execute on function public.is_problem_bank(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Contests, their questions, entries and answers
-- ---------------------------------------------------------------------------

create table if not exists public.contests (
  id uuid primary key default gen_random_uuid(),
  number integer not null unique check (number > 0),
  -- Monday of the IST week the contest belongs to.
  week_start date not null unique,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  duration_seconds integer not null default 1800 check (duration_seconds between 300 and 7200),
  question_count integer not null check (question_count between 1 and 50),
  created_at timestamptz not null default now(),
  constraint contests_window check (ends_at > starts_at)
);

create table if not exists public.contest_items (
  contest_id uuid not null references public.contests(id) on delete cascade,
  item_id uuid not null references public.practice_items(id) on delete cascade,
  position integer not null check (position > 0),
  primary key (contest_id, item_id),
  constraint contest_items_once unique (item_id),
  constraint contest_items_position unique (contest_id, position)
);

create table if not exists public.contest_entries (
  contest_id uuid not null references public.contests(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  primary key (contest_id, student_id)
);

create index if not exists contest_entries_student_idx on public.contest_entries (student_id, started_at desc);

create table if not exists public.contest_answers (
  contest_id uuid not null,
  student_id uuid not null,
  item_id uuid not null references public.practice_items(id) on delete cascade,
  selected_option_id text not null check (char_length(selected_option_id) between 1 and 80),
  answered_at timestamptz not null default now(),
  primary key (contest_id, student_id, item_id),
  foreign key (contest_id, student_id) references public.contest_entries(contest_id, student_id) on delete cascade
);

-- An earlier draft of this file stored a `correct` flag; it is worked out on read instead.
alter table public.contest_answers drop column if exists correct;

alter table public.contests enable row level security;
alter table public.contest_items enable row level security;
alter table public.contest_entries enable row level security;
alter table public.contest_answers enable row level security;

-- The schedule is not secret; which questions a contest holds is (no policy on contest_items).
drop policy if exists "contests_read" on public.contests;
create policy "contests_read" on public.contests for select using (auth.uid() is not null);
revoke insert, update, delete on public.contests from authenticated, anon;
revoke insert, update, delete on public.contest_items from authenticated, anon;

drop policy if exists "contest_entries_own_read" on public.contest_entries;
create policy "contest_entries_own_read" on public.contest_entries for select using (student_id = auth.uid());
drop policy if exists "contest_entries_mentor_read" on public.contest_entries;
create policy "contest_entries_mentor_read" on public.contest_entries for select using (public.is_my_mentee(student_id));
revoke insert, update, delete on public.contest_entries from authenticated, anon;

-- No policies and no grants: during a contest a student must not be able to check their picks,
-- and the functions below are the only readers and writers.
drop policy if exists "contest_answers_own_read" on public.contest_answers;
drop policy if exists "contest_answers_mentor_read" on public.contest_answers;
revoke select, insert, update, delete on public.contest_answers from authenticated, anon;

-- Under-18s without recorded guardian consent can't take part (0037).
drop trigger if exists consent_gate on public.contest_entries;
create trigger consent_gate before insert or update on public.contest_entries
  for each row execute function public.require_student_consent('student_id');
drop trigger if exists consent_gate on public.contest_answers;
create trigger consent_gate before insert or update on public.contest_answers
  for each row execute function public.require_student_consent('student_id');

-- ---------------------------------------------------------------------------
-- Internal helpers (not callable by users)
-- ---------------------------------------------------------------------------

-- This IST week's contest, created on first call from the next unused contest questions.
-- Returns null when fewer than 20 unused questions are left.
create or replace function public.contest_ensure_week()
returns uuid
language plpgsql
volatile
security definer set search_path = public
as $$
declare
  wk date := date_trunc('week', now() at time zone 'Asia/Kolkata')::date;
  per integer := 20;
  cid uuid;
  ids uuid[];
begin
  select id into cid from public.contests where week_start = wk;
  if found then
    return cid;
  end if;
  perform pg_advisory_xact_lock(hashtext('public.contest_ensure_week'));
  select id into cid from public.contests where week_start = wk;
  if found then
    return cid;
  end if;
  select array_agg(x.id order by x.position, x.key) into ids
  from (
    select i.id, i.position, i.key
    from public.practice_items i
    join public.practice_banks b on b.slug = i.bank_slug and b.contest
    where i.active and not exists (select 1 from public.contest_items ci where ci.item_id = i.id)
    order by i.position, i.key
    limit per
  ) x;
  if coalesce(cardinality(ids), 0) < per then
    return null;
  end if;
  insert into public.contests (number, week_start, starts_at, ends_at, question_count)
  values (
    coalesce((select max(number) from public.contests), 0) + 1,
    wk,
    ((wk + 5)::timestamp) at time zone 'Asia/Kolkata',
    ((wk + 7)::timestamp) at time zone 'Asia/Kolkata',
    per
  )
  returning id into cid;
  insert into public.contest_items (contest_id, item_id, position)
  select cid, u.id, u.ord::integer from unnest(ids) with ordinality as u(id, ord);
  return cid;
end;
$$;

revoke execute on function public.contest_ensure_week() from public, anon, authenticated;

-- Everyone who has finished (or run out of time), scored and ranked.
create or replace function public.contest_results(p_contest uuid)
returns table (student_id uuid, score integer, seconds integer, rank integer)
language sql
stable
security definer set search_path = public
as $$
  with c as (
    select * from public.contests where id = p_contest
  ),
  e as (
    select e.student_id, e.started_at, e.finished_at,
      least(e.started_at + make_interval(secs => c.duration_seconds), c.ends_at) as deadline
    from public.contest_entries e
    cross join c
    where e.contest_id = p_contest
  ),
  done as (
    select e.student_id, e.started_at, least(coalesce(e.finished_at, e.deadline), e.deadline) as ended
    from e
    where e.finished_at is not null or e.deadline <= now()
  ),
  scored as (
    select d.student_id, d.started_at,
      (select count(*) from public.contest_answers a
         join public.practice_items i on i.id = a.item_id
         where a.contest_id = p_contest and a.student_id = d.student_id
           and a.selected_option_id = i.correct_option_id)::integer as score,
      greatest(0, floor(extract(epoch from d.ended - d.started_at)))::integer as seconds
    from done d
    join public.profiles p on p.id = d.student_id and p.role = 'student' and p.status = 'active'
  )
  select s.student_id, s.score, s.seconds,
    (row_number() over (order by s.score desc, s.seconds asc, s.started_at asc))::integer
  from scored s
$$;

revoke execute on function public.contest_results(uuid) from public, anon, authenticated;

-- One contest as the app shows it, with the caller's own entry.
create or replace function public.contest_summary(p_contest uuid, p_me uuid)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  c public.contests%rowtype;
  e public.contest_entries%rowtype;
  deadline timestamptz;
  done boolean;
  mine record;
  entry jsonb;
begin
  select * into c from public.contests where id = p_contest;
  if not found then
    return null;
  end if;
  select * into e from public.contest_entries where contest_id = c.id and student_id = p_me;
  if found then
    deadline := least(e.started_at + make_interval(secs => c.duration_seconds), c.ends_at);
    done := e.finished_at is not null or deadline <= now();
    select r.score, r.seconds, r.rank into mine from public.contest_results(c.id) r where r.student_id = p_me;
    entry := jsonb_build_object(
      'startedAt', e.started_at,
      'deadline', deadline,
      'finished', done,
      'answered', (select count(*) from public.contest_answers a where a.contest_id = c.id and a.student_id = p_me),
      'score', case when done then mine.score end,
      'seconds', case when done then mine.seconds end,
      'rank', case when done then mine.rank end
    );
  end if;
  return jsonb_build_object(
    'id', c.id,
    'number', c.number,
    'startsAt', c.starts_at,
    'endsAt', c.ends_at,
    'durationSeconds', c.duration_seconds,
    'questionCount', c.question_count,
    'state', case when now() < c.starts_at then 'upcoming' when now() < c.ends_at then 'open' else 'closed' end,
    'participants', (select count(*) from public.contest_results(c.id)),
    'entry', entry
  );
end;
$$;

revoke execute on function public.contest_summary(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- What the app calls
-- ---------------------------------------------------------------------------

-- This week's contest (created if needed), or null when there isn't one.
create or replace function public.contest_current()
returns jsonb
language plpgsql
volatile
security definer set search_path = public
as $$
declare
  cid uuid;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  cid := public.contest_ensure_week();
  if cid is null then
    return null;
  end if;
  return public.contest_summary(cid, auth.uid());
end;
$$;

revoke execute on function public.contest_current() from public, anon;
grant execute on function public.contest_current() to authenticated;

-- The 12 most recent contests up to this week, newest first.
create or replace function public.contest_list()
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(public.contest_summary(c.id, auth.uid()) order by c.number desc)
    from (select id, number from public.contests where starts_at <= now() + interval '7 days' order by number desc limit 12) c
  ), '[]'::jsonb);
end;
$$;

revoke execute on function public.contest_list() from public, anon;
grant execute on function public.contest_list() to authenticated;

-- The questions. Before the contest closes only an entrant sees them, without answers; after it
-- closes anyone signed in sees them with the correct option and the worked solution.
create or replace function public.contest_sheet(p_contest uuid)
returns jsonb
language plpgsql
stable
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.contests%rowtype;
  closed boolean;
begin
  if me is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  select * into c from public.contests where id = p_contest;
  if not found then
    raise exception 'no such contest' using errcode = 'P0002';
  end if;
  closed := now() >= c.ends_at;
  if not closed and not exists (select 1 from public.contest_entries e where e.contest_id = c.id and e.student_id = me) then
    raise exception 'start the contest to see its questions' using errcode = 'EC428';
  end if;
  return jsonb_build_object(
    'contest', public.contest_summary(c.id, me),
    'questions', coalesce((
      select jsonb_agg(jsonb_build_object(
        'key', i.key,
        'number', ci.position,
        'prompt', i.prompt,
        'options', i.options,
        'selected', a.selected_option_id,
        'correct', case when closed and a.selected_option_id is not null then a.selected_option_id = i.correct_option_id end,
        'correctOptionId', case when closed then i.correct_option_id end,
        'topic', case when closed then i.guidance ->> 'assesses' end,
        'solution', case when closed then i.guidance -> 'tips' end
      ) order by ci.position)
      from public.contest_items ci
      join public.practice_items i on i.id = ci.item_id
      left join public.contest_answers a on a.contest_id = c.id and a.student_id = me and a.item_id = i.id
      where ci.contest_id = c.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke execute on function public.contest_sheet(uuid) from public, anon;
grant execute on function public.contest_sheet(uuid) to authenticated;

-- Start (or resume) the caller's one attempt while the contest is open.
create or replace function public.contest_start(p_contest uuid)
returns jsonb
language plpgsql
volatile
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.contests%rowtype;
begin
  if me is null or public.current_user_role() <> 'student' then
    raise exception 'only a student takes part in a contest' using errcode = '42501';
  end if;
  select * into c from public.contests where id = p_contest;
  if not found then
    raise exception 'no such contest' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.contest_entries e where e.contest_id = c.id and e.student_id = me) then
    if now() < c.starts_at or now() >= c.ends_at then
      raise exception 'this contest is not open' using errcode = 'EC425';
    end if;
    insert into public.contest_entries (contest_id, student_id) values (c.id, me) on conflict do nothing;
  end if;
  return public.contest_summary(c.id, me);
end;
$$;

revoke execute on function public.contest_start(uuid) from public, anon;
grant execute on function public.contest_start(uuid) to authenticated;

-- Save (or change) one answer before the caller's deadline.
create or replace function public.contest_answer(p_contest uuid, p_key text, p_option text)
returns jsonb
language plpgsql
volatile
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.contests%rowtype;
  e public.contest_entries%rowtype;
  it public.practice_items%rowtype;
begin
  if me is null or public.current_user_role() <> 'student' then
    raise exception 'only a student takes part in a contest' using errcode = '42501';
  end if;
  select * into c from public.contests where id = p_contest;
  if not found then
    raise exception 'no such contest' using errcode = 'P0002';
  end if;
  select * into e from public.contest_entries where contest_id = c.id and student_id = me for update;
  if not found then
    raise exception 'start the contest first' using errcode = 'EC428';
  end if;
  if e.finished_at is not null or now() >= least(e.started_at + make_interval(secs => c.duration_seconds), c.ends_at) then
    raise exception 'time is up for this contest' using errcode = 'EC408';
  end if;
  select i.* into it
  from public.contest_items ci
  join public.practice_items i on i.id = ci.item_id
  where ci.contest_id = c.id and i.key = p_key;
  if not found then
    raise exception 'no such question in this contest' using errcode = 'P0002';
  end if;
  if not exists (select 1 from jsonb_array_elements(it.options) o where o ->> 'id' = p_option) then
    raise exception 'that option is not part of this question' using errcode = '23514';
  end if;
  insert into public.contest_answers (contest_id, student_id, item_id, selected_option_id)
  values (c.id, me, it.id, p_option)
  on conflict (contest_id, student_id, item_id)
  do update set selected_option_id = excluded.selected_option_id, answered_at = now();
  return jsonb_build_object('answered', (select count(*) from public.contest_answers a where a.contest_id = c.id and a.student_id = me));
end;
$$;

revoke execute on function public.contest_answer(uuid, text, text) from public, anon;
grant execute on function public.contest_answer(uuid, text, text) to authenticated;

-- Finish early. Running out of time finishes the attempt on its own.
create or replace function public.contest_finish(p_contest uuid)
returns jsonb
language plpgsql
volatile
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  c public.contests%rowtype;
begin
  if me is null or public.current_user_role() <> 'student' then
    raise exception 'only a student takes part in a contest' using errcode = '42501';
  end if;
  select * into c from public.contests where id = p_contest;
  if not found then
    raise exception 'no such contest' using errcode = 'P0002';
  end if;
  update public.contest_entries
  set finished_at = least(now(), started_at + make_interval(secs => c.duration_seconds), c.ends_at)
  where contest_id = c.id and student_id = me and finished_at is null;
  if not exists (select 1 from public.contest_entries e where e.contest_id = c.id and e.student_id = me) then
    raise exception 'start the contest first' using errcode = 'EC428';
  end if;
  return public.contest_summary(c.id, me);
end;
$$;

revoke execute on function public.contest_finish(uuid) from public, anon;
grant execute on function public.contest_finish(uuid) to authenticated;

-- Everyone who finished, ranked: first name for students on the problem-set leaderboard, else
-- "Cadet". The top 100, plus the caller's own row.
create or replace function public.contest_ranking(p_contest uuid)
returns table (rank integer, name text, score integer, seconds integer, is_me boolean)
language plpgsql
stable
security definer set search_path = public
as $$
#variable_conflict use_column
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if not exists (select 1 from public.contests where id = p_contest) then
    raise exception 'no such contest' using errcode = 'P0002';
  end if;
  return query
  select r.rank,
    case when o.student_id is not null then coalesce(nullif(left(split_part(btrim(p.full_name), ' ', 1), 20), ''), 'Cadet') else 'Cadet' end,
    r.score,
    r.seconds,
    r.student_id = auth.uid()
  from public.contest_results(p_contest) r
  join public.profiles p on p.id = r.student_id
  left join public.problem_leaderboard_optins o on o.student_id = r.student_id
  where r.rank <= 100 or r.student_id = auth.uid()
  order by r.rank;
end;
$$;

revoke execute on function public.contest_ranking(uuid) from public, anon;
grant execute on function public.contest_ranking(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 240 original contest questions: 12 weeks of 7 easy, 9 medium and 4 hard. Weeks 1–3 (ct-001 …
-- ct-060) are the first seed; weeks 4–12 were added after them (audit 2026-12-24 item 26).
-- ---------------------------------------------------------------------------

insert into public.practice_items (bank_slug, key, position, prompt, options, correct_option_id, guidance, difficulty, tags, source) values
  ('oir-contest', 'ct-001', 1, 'What comes next in the series? 24, 35, 46, 57, ?', '[{"id": "ct-001-a", "label": "67"}, {"id": "ct-001-b", "label": "79"}, {"id": "ct-001-c", "label": "68"}, {"id": "ct-001-d", "label": "69"}]'::jsonb, 'ct-001-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 11 more than the one before.", "57 + 11 = 68."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-002', 2, 'In a row of cadets, Arjun is 22nd from the front and 8th from the back. How many cadets are in the row?', '[{"id": "ct-002-a", "label": "28"}, {"id": "ct-002-b", "label": "29"}, {"id": "ct-002-c", "label": "30"}, {"id": "ct-002-d", "label": "31"}]'::jsonb, 'ct-002-b', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 22 + 8 − 1.", "That is 29 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-003', 3, 'What comes next in the series? B, D, F, H, ?', '[{"id": "ct-003-a", "label": "J"}, {"id": "ct-003-b", "label": "K"}, {"id": "ct-003-c", "label": "L"}, {"id": "ct-003-d", "label": "I"}]'::jsonb, 'ct-003-a', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 2 places forward.", "H + 2 = J."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-004', 4, 'How many letters are there between C and H in the English alphabet?', '[{"id": "ct-004-a", "label": "4"}, {"id": "ct-004-b", "label": "6"}, {"id": "ct-004-c", "label": "5"}, {"id": "ct-004-d", "label": "3"}]'::jsonb, 'ct-004-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["C is 3rd and H is 8th.", "Letters strictly between: 8 − 3 − 1 = 4."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-005', 5, 'What is 75% of 200?', '[{"id": "ct-005-a", "label": "140"}, {"id": "ct-005-b", "label": "160"}, {"id": "ct-005-c", "label": "300"}, {"id": "ct-005-d", "label": "150"}]'::jsonb, 'ct-005-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["75% means 75 out of every 100.", "200 × 75 ÷ 100 = 150."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-006', 6, 'What comes next in the series? 6, 12, 24, 48, ?', '[{"id": "ct-006-a", "label": "72"}, {"id": "ct-006-b", "label": "96"}, {"id": "ct-006-c", "label": "94"}, {"id": "ct-006-d", "label": "98"}]'::jsonb, 'ct-006-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 2 times the one before.", "48 × 2 = 96."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-007', 7, 'If the English alphabet is written backwards, which letter is 8th from the left?', '[{"id": "ct-007-a", "label": "T"}, {"id": "ct-007-b", "label": "H"}, {"id": "ct-007-c", "label": "S"}, {"id": "ct-007-d", "label": "R"}]'::jsonb, 'ct-007-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["Backwards, the 8th letter from the left is the 8th from the end of A–Z.", "That is letter number 27 − 8 = 19: S."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-008', 8, 'What comes next in the series? 9, 11, 16, 24, 35, ?', '[{"id": "ct-008-a", "label": "50"}, {"id": "ct-008-b", "label": "49"}, {"id": "ct-008-c", "label": "46"}, {"id": "ct-008-d", "label": "52"}]'::jsonb, 'ct-008-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 2, 5, 8, 11: each grows by 3.", "Next gap is 14: 35 + 14 = 49."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-009', 9, 'What is the smaller angle between the hour and minute hands of a clock at 6:30?', '[{"id": "ct-009-a", "label": "30°"}, {"id": "ct-009-b", "label": "0°"}, {"id": "ct-009-c", "label": "15°"}, {"id": "ct-009-d", "label": "345°"}]'::jsonb, 'ct-009-c', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 6 − 5.5 × 30| = 15°; the smaller angle is 15°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-010', 10, '5 May 2027 is a Wednesday. What day of the week is 16 May 2027?', '[{"id": "ct-010-a", "label": "Tuesday"}, {"id": "ct-010-b", "label": "Sunday"}, {"id": "ct-010-c", "label": "Monday"}, {"id": "ct-010-d", "label": "Saturday"}]'::jsonb, 'ct-010-b', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["16 − 5 = 11 days later; 11 = 1 week and 4 days.", "4 days after Wednesday is Sunday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-011', 11, 'In a code, RIFLE is written as SJGMF. How is PARADE written in that code?', '[{"id": "ct-011-a", "label": "FEBSBQ"}, {"id": "ct-011-b", "label": "PARADE"}, {"id": "ct-011-c", "label": "QBSBEF"}, {"id": "ct-011-d", "label": "RCTCFG"}]'::jsonb, 'ct-011-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of RIFLE moves 1 forward in the alphabet.", "Moving each letter of PARADE the same way gives QBSBEF."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-012', 12, 'Kabir walks 16 km north, then 16 km east, then 4 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-012-a", "label": "36 km"}, {"id": "ct-012-b", "label": "28 km"}, {"id": "ct-012-c", "label": "21 km"}, {"id": "ct-012-d", "label": "20 km"}]'::jsonb, 'ct-012-d', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 16 − 4 = 12 km north. East: 16 km.", "Distance = √(12² + 16²) = 20 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-013', 13, 'The average of five numbers is 14. If the number 38 is removed, what is the average of the other four?', '[{"id": "ct-013-a", "label": "8"}, {"id": "ct-013-b", "label": "14"}, {"id": "ct-013-c", "label": "7"}, {"id": "ct-013-d", "label": "9"}]'::jsonb, 'ct-013-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 14 = 70.", "Remove 38: 32; divide by 4 = 8."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-014', 14, 'Meera is 12 years older than Ravi. Their ages add up to 34. How old is Ravi?', '[{"id": "ct-014-a", "label": "11"}, {"id": "ct-014-b", "label": "10"}, {"id": "ct-014-c", "label": "12"}, {"id": "ct-014-d", "label": "23"}]'::jsonb, 'ct-014-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 12; so 2r + 12 = 34.", "r = (34 − 12) ÷ 2 = 11."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-015', 15, 'Which letter is 8th to the left of the 6th letter from the right of the English alphabet?', '[{"id": "ct-015-a", "label": "C"}, {"id": "ct-015-b", "label": "N"}, {"id": "ct-015-c", "label": "L"}, {"id": "ct-015-d", "label": "M"}]'::jsonb, 'ct-015-d', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 6th from the right is letter 21 (U).", "8 to the left: 21 − 8 = 13, which is M."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-016', 16, 'If MARCH is coded as 43 (adding the letter positions A=1 … Z=26), what is the code for FLAG?', '[{"id": "ct-016-a", "label": "26"}, {"id": "ct-016-b", "label": "27"}, {"id": "ct-016-c", "label": "25"}, {"id": "ct-016-d", "label": "30"}]'::jsonb, 'ct-016-a', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["MARCH: 13 + 1 + 18 + 3 + 8 = 43.", "FLAG: 6 + 12 + 1 + 7 = 26."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-017', 17, 'What comes next in the series? 6, 10, 20, 24, 48, 52, ?', '[{"id": "ct-017-a", "label": "100"}, {"id": "ct-017-b", "label": "56"}, {"id": "ct-017-c", "label": "108"}, {"id": "ct-017-d", "label": "104"}]'::jsonb, 'ct-017-d', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +4, then ×2.", "The last step was +4, so the next is ×2: 52 × 2 = 104."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-018', 18, 'One number in this series is wrong. Which one? 8, 11, 18, 26, 38, 53', '[{"id": "ct-018-a", "label": "26"}, {"id": "ct-018-b", "label": "18"}, {"id": "ct-018-c", "label": "38"}, {"id": "ct-018-d", "label": "53"}]'::jsonb, 'ct-018-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 3 each time: 3, 6, 9, 12, 15.", "The correct series is 8, 11, 17, 26, 38, 53, so 18 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-019', 19, 'What is the smaller angle between the hour and minute hands of a clock at 9:44?', '[{"id": "ct-019-a", "label": "28°"}, {"id": "ct-019-b", "label": "33°"}, {"id": "ct-019-c", "label": "38°"}, {"id": "ct-019-d", "label": "6°"}]'::jsonb, 'ct-019-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 9 + 0.5 × 44 = 292°. Minute hand: 6 × 44 = 264°.", "Difference = 28°; the smaller angle is 28°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-020', 20, 'In a code, CADET is written as VGFCE. How is MARCH written in that code?', '[{"id": "ct-020-a", "label": "KFUDP"}, {"id": "ct-020-b", "label": "FAPYK"}, {"id": "ct-020-c", "label": "JETCO"}, {"id": "ct-020-d", "label": "OCTEJ"}]'::jsonb, 'ct-020-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter moves 2 forward, then the word is written backwards.", "MARCH → OCTEJ → JETCO."]}'::jsonb, 'hard', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-021', 21, 'What comes next in the series? 4, 17, 30, 43, ?', '[{"id": "ct-021-a", "label": "69"}, {"id": "ct-021-b", "label": "55"}, {"id": "ct-021-c", "label": "56"}, {"id": "ct-021-d", "label": "57"}]'::jsonb, 'ct-021-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 13 more than the one before.", "43 + 13 = 56."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-022', 22, 'In a row of cadets, Arjun is 15th from the front and 22nd from the back. How many cadets are in the row?', '[{"id": "ct-022-a", "label": "36"}, {"id": "ct-022-b", "label": "38"}, {"id": "ct-022-c", "label": "35"}, {"id": "ct-022-d", "label": "37"}]'::jsonb, 'ct-022-a', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 15 + 22 − 1.", "That is 36 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-023', 23, 'What comes next in the series? A, C, E, G, ?', '[{"id": "ct-023-a", "label": "H"}, {"id": "ct-023-b", "label": "J"}, {"id": "ct-023-c", "label": "K"}, {"id": "ct-023-d", "label": "I"}]'::jsonb, 'ct-023-d', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 2 places forward.", "G + 2 = I."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-024', 24, 'How many letters are there between O and V in the English alphabet?', '[{"id": "ct-024-a", "label": "8"}, {"id": "ct-024-b", "label": "6"}, {"id": "ct-024-c", "label": "5"}, {"id": "ct-024-d", "label": "7"}]'::jsonb, 'ct-024-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["O is 15th and V is 22nd.", "Letters strictly between: 22 − 15 − 1 = 6."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-025', 25, 'What is 75% of 40?', '[{"id": "ct-025-a", "label": "60"}, {"id": "ct-025-b", "label": "30"}, {"id": "ct-025-c", "label": "20"}, {"id": "ct-025-d", "label": "40"}]'::jsonb, 'ct-025-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["75% means 75 out of every 100.", "40 × 75 ÷ 100 = 30."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-026', 26, 'What comes next in the series? 4, 12, 36, 108, ?', '[{"id": "ct-026-a", "label": "327"}, {"id": "ct-026-b", "label": "180"}, {"id": "ct-026-c", "label": "324"}, {"id": "ct-026-d", "label": "321"}]'::jsonb, 'ct-026-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 3 times the one before.", "108 × 3 = 324."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-027', 27, 'If the English alphabet is written backwards, which letter is 4th from the left?', '[{"id": "ct-027-a", "label": "X"}, {"id": "ct-027-b", "label": "W"}, {"id": "ct-027-c", "label": "D"}, {"id": "ct-027-d", "label": "V"}]'::jsonb, 'ct-027-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["Backwards, the 4th letter from the left is the 4th from the end of A–Z.", "That is letter number 27 − 4 = 23: W."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-028', 28, 'What comes next in the series? 9, 11, 15, 21, 29, ?', '[{"id": "ct-028-a", "label": "41"}, {"id": "ct-028-b", "label": "40"}, {"id": "ct-028-c", "label": "37"}, {"id": "ct-028-d", "label": "39"}]'::jsonb, 'ct-028-d', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 2, 4, 6, 8: each grows by 2.", "Next gap is 10: 29 + 10 = 39."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-029', 29, 'What is the smaller angle between the hour and minute hands of a clock at 7:30?', '[{"id": "ct-029-a", "label": "60°"}, {"id": "ct-029-b", "label": "45°"}, {"id": "ct-029-c", "label": "315°"}, {"id": "ct-029-d", "label": "30°"}]'::jsonb, 'ct-029-b', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 7 − 5.5 × 30| = 45°; the smaller angle is 45°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-030', 30, '5 March 2027 is a Friday. What day of the week is 20 March 2027?', '[{"id": "ct-030-a", "label": "Saturday"}, {"id": "ct-030-b", "label": "Sunday"}, {"id": "ct-030-c", "label": "Monday"}, {"id": "ct-030-d", "label": "Friday"}]'::jsonb, 'ct-030-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["20 − 5 = 15 days later; 15 = 2 weeks and 1 day.", "1 day after Friday is Saturday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-031', 31, 'In a code, CADET is written as AYBCR. How is FLAG written in that code?', '[{"id": "ct-031-a", "label": "EYJD"}, {"id": "ct-031-b", "label": "DJYE"}, {"id": "ct-031-c", "label": "EKZF"}, {"id": "ct-031-d", "label": "CIXD"}]'::jsonb, 'ct-031-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of CADET moves 2 back in the alphabet.", "Moving each letter of FLAG the same way gives DJYE."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-032', 32, 'Kabir walks 15 km north, then 16 km east, then 3 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-032-a", "label": "34 km"}, {"id": "ct-032-b", "label": "28 km"}, {"id": "ct-032-c", "label": "20 km"}, {"id": "ct-032-d", "label": "21 km"}]'::jsonb, 'ct-032-c', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 15 − 3 = 12 km north. East: 16 km.", "Distance = √(12² + 16²) = 20 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-033', 33, 'The average of five numbers is 25. If the number 25 is removed, what is the average of the other four?', '[{"id": "ct-033-a", "label": "25"}, {"id": "ct-033-b", "label": "27"}, {"id": "ct-033-c", "label": "26"}, {"id": "ct-033-d", "label": "24"}]'::jsonb, 'ct-033-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 25 = 125.", "Remove 25: 100; divide by 4 = 25."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-034', 34, 'Meera is 3 years older than Ravi. Their ages add up to 53. How old is Ravi?', '[{"id": "ct-034-a", "label": "26"}, {"id": "ct-034-b", "label": "24"}, {"id": "ct-034-c", "label": "28"}, {"id": "ct-034-d", "label": "25"}]'::jsonb, 'ct-034-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 3; so 2r + 3 = 53.", "r = (53 − 3) ÷ 2 = 25."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-035', 35, 'Which letter is 6th to the left of the 8th letter from the right of the English alphabet?', '[{"id": "ct-035-a", "label": "Y"}, {"id": "ct-035-b", "label": "L"}, {"id": "ct-035-c", "label": "M"}, {"id": "ct-035-d", "label": "N"}]'::jsonb, 'ct-035-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 8th from the right is letter 19 (S).", "6 to the left: 19 − 6 = 13, which is M."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-036', 36, 'If DRILL is coded as 55 (adding the letter positions A=1 … Z=26), what is the code for RIFLE?', '[{"id": "ct-036-a", "label": "51"}, {"id": "ct-036-b", "label": "50"}, {"id": "ct-036-c", "label": "49"}, {"id": "ct-036-d", "label": "55"}]'::jsonb, 'ct-036-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["DRILL: 4 + 18 + 9 + 12 + 12 = 55.", "RIFLE: 18 + 9 + 6 + 12 + 5 = 50."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-037', 37, 'Isha faces north. She turns left, turns left, turns right, then turns around. Which way is she facing now?', '[{"id": "ct-037-a", "label": "West"}, {"id": "ct-037-b", "label": "South"}, {"id": "ct-037-c", "label": "North"}, {"id": "ct-037-d", "label": "East"}]'::jsonb, 'ct-037-d', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting north, the net turn lands on east."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-038', 38, 'Aman can clean the barracks in 20 days and Dev in 30 days. Working together, how many days will they take?', '[{"id": "ct-038-a", "label": "10 days"}, {"id": "ct-038-b", "label": "14 days"}, {"id": "ct-038-c", "label": "25 days"}, {"id": "ct-038-d", "label": "12 days"}]'::jsonb, 'ct-038-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["In one day they do 1/20 + 1/30 = 50/600 of the job.", "Together: 600 ÷ 50 = 12 days."]}'::jsonb, 'hard', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-039', 39, 'What comes next in the series? 2, 3, 6, 7, 14, 15, ?', '[{"id": "ct-039-a", "label": "30"}, {"id": "ct-039-b", "label": "29"}, {"id": "ct-039-c", "label": "16"}, {"id": "ct-039-d", "label": "31"}]'::jsonb, 'ct-039-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +1, then ×2.", "The last step was +1, so the next is ×2: 15 × 2 = 30."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-040', 40, 'One number in this series is wrong. Which one? 9, 13, 18, 24, 32, 39', '[{"id": "ct-040-a", "label": "18"}, {"id": "ct-040-b", "label": "32"}, {"id": "ct-040-c", "label": "39"}, {"id": "ct-040-d", "label": "24"}]'::jsonb, 'ct-040-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 1 each time: 4, 5, 6, 7, 8.", "The correct series is 9, 13, 18, 24, 31, 39, so 32 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-041', 41, 'What comes next in the series? 25, 30, 35, 40, ?', '[{"id": "ct-041-a", "label": "45"}, {"id": "ct-041-b", "label": "44"}, {"id": "ct-041-c", "label": "50"}, {"id": "ct-041-d", "label": "46"}]'::jsonb, 'ct-041-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 5 more than the one before.", "40 + 5 = 45."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-042', 42, 'In a row of cadets, Arjun is 14th from the front and 19th from the back. How many cadets are in the row?', '[{"id": "ct-042-a", "label": "34"}, {"id": "ct-042-b", "label": "33"}, {"id": "ct-042-c", "label": "31"}, {"id": "ct-042-d", "label": "32"}]'::jsonb, 'ct-042-d', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 14 + 19 − 1.", "That is 32 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-043', 43, 'What comes next in the series? E, I, M, Q, ?', '[{"id": "ct-043-a", "label": "T"}, {"id": "ct-043-b", "label": "U"}, {"id": "ct-043-c", "label": "V"}, {"id": "ct-043-d", "label": "Y"}]'::jsonb, 'ct-043-b', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 4 places forward.", "Q + 4 = U."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-044', 44, 'How many letters are there between B and F in the English alphabet?', '[{"id": "ct-044-a", "label": "2"}, {"id": "ct-044-b", "label": "4"}, {"id": "ct-044-c", "label": "3"}, {"id": "ct-044-d", "label": "5"}]'::jsonb, 'ct-044-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["B is 2nd and F is 6th.", "Letters strictly between: 6 − 2 − 1 = 3."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-045', 45, 'What is 50% of 80?', '[{"id": "ct-045-a", "label": "80"}, {"id": "ct-045-b", "label": "40"}, {"id": "ct-045-c", "label": "30"}, {"id": "ct-045-d", "label": "50"}]'::jsonb, 'ct-045-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["50% means 50 out of every 100.", "80 × 50 ÷ 100 = 40."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-046', 46, 'What comes next in the series? 5, 10, 20, 40, ?', '[{"id": "ct-046-a", "label": "80"}, {"id": "ct-046-b", "label": "60"}, {"id": "ct-046-c", "label": "78"}, {"id": "ct-046-d", "label": "82"}]'::jsonb, 'ct-046-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 2 times the one before.", "40 × 2 = 80."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-047', 47, 'If the English alphabet is written backwards, which letter is 3rd from the left?', '[{"id": "ct-047-a", "label": "W"}, {"id": "ct-047-b", "label": "X"}, {"id": "ct-047-c", "label": "C"}, {"id": "ct-047-d", "label": "Y"}]'::jsonb, 'ct-047-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["Backwards, the 3rd letter from the left is the 3rd from the end of A–Z.", "That is letter number 27 − 3 = 24: X."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-048', 48, 'What is the smaller angle between the hour and minute hands of a clock at 2:00?', '[{"id": "ct-048-a", "label": "45°"}, {"id": "ct-048-b", "label": "60°"}, {"id": "ct-048-c", "label": "75°"}, {"id": "ct-048-d", "label": "300°"}]'::jsonb, 'ct-048-b', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 2 − 5.5 × 0| = 60°; the smaller angle is 60°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-049', 49, '3 December 2027 is a Friday. What day of the week is 21 December 2027?', '[{"id": "ct-049-a", "label": "Monday"}, {"id": "ct-049-b", "label": "Wednesday"}, {"id": "ct-049-c", "label": "Thursday"}, {"id": "ct-049-d", "label": "Tuesday"}]'::jsonb, 'ct-049-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["21 − 3 = 18 days later; 18 = 2 weeks and 4 days.", "4 days after Friday is Tuesday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-050', 50, 'In a code, HONOUR is written as JQPQWT. How is CAMP written in that code?', '[{"id": "ct-050-a", "label": "ROCE"}, {"id": "ct-050-b", "label": "FDPS"}, {"id": "ct-050-c", "label": "DBNQ"}, {"id": "ct-050-d", "label": "ECOR"}]'::jsonb, 'ct-050-d', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of HONOUR moves 2 forward in the alphabet.", "Moving each letter of CAMP the same way gives ECOR."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-051', 51, 'Kabir walks 12 km north, then 8 km east, then 6 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-051-a", "label": "10 km"}, {"id": "ct-051-b", "label": "26 km"}, {"id": "ct-051-c", "label": "14 km"}, {"id": "ct-051-d", "label": "11 km"}]'::jsonb, 'ct-051-a', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 12 − 6 = 6 km north. East: 8 km.", "Distance = √(6² + 8²) = 10 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-052', 52, 'The average of five numbers is 22. If the number 26 is removed, what is the average of the other four?', '[{"id": "ct-052-a", "label": "22"}, {"id": "ct-052-b", "label": "20"}, {"id": "ct-052-c", "label": "23"}, {"id": "ct-052-d", "label": "21"}]'::jsonb, 'ct-052-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 22 = 110.", "Remove 26: 84; divide by 4 = 21."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-053', 53, 'Meera is 3 years older than Ravi. Their ages add up to 43. How old is Ravi?', '[{"id": "ct-053-a", "label": "21"}, {"id": "ct-053-b", "label": "19"}, {"id": "ct-053-c", "label": "20"}, {"id": "ct-053-d", "label": "23"}]'::jsonb, 'ct-053-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 3; so 2r + 3 = 43.", "r = (43 − 3) ÷ 2 = 20."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-054', 54, 'Which letter is 7th to the left of the 11th letter from the right of the English alphabet?', '[{"id": "ct-054-a", "label": "H"}, {"id": "ct-054-b", "label": "W"}, {"id": "ct-054-c", "label": "I"}, {"id": "ct-054-d", "label": "J"}]'::jsonb, 'ct-054-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 11th from the right is letter 16 (P).", "7 to the left: 16 − 7 = 9, which is I."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-055', 55, 'If FLAG is coded as 26 (adding the letter positions A=1 … Z=26), what is the code for MARCH?', '[{"id": "ct-055-a", "label": "44"}, {"id": "ct-055-b", "label": "42"}, {"id": "ct-055-c", "label": "43"}, {"id": "ct-055-d", "label": "48"}]'::jsonb, 'ct-055-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["FLAG: 6 + 12 + 1 + 7 = 26.", "MARCH: 13 + 1 + 18 + 3 + 8 = 43."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-056', 56, 'What comes next in the series? 10, 12, 15, 19, 24, ?', '[{"id": "ct-056-a", "label": "31"}, {"id": "ct-056-b", "label": "32"}, {"id": "ct-056-c", "label": "30"}, {"id": "ct-056-d", "label": "29"}]'::jsonb, 'ct-056-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 2, 3, 4, 5: each grows by 1.", "Next gap is 6: 24 + 6 = 30."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-057', 57, 'What is the smaller angle between the hour and minute hands of a clock at 5:50?', '[{"id": "ct-057-a", "label": "130°"}, {"id": "ct-057-b", "label": "150°"}, {"id": "ct-057-c", "label": "125°"}, {"id": "ct-057-d", "label": "135°"}]'::jsonb, 'ct-057-c', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 5 + 0.5 × 50 = 175°. Minute hand: 6 × 50 = 300°.", "Difference = 125°; the smaller angle is 125°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-058', 58, 'In a code, DRILL is written as MMJSE. How is RIFLE written in that code?', '[{"id": "ct-058-a", "label": "SJGMF"}, {"id": "ct-058-b", "label": "GNHKT"}, {"id": "ct-058-c", "label": "DKEHQ"}, {"id": "ct-058-d", "label": "FMGJS"}]'::jsonb, 'ct-058-d', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter moves 1 forward, then the word is written backwards.", "RIFLE → SJGMF → FMGJS."]}'::jsonb, 'hard', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-059', 59, 'Isha faces south. She turns right, turns right, turns left, then turns right. Which way is she facing now?', '[{"id": "ct-059-a", "label": "South"}, {"id": "ct-059-b", "label": "West"}, {"id": "ct-059-c", "label": "North"}, {"id": "ct-059-d", "label": "East"}]'::jsonb, 'ct-059-c', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting south, the net turn lands on north."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-060', 60, 'Aman can clean the barracks in 12 days and Dev in 24 days. Working together, how many days will they take?', '[{"id": "ct-060-a", "label": "8 days"}, {"id": "ct-060-b", "label": "12 days"}, {"id": "ct-060-c", "label": "10 days"}, {"id": "ct-060-d", "label": "18 days"}]'::jsonb, 'ct-060-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["In one day they do 1/12 + 1/24 = 36/288 of the job.", "Together: 288 ÷ 36 = 8 days."]}'::jsonb, 'hard', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-061', 61, 'What comes next in the series? 17, 26, 35, 44, ?', '[{"id": "ct-061-a", "label": "52"}, {"id": "ct-061-b", "label": "53"}, {"id": "ct-061-c", "label": "62"}, {"id": "ct-061-d", "label": "54"}]'::jsonb, 'ct-061-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 9 more than the one before.", "44 + 9 = 53."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-062', 62, 'In a row of cadets, Arjun is 17th from the front and 7th from the back. How many cadets are in the row?', '[{"id": "ct-062-a", "label": "25"}, {"id": "ct-062-b", "label": "23"}, {"id": "ct-062-c", "label": "24"}, {"id": "ct-062-d", "label": "22"}]'::jsonb, 'ct-062-b', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 17 + 7 − 1.", "That is 23 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-063', 63, 'What comes next in the series? G, K, O, S, ?', '[{"id": "ct-063-a", "label": "V"}, {"id": "ct-063-b", "label": "W"}, {"id": "ct-063-c", "label": "A"}, {"id": "ct-063-d", "label": "X"}]'::jsonb, 'ct-063-b', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 4 places forward.", "S + 4 = W."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-064', 64, 'How many letters are there between L and P in the English alphabet?', '[{"id": "ct-064-a", "label": "5"}, {"id": "ct-064-b", "label": "4"}, {"id": "ct-064-c", "label": "3"}, {"id": "ct-064-d", "label": "2"}]'::jsonb, 'ct-064-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["L is 12th and P is 16th.", "Letters strictly between: 16 − 12 − 1 = 3."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-065', 65, 'What is 25% of 360?', '[{"id": "ct-065-a", "label": "100"}, {"id": "ct-065-b", "label": "80"}, {"id": "ct-065-c", "label": "180"}, {"id": "ct-065-d", "label": "90"}]'::jsonb, 'ct-065-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["25% means 25 out of every 100.", "360 × 25 ÷ 100 = 90."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-066', 66, 'If the English alphabet is written backwards, which letter is 12th from the left?', '[{"id": "ct-066-a", "label": "N"}, {"id": "ct-066-b", "label": "P"}, {"id": "ct-066-c", "label": "O"}, {"id": "ct-066-d", "label": "L"}]'::jsonb, 'ct-066-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["Backwards, the 12th letter from the left is the 12th from the end of A–Z.", "That is letter number 27 − 12 = 15: O."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-067', 67, 'What comes next in the series? 12, 17, 22, 27, ?', '[{"id": "ct-067-a", "label": "32"}, {"id": "ct-067-b", "label": "33"}, {"id": "ct-067-c", "label": "31"}, {"id": "ct-067-d", "label": "37"}]'::jsonb, 'ct-067-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 5 more than the one before.", "27 + 5 = 32."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-068', 68, 'What is the smaller angle between the hour and minute hands of a clock at 5:00?', '[{"id": "ct-068-a", "label": "165°"}, {"id": "ct-068-b", "label": "150°"}, {"id": "ct-068-c", "label": "135°"}, {"id": "ct-068-d", "label": "210°"}]'::jsonb, 'ct-068-b', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 5 − 5.5 × 0| = 150°; the smaller angle is 150°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-069', 69, '1 March 2027 is a Monday. What day of the week is 20 March 2027?', '[{"id": "ct-069-a", "label": "Sunday"}, {"id": "ct-069-b", "label": "Monday"}, {"id": "ct-069-c", "label": "Saturday"}, {"id": "ct-069-d", "label": "Friday"}]'::jsonb, 'ct-069-c', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["20 − 1 = 19 days later; 19 = 2 weeks and 5 days.", "5 days after Monday is Saturday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-070', 70, 'In a code, SQUAD is written as VTXDG. How is FLAG written in that code?', '[{"id": "ct-070-a", "label": "JDOI"}, {"id": "ct-070-b", "label": "IODJ"}, {"id": "ct-070-c", "label": "JPEK"}, {"id": "ct-070-d", "label": "HNCI"}]'::jsonb, 'ct-070-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of SQUAD moves 3 forward in the alphabet.", "Moving each letter of FLAG the same way gives IODJ."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-071', 71, 'Kabir walks 14 km north, then 16 km east, then 2 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-071-a", "label": "28 km"}, {"id": "ct-071-b", "label": "21 km"}, {"id": "ct-071-c", "label": "32 km"}, {"id": "ct-071-d", "label": "20 km"}]'::jsonb, 'ct-071-d', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 14 − 2 = 12 km north. East: 16 km.", "Distance = √(12² + 16²) = 20 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-072', 72, 'The average of five numbers is 12. If the number 36 is removed, what is the average of the other four?', '[{"id": "ct-072-a", "label": "12"}, {"id": "ct-072-b", "label": "6"}, {"id": "ct-072-c", "label": "5"}, {"id": "ct-072-d", "label": "7"}]'::jsonb, 'ct-072-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 12 = 60.", "Remove 36: 24; divide by 4 = 6."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-073', 73, 'Meera is 4 years older than Ravi. Their ages add up to 30. How old is Ravi?', '[{"id": "ct-073-a", "label": "14"}, {"id": "ct-073-b", "label": "13"}, {"id": "ct-073-c", "label": "17"}, {"id": "ct-073-d", "label": "12"}]'::jsonb, 'ct-073-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 4; so 2r + 4 = 30.", "r = (30 − 4) ÷ 2 = 13."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-074', 74, 'Which letter is 7th to the left of the 8th letter from the right of the English alphabet?', '[{"id": "ct-074-a", "label": "Z"}, {"id": "ct-074-b", "label": "K"}, {"id": "ct-074-c", "label": "L"}, {"id": "ct-074-d", "label": "M"}]'::jsonb, 'ct-074-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 8th from the right is letter 19 (S).", "7 to the left: 19 − 7 = 12, which is L."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-075', 75, 'If CADET is coded as 33 (adding the letter positions A=1 … Z=26), what is the code for RADAR?', '[{"id": "ct-075-a", "label": "43"}, {"id": "ct-075-b", "label": "41"}, {"id": "ct-075-c", "label": "42"}, {"id": "ct-075-d", "label": "47"}]'::jsonb, 'ct-075-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["CADET: 3 + 1 + 4 + 5 + 20 = 33.", "RADAR: 18 + 1 + 4 + 1 + 18 = 42."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-076', 76, 'What comes next in the series? 5, 7, 12, 20, 31, ?', '[{"id": "ct-076-a", "label": "48"}, {"id": "ct-076-b", "label": "42"}, {"id": "ct-076-c", "label": "45"}, {"id": "ct-076-d", "label": "46"}]'::jsonb, 'ct-076-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 2, 5, 8, 11: each grows by 3.", "Next gap is 14: 31 + 14 = 45."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-077', 77, 'What comes next in the series? 3, 7, 14, 18, 36, 40, ?', '[{"id": "ct-077-a", "label": "80"}, {"id": "ct-077-b", "label": "84"}, {"id": "ct-077-c", "label": "76"}, {"id": "ct-077-d", "label": "44"}]'::jsonb, 'ct-077-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +4, then ×2.", "The last step was +4, so the next is ×2: 40 × 2 = 80."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-078', 78, 'One number in this series is wrong. Which one? 8, 13, 19, 27, 34, 43', '[{"id": "ct-078-a", "label": "27"}, {"id": "ct-078-b", "label": "19"}, {"id": "ct-078-c", "label": "34"}, {"id": "ct-078-d", "label": "43"}]'::jsonb, 'ct-078-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 1 each time: 5, 6, 7, 8, 9.", "The correct series is 8, 13, 19, 26, 34, 43, so 27 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-079', 79, 'What is the smaller angle between the hour and minute hands of a clock at 4:40?', '[{"id": "ct-079-a", "label": "110°"}, {"id": "ct-079-b", "label": "120°"}, {"id": "ct-079-c", "label": "105°"}, {"id": "ct-079-d", "label": "100°"}]'::jsonb, 'ct-079-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 4 + 0.5 × 40 = 140°. Minute hand: 6 × 40 = 240°.", "Difference = 100°; the smaller angle is 100°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-080', 80, 'Isha faces south. She turns left, turns left, turns left, then turns right. Which way is she facing now?', '[{"id": "ct-080-a", "label": "West"}, {"id": "ct-080-b", "label": "South"}, {"id": "ct-080-c", "label": "North"}, {"id": "ct-080-d", "label": "East"}]'::jsonb, 'ct-080-c', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting south, the net turn lands on north."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-081', 81, 'In a row of cadets, Arjun is 13th from the front and 11th from the back. How many cadets are in the row?', '[{"id": "ct-081-a", "label": "22"}, {"id": "ct-081-b", "label": "25"}, {"id": "ct-081-c", "label": "23"}, {"id": "ct-081-d", "label": "24"}]'::jsonb, 'ct-081-c', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 13 + 11 − 1.", "That is 23 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-082', 82, 'What comes next in the series? C, E, G, I, ?', '[{"id": "ct-082-a", "label": "J"}, {"id": "ct-082-b", "label": "L"}, {"id": "ct-082-c", "label": "M"}, {"id": "ct-082-d", "label": "K"}]'::jsonb, 'ct-082-d', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 2 places forward.", "I + 2 = K."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-083', 83, 'How many letters are there between E and K in the English alphabet?', '[{"id": "ct-083-a", "label": "5"}, {"id": "ct-083-b", "label": "6"}, {"id": "ct-083-c", "label": "4"}, {"id": "ct-083-d", "label": "7"}]'::jsonb, 'ct-083-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["E is 5th and K is 11th.", "Letters strictly between: 11 − 5 − 1 = 5."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-084', 84, 'What is 75% of 240?', '[{"id": "ct-084-a", "label": "180"}, {"id": "ct-084-b", "label": "170"}, {"id": "ct-084-c", "label": "360"}, {"id": "ct-084-d", "label": "190"}]'::jsonb, 'ct-084-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["75% means 75 out of every 100.", "240 × 75 ÷ 100 = 180."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-085', 85, 'What comes next in the series? 5, 15, 45, 135, ?', '[{"id": "ct-085-a", "label": "225"}, {"id": "ct-085-b", "label": "408"}, {"id": "ct-085-c", "label": "402"}, {"id": "ct-085-d", "label": "405"}]'::jsonb, 'ct-085-d', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 3 times the one before.", "135 × 3 = 405."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-086', 86, 'What comes next in the series? 23, 28, 33, 38, ?', '[{"id": "ct-086-a", "label": "48"}, {"id": "ct-086-b", "label": "42"}, {"id": "ct-086-c", "label": "43"}, {"id": "ct-086-d", "label": "44"}]'::jsonb, 'ct-086-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 5 more than the one before.", "38 + 5 = 43."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-087', 87, 'In a row of cadets, Arjun is 17th from the front and 11th from the back. How many cadets are in the row?', '[{"id": "ct-087-a", "label": "28"}, {"id": "ct-087-b", "label": "27"}, {"id": "ct-087-c", "label": "26"}, {"id": "ct-087-d", "label": "29"}]'::jsonb, 'ct-087-b', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 17 + 11 − 1.", "That is 27 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-088', 88, 'What is the smaller angle between the hour and minute hands of a clock at 5:30?', '[{"id": "ct-088-a", "label": "30°"}, {"id": "ct-088-b", "label": "345°"}, {"id": "ct-088-c", "label": "0°"}, {"id": "ct-088-d", "label": "15°"}]'::jsonb, 'ct-088-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 5 − 5.5 × 30| = 15°; the smaller angle is 15°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-089', 89, '4 April 2027 is a Sunday. What day of the week is 20 April 2027?', '[{"id": "ct-089-a", "label": "Wednesday"}, {"id": "ct-089-b", "label": "Thursday"}, {"id": "ct-089-c", "label": "Monday"}, {"id": "ct-089-d", "label": "Tuesday"}]'::jsonb, 'ct-089-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["20 − 4 = 16 days later; 16 = 2 weeks and 2 days.", "2 days after Sunday is Tuesday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-090', 90, 'In a code, SQUAD is written as USWCF. How is MEDAL written in that code?', '[{"id": "ct-090-a", "label": "NFEBM"}, {"id": "ct-090-b", "label": "NCFGO"}, {"id": "ct-090-c", "label": "PHGDO"}, {"id": "ct-090-d", "label": "OGFCN"}]'::jsonb, 'ct-090-d', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of SQUAD moves 2 forward in the alphabet.", "Moving each letter of MEDAL the same way gives OGFCN."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-091', 91, 'Kabir walks 9 km north, then 8 km east, then 3 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-091-a", "label": "14 km"}, {"id": "ct-091-b", "label": "20 km"}, {"id": "ct-091-c", "label": "10 km"}, {"id": "ct-091-d", "label": "11 km"}]'::jsonb, 'ct-091-c', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 9 − 3 = 6 km north. East: 8 km.", "Distance = √(6² + 8²) = 10 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-092', 92, 'The average of five numbers is 21. If the number 37 is removed, what is the average of the other four?', '[{"id": "ct-092-a", "label": "18"}, {"id": "ct-092-b", "label": "21"}, {"id": "ct-092-c", "label": "17"}, {"id": "ct-092-d", "label": "16"}]'::jsonb, 'ct-092-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 21 = 105.", "Remove 37: 68; divide by 4 = 17."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-093', 93, 'Meera is 12 years older than Ravi. Their ages add up to 28. How old is Ravi?', '[{"id": "ct-093-a", "label": "9"}, {"id": "ct-093-b", "label": "7"}, {"id": "ct-093-c", "label": "8"}, {"id": "ct-093-d", "label": "20"}]'::jsonb, 'ct-093-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 12; so 2r + 12 = 28.", "r = (28 − 12) ÷ 2 = 8."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-094', 94, 'Which letter is 3rd to the left of the 11th letter from the right of the English alphabet?', '[{"id": "ct-094-a", "label": "N"}, {"id": "ct-094-b", "label": "M"}, {"id": "ct-094-c", "label": "L"}, {"id": "ct-094-d", "label": "S"}]'::jsonb, 'ct-094-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 11th from the right is letter 16 (P).", "3 to the left: 16 − 3 = 13, which is M."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-095', 95, 'What comes next in the series? 6, 10, 15, 21, 28, ?', '[{"id": "ct-095-a", "label": "38"}, {"id": "ct-095-b", "label": "37"}, {"id": "ct-095-c", "label": "36"}, {"id": "ct-095-d", "label": "35"}]'::jsonb, 'ct-095-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 4, 5, 6, 7: each grows by 1.", "Next gap is 8: 28 + 8 = 36."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-096', 96, 'What is the smaller angle between the hour and minute hands of a clock at 9:30?', '[{"id": "ct-096-a", "label": "105°"}, {"id": "ct-096-b", "label": "90°"}, {"id": "ct-096-c", "label": "255°"}, {"id": "ct-096-d", "label": "120°"}]'::jsonb, 'ct-096-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 9 − 5.5 × 30| = 105°; the smaller angle is 105°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-097', 97, 'What comes next in the series? 4, 7, 14, 17, 34, 37, ?', '[{"id": "ct-097-a", "label": "71"}, {"id": "ct-097-b", "label": "74"}, {"id": "ct-097-c", "label": "40"}, {"id": "ct-097-d", "label": "77"}]'::jsonb, 'ct-097-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +3, then ×2.", "The last step was +3, so the next is ×2: 37 × 2 = 74."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-098', 98, 'One number in this series is wrong. Which one? 2, 7, 13, 20, 27, 37', '[{"id": "ct-098-a", "label": "27"}, {"id": "ct-098-b", "label": "13"}, {"id": "ct-098-c", "label": "37"}, {"id": "ct-098-d", "label": "20"}]'::jsonb, 'ct-098-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 1 each time: 5, 6, 7, 8, 9.", "The correct series is 2, 7, 13, 20, 28, 37, so 27 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-099', 99, 'What is the smaller angle between the hour and minute hands of a clock at 6:10?', '[{"id": "ct-099-a", "label": "120°"}, {"id": "ct-099-b", "label": "135°"}, {"id": "ct-099-c", "label": "130°"}, {"id": "ct-099-d", "label": "125°"}]'::jsonb, 'ct-099-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 6 + 0.5 × 10 = 185°. Minute hand: 6 × 10 = 60°.", "Difference = 125°; the smaller angle is 125°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-100', 100, 'In a code, RANK is written as MPCT. How is SQUAD written in that code?', '[{"id": "ct-100-a", "label": "BYSOQ"}, {"id": "ct-100-b", "label": "USWCF"}, {"id": "ct-100-c", "label": "FCWSU"}, {"id": "ct-100-d", "label": "GDXTV"}]'::jsonb, 'ct-100-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter moves 2 forward, then the word is written backwards.", "SQUAD → USWCF → FCWSU."]}'::jsonb, 'hard', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-101', 101, 'How many letters are there between D and M in the English alphabet?', '[{"id": "ct-101-a", "label": "9"}, {"id": "ct-101-b", "label": "7"}, {"id": "ct-101-c", "label": "10"}, {"id": "ct-101-d", "label": "8"}]'::jsonb, 'ct-101-d', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["D is 4th and M is 13th.", "Letters strictly between: 13 − 4 − 1 = 8."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-102', 102, 'What is 10% of 200?', '[{"id": "ct-102-a", "label": "20"}, {"id": "ct-102-b", "label": "10"}, {"id": "ct-102-c", "label": "30"}, {"id": "ct-102-d", "label": "40"}]'::jsonb, 'ct-102-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["10% means 10 out of every 100.", "200 × 10 ÷ 100 = 20."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-103', 103, 'What comes next in the series? 17, 23, 29, 35, ?', '[{"id": "ct-103-a", "label": "41"}, {"id": "ct-103-b", "label": "40"}, {"id": "ct-103-c", "label": "42"}, {"id": "ct-103-d", "label": "47"}]'::jsonb, 'ct-103-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 6 more than the one before.", "35 + 6 = 41."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-104', 104, 'In a row of cadets, Arjun is 9th from the front and 15th from the back. How many cadets are in the row?', '[{"id": "ct-104-a", "label": "25"}, {"id": "ct-104-b", "label": "22"}, {"id": "ct-104-c", "label": "24"}, {"id": "ct-104-d", "label": "23"}]'::jsonb, 'ct-104-d', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 9 + 15 − 1.", "That is 23 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-105', 105, 'What comes next in the series? D, F, H, J, ?', '[{"id": "ct-105-a", "label": "M"}, {"id": "ct-105-b", "label": "L"}, {"id": "ct-105-c", "label": "K"}, {"id": "ct-105-d", "label": "N"}]'::jsonb, 'ct-105-b', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 2 places forward.", "J + 2 = L."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-106', 106, 'How many letters are there between C and K in the English alphabet?', '[{"id": "ct-106-a", "label": "8"}, {"id": "ct-106-b", "label": "9"}, {"id": "ct-106-c", "label": "7"}, {"id": "ct-106-d", "label": "6"}]'::jsonb, 'ct-106-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["C is 3rd and K is 11th.", "Letters strictly between: 11 − 3 − 1 = 7."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-107', 107, 'What is 25% of 160?', '[{"id": "ct-107-a", "label": "40"}, {"id": "ct-107-b", "label": "80"}, {"id": "ct-107-c", "label": "50"}, {"id": "ct-107-d", "label": "30"}]'::jsonb, 'ct-107-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["25% means 25 out of every 100.", "160 × 25 ÷ 100 = 40."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-108', 108, 'In a code, SQUAD is written as QOSYB. How is TROOP written in that code?', '[{"id": "ct-108-a", "label": "NMMPR"}, {"id": "ct-108-b", "label": "RPMMN"}, {"id": "ct-108-c", "label": "SQNNO"}, {"id": "ct-108-d", "label": "QOLLM"}]'::jsonb, 'ct-108-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of SQUAD moves 2 back in the alphabet.", "Moving each letter of TROOP the same way gives RPMMN."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-109', 109, 'The average of five numbers is 29. If the number 13 is removed, what is the average of the other four?', '[{"id": "ct-109-a", "label": "34"}, {"id": "ct-109-b", "label": "29"}, {"id": "ct-109-c", "label": "33"}, {"id": "ct-109-d", "label": "32"}]'::jsonb, 'ct-109-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 29 = 145.", "Remove 13: 132; divide by 4 = 33."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-110', 110, 'Meera is 4 years older than Ravi. Their ages add up to 42. How old is Ravi?', '[{"id": "ct-110-a", "label": "20"}, {"id": "ct-110-b", "label": "18"}, {"id": "ct-110-c", "label": "23"}, {"id": "ct-110-d", "label": "19"}]'::jsonb, 'ct-110-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 4; so 2r + 4 = 42.", "r = (42 − 4) ÷ 2 = 19."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-111', 111, 'Which letter is 3rd to the left of the 9th letter from the right of the English alphabet?', '[{"id": "ct-111-a", "label": "O"}, {"id": "ct-111-b", "label": "P"}, {"id": "ct-111-c", "label": "U"}, {"id": "ct-111-d", "label": "N"}]'::jsonb, 'ct-111-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 9th from the right is letter 18 (R).", "3 to the left: 18 − 3 = 15, which is O."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-112', 112, 'What comes next in the series? 2, 5, 11, 20, 32, ?', '[{"id": "ct-112-a", "label": "47"}, {"id": "ct-112-b", "label": "44"}, {"id": "ct-112-c", "label": "50"}, {"id": "ct-112-d", "label": "48"}]'::jsonb, 'ct-112-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 3, 6, 9, 12: each grows by 3.", "Next gap is 15: 32 + 15 = 47."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-113', 113, 'What is the smaller angle between the hour and minute hands of a clock at 4:00?', '[{"id": "ct-113-a", "label": "120°"}, {"id": "ct-113-b", "label": "105°"}, {"id": "ct-113-c", "label": "135°"}, {"id": "ct-113-d", "label": "240°"}]'::jsonb, 'ct-113-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 4 − 5.5 × 0| = 120°; the smaller angle is 120°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-114', 114, '2 December 2027 is a Thursday. What day of the week is 15 December 2027?', '[{"id": "ct-114-a", "label": "Friday"}, {"id": "ct-114-b", "label": "Wednesday"}, {"id": "ct-114-c", "label": "Thursday"}, {"id": "ct-114-d", "label": "Tuesday"}]'::jsonb, 'ct-114-b', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["15 − 2 = 13 days later; 13 = 1 week and 6 days.", "6 days after Thursday is Wednesday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-115', 115, 'In a code, CAMP is written as DBNQ. How is SQUAD written in that code?', '[{"id": "ct-115-a", "label": "USWCF"}, {"id": "ct-115-b", "label": "TRVBE"}, {"id": "ct-115-c", "label": "SQUAD"}, {"id": "ct-115-d", "label": "EBVRT"}]'::jsonb, 'ct-115-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of CAMP moves 1 forward in the alphabet.", "Moving each letter of SQUAD the same way gives TRVBE."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-116', 116, 'Kabir walks 12 km north, then 15 km east, then 4 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-116-a", "label": "17 km"}, {"id": "ct-116-b", "label": "31 km"}, {"id": "ct-116-c", "label": "23 km"}, {"id": "ct-116-d", "label": "18 km"}]'::jsonb, 'ct-116-a', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 12 − 4 = 8 km north. East: 15 km.", "Distance = √(8² + 15²) = 17 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-117', 117, 'Isha faces south. She turns right, turns right, turns left, then turns left. Which way is she facing now?', '[{"id": "ct-117-a", "label": "South"}, {"id": "ct-117-b", "label": "North"}, {"id": "ct-117-c", "label": "East"}, {"id": "ct-117-d", "label": "West"}]'::jsonb, 'ct-117-a', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting south, the net turn lands on south."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-118', 118, 'Aman can clean the barracks in 30 days and Dev in 60 days. Working together, how many days will they take?', '[{"id": "ct-118-a", "label": "22 days"}, {"id": "ct-118-b", "label": "20 days"}, {"id": "ct-118-c", "label": "45 days"}, {"id": "ct-118-d", "label": "30 days"}]'::jsonb, 'ct-118-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["In one day they do 1/30 + 1/60 = 90/1800 of the job.", "Together: 1800 ÷ 90 = 20 days."]}'::jsonb, 'hard', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-119', 119, 'What comes next in the series? 6, 7, 21, 22, 66, 67, ?', '[{"id": "ct-119-a", "label": "200"}, {"id": "ct-119-b", "label": "201"}, {"id": "ct-119-c", "label": "202"}, {"id": "ct-119-d", "label": "68"}]'::jsonb, 'ct-119-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +1, then ×3.", "The last step was +1, so the next is ×3: 67 × 3 = 201."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-120', 120, 'One number in this series is wrong. Which one? 7, 10, 14, 22, 31, 42', '[{"id": "ct-120-a", "label": "14"}, {"id": "ct-120-b", "label": "31"}, {"id": "ct-120-c", "label": "22"}, {"id": "ct-120-d", "label": "42"}]'::jsonb, 'ct-120-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 2 each time: 3, 5, 7, 9, 11.", "The correct series is 7, 10, 15, 22, 31, 42, so 14 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-121', 121, 'What comes next in the series? 3, 9, 27, 81, ?', '[{"id": "ct-121-a", "label": "135"}, {"id": "ct-121-b", "label": "243"}, {"id": "ct-121-c", "label": "240"}, {"id": "ct-121-d", "label": "246"}]'::jsonb, 'ct-121-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 3 times the one before.", "81 × 3 = 243."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-122', 122, 'If the English alphabet is written backwards, which letter is 7th from the left?', '[{"id": "ct-122-a", "label": "S"}, {"id": "ct-122-b", "label": "U"}, {"id": "ct-122-c", "label": "G"}, {"id": "ct-122-d", "label": "T"}]'::jsonb, 'ct-122-d', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["Backwards, the 7th letter from the left is the 7th from the end of A–Z.", "That is letter number 27 − 7 = 20: T."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-123', 123, 'What comes next in the series? 21, 27, 33, 39, ?', '[{"id": "ct-123-a", "label": "44"}, {"id": "ct-123-b", "label": "46"}, {"id": "ct-123-c", "label": "45"}, {"id": "ct-123-d", "label": "51"}]'::jsonb, 'ct-123-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 6 more than the one before.", "39 + 6 = 45."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-124', 124, 'In a row of cadets, Arjun is 9th from the front and 13th from the back. How many cadets are in the row?', '[{"id": "ct-124-a", "label": "23"}, {"id": "ct-124-b", "label": "20"}, {"id": "ct-124-c", "label": "22"}, {"id": "ct-124-d", "label": "21"}]'::jsonb, 'ct-124-d', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 9 + 13 − 1.", "That is 21 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-125', 125, 'What comes next in the series? F, J, N, R, ?', '[{"id": "ct-125-a", "label": "W"}, {"id": "ct-125-b", "label": "V"}, {"id": "ct-125-c", "label": "Z"}, {"id": "ct-125-d", "label": "U"}]'::jsonb, 'ct-125-b', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 4 places forward.", "R + 4 = V."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-126', 126, 'What is 25% of 40?', '[{"id": "ct-126-a", "label": "20"}, {"id": "ct-126-b", "label": "0"}, {"id": "ct-126-c", "label": "10"}, {"id": "ct-126-d", "label": "15"}]'::jsonb, 'ct-126-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["25% means 25 out of every 100.", "40 × 25 ÷ 100 = 10."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-127', 127, 'What comes next in the series? 3, 15, 27, 39, ?', '[{"id": "ct-127-a", "label": "51"}, {"id": "ct-127-b", "label": "63"}, {"id": "ct-127-c", "label": "52"}, {"id": "ct-127-d", "label": "50"}]'::jsonb, 'ct-127-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 12 more than the one before.", "39 + 12 = 51."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-128', 128, 'The average of five numbers is 25. If the number 17 is removed, what is the average of the other four?', '[{"id": "ct-128-a", "label": "26"}, {"id": "ct-128-b", "label": "28"}, {"id": "ct-128-c", "label": "27"}, {"id": "ct-128-d", "label": "25"}]'::jsonb, 'ct-128-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 25 = 125.", "Remove 17: 108; divide by 4 = 27."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-129', 129, 'Meera is 7 years older than Ravi. Their ages add up to 47. How old is Ravi?', '[{"id": "ct-129-a", "label": "27"}, {"id": "ct-129-b", "label": "19"}, {"id": "ct-129-c", "label": "21"}, {"id": "ct-129-d", "label": "20"}]'::jsonb, 'ct-129-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 7; so 2r + 7 = 47.", "r = (47 − 7) ÷ 2 = 20."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-130', 130, 'Which letter is 6th to the left of the 6th letter from the right of the English alphabet?', '[{"id": "ct-130-a", "label": "N"}, {"id": "ct-130-b", "label": "A"}, {"id": "ct-130-c", "label": "O"}, {"id": "ct-130-d", "label": "P"}]'::jsonb, 'ct-130-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 6th from the right is letter 21 (U).", "6 to the left: 21 − 6 = 15, which is O."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-131', 131, 'If RIFLE is coded as 50 (adding the letter positions A=1 … Z=26), what is the code for RANK?', '[{"id": "ct-131-a", "label": "43"}, {"id": "ct-131-b", "label": "48"}, {"id": "ct-131-c", "label": "44"}, {"id": "ct-131-d", "label": "45"}]'::jsonb, 'ct-131-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["RIFLE: 18 + 9 + 6 + 12 + 5 = 50.", "RANK: 18 + 1 + 14 + 11 = 44."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-132', 132, 'What comes next in the series? 5, 6, 9, 14, 21, ?', '[{"id": "ct-132-a", "label": "32"}, {"id": "ct-132-b", "label": "28"}, {"id": "ct-132-c", "label": "31"}, {"id": "ct-132-d", "label": "30"}]'::jsonb, 'ct-132-d', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 1, 3, 5, 7: each grows by 2.", "Next gap is 9: 21 + 9 = 30."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-133', 133, 'What is the smaller angle between the hour and minute hands of a clock at 10:30?', '[{"id": "ct-133-a", "label": "120°"}, {"id": "ct-133-b", "label": "150°"}, {"id": "ct-133-c", "label": "135°"}, {"id": "ct-133-d", "label": "225°"}]'::jsonb, 'ct-133-c', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 10 − 5.5 × 30| = 135°; the smaller angle is 135°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-134', 134, '7 January 2027 is a Thursday. What day of the week is 19 January 2027?', '[{"id": "ct-134-a", "label": "Monday"}, {"id": "ct-134-b", "label": "Wednesday"}, {"id": "ct-134-c", "label": "Thursday"}, {"id": "ct-134-d", "label": "Tuesday"}]'::jsonb, 'ct-134-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["19 − 7 = 12 days later; 12 = 1 week and 5 days.", "5 days after Thursday is Tuesday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-135', 135, 'In a code, RANK is written as PYLI. How is HONOUR written in that code?', '[{"id": "ct-135-a", "label": "GNMNTQ"}, {"id": "ct-135-b", "label": "ELKLRO"}, {"id": "ct-135-c", "label": "FMLMSP"}, {"id": "ct-135-d", "label": "PSMLMF"}]'::jsonb, 'ct-135-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of RANK moves 2 back in the alphabet.", "Moving each letter of HONOUR the same way gives FMLMSP."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-136', 136, 'Kabir walks 12 km north, then 12 km east, then 3 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-136-a", "label": "16 km"}, {"id": "ct-136-b", "label": "21 km"}, {"id": "ct-136-c", "label": "27 km"}, {"id": "ct-136-d", "label": "15 km"}]'::jsonb, 'ct-136-d', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 12 − 3 = 9 km north. East: 12 km.", "Distance = √(9² + 12²) = 15 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-137', 137, 'What is the smaller angle between the hour and minute hands of a clock at 7:14?', '[{"id": "ct-137-a", "label": "126°"}, {"id": "ct-137-b", "label": "138°"}, {"id": "ct-137-c", "label": "143°"}, {"id": "ct-137-d", "label": "133°"}]'::jsonb, 'ct-137-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 7 + 0.5 × 14 = 217°. Minute hand: 6 × 14 = 84°.", "Difference = 133°; the smaller angle is 133°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-138', 138, 'In a code, SALUTE is written as GVWNCU. How is HONOUR written in that code?', '[{"id": "ct-138-a", "label": "PSMLMF"}, {"id": "ct-138-b", "label": "UXRQRK"}, {"id": "ct-138-c", "label": "TWQPQJ"}, {"id": "ct-138-d", "label": "JQPQWT"}]'::jsonb, 'ct-138-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter moves 2 forward, then the word is written backwards.", "HONOUR → JQPQWT → TWQPQJ."]}'::jsonb, 'hard', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-139', 139, 'Isha faces north. She turns left, turns left, turns right, then turns right. Which way is she facing now?', '[{"id": "ct-139-a", "label": "West"}, {"id": "ct-139-b", "label": "North"}, {"id": "ct-139-c", "label": "South"}, {"id": "ct-139-d", "label": "East"}]'::jsonb, 'ct-139-b', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting north, the net turn lands on north."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-140', 140, 'Aman can clean the barracks in 12 days and Dev in 36 days. Working together, how many days will they take?', '[{"id": "ct-140-a", "label": "8 days"}, {"id": "ct-140-b", "label": "24 days"}, {"id": "ct-140-c", "label": "11 days"}, {"id": "ct-140-d", "label": "9 days"}]'::jsonb, 'ct-140-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["In one day they do 1/12 + 1/36 = 48/432 of the job.", "Together: 432 ÷ 48 = 9 days."]}'::jsonb, 'hard', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-141', 141, 'In a row of cadets, Arjun is 16th from the front and 14th from the back. How many cadets are in the row?', '[{"id": "ct-141-a", "label": "29"}, {"id": "ct-141-b", "label": "31"}, {"id": "ct-141-c", "label": "30"}, {"id": "ct-141-d", "label": "28"}]'::jsonb, 'ct-141-a', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 16 + 14 − 1.", "That is 29 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-142', 142, 'What comes next in the series? A, D, G, J, ?', '[{"id": "ct-142-a", "label": "M"}, {"id": "ct-142-b", "label": "L"}, {"id": "ct-142-c", "label": "P"}, {"id": "ct-142-d", "label": "N"}]'::jsonb, 'ct-142-a', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 3 places forward.", "J + 3 = M."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-143', 143, 'How many letters are there between E and L in the English alphabet?', '[{"id": "ct-143-a", "label": "8"}, {"id": "ct-143-b", "label": "6"}, {"id": "ct-143-c", "label": "7"}, {"id": "ct-143-d", "label": "5"}]'::jsonb, 'ct-143-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["E is 5th and L is 12th.", "Letters strictly between: 12 − 5 − 1 = 6."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-144', 144, 'What is 10% of 160?', '[{"id": "ct-144-a", "label": "6"}, {"id": "ct-144-b", "label": "16"}, {"id": "ct-144-c", "label": "32"}, {"id": "ct-144-d", "label": "26"}]'::jsonb, 'ct-144-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["10% means 10 out of every 100.", "160 × 10 ÷ 100 = 16."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-145', 145, 'What comes next in the series? 11, 19, 27, 35, ?', '[{"id": "ct-145-a", "label": "44"}, {"id": "ct-145-b", "label": "42"}, {"id": "ct-145-c", "label": "43"}, {"id": "ct-145-d", "label": "51"}]'::jsonb, 'ct-145-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 8 more than the one before.", "35 + 8 = 43."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-146', 146, 'In a row of cadets, Arjun is 9th from the front and 8th from the back. How many cadets are in the row?', '[{"id": "ct-146-a", "label": "17"}, {"id": "ct-146-b", "label": "16"}, {"id": "ct-146-c", "label": "18"}, {"id": "ct-146-d", "label": "15"}]'::jsonb, 'ct-146-b', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 9 + 8 − 1.", "That is 16 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-147', 147, 'What comes next in the series? C, F, I, L, ?', '[{"id": "ct-147-a", "label": "P"}, {"id": "ct-147-b", "label": "N"}, {"id": "ct-147-c", "label": "O"}, {"id": "ct-147-d", "label": "R"}]'::jsonb, 'ct-147-c', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 3 places forward.", "L + 3 = O."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-148', 148, 'The average of five numbers is 18. If the number 18 is removed, what is the average of the other four?', '[{"id": "ct-148-a", "label": "20"}, {"id": "ct-148-b", "label": "19"}, {"id": "ct-148-c", "label": "18"}, {"id": "ct-148-d", "label": "17"}]'::jsonb, 'ct-148-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 18 = 90.", "Remove 18: 72; divide by 4 = 18."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-149', 149, 'Meera is 10 years older than Ravi. Their ages add up to 58. How old is Ravi?', '[{"id": "ct-149-a", "label": "24"}, {"id": "ct-149-b", "label": "23"}, {"id": "ct-149-c", "label": "34"}, {"id": "ct-149-d", "label": "25"}]'::jsonb, 'ct-149-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 10; so 2r + 10 = 58.", "r = (58 − 10) ÷ 2 = 24."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-150', 150, 'Which letter is 4th to the left of the 5th letter from the right of the English alphabet?', '[{"id": "ct-150-a", "label": "Z"}, {"id": "ct-150-b", "label": "S"}, {"id": "ct-150-c", "label": "Q"}, {"id": "ct-150-d", "label": "R"}]'::jsonb, 'ct-150-d', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 5th from the right is letter 22 (V).", "4 to the left: 22 − 4 = 18, which is R."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-151', 151, 'If RADAR is coded as 42 (adding the letter positions A=1 … Z=26), what is the code for CADET?', '[{"id": "ct-151-a", "label": "38"}, {"id": "ct-151-b", "label": "34"}, {"id": "ct-151-c", "label": "33"}, {"id": "ct-151-d", "label": "32"}]'::jsonb, 'ct-151-c', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["RADAR: 18 + 1 + 4 + 1 + 18 = 42.", "CADET: 3 + 1 + 4 + 5 + 20 = 33."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-152', 152, 'What comes next in the series? 11, 13, 18, 26, 37, ?', '[{"id": "ct-152-a", "label": "54"}, {"id": "ct-152-b", "label": "51"}, {"id": "ct-152-c", "label": "48"}, {"id": "ct-152-d", "label": "52"}]'::jsonb, 'ct-152-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 2, 5, 8, 11: each grows by 3.", "Next gap is 14: 37 + 14 = 51."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-153', 153, 'What is the smaller angle between the hour and minute hands of a clock at 3:30?', '[{"id": "ct-153-a", "label": "75°"}, {"id": "ct-153-b", "label": "60°"}, {"id": "ct-153-c", "label": "90°"}, {"id": "ct-153-d", "label": "285°"}]'::jsonb, 'ct-153-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 3 − 5.5 × 30| = 75°; the smaller angle is 75°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-154', 154, '1 December 2027 is a Wednesday. What day of the week is 12 December 2027?', '[{"id": "ct-154-a", "label": "Sunday"}, {"id": "ct-154-b", "label": "Tuesday"}, {"id": "ct-154-c", "label": "Monday"}, {"id": "ct-154-d", "label": "Saturday"}]'::jsonb, 'ct-154-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["12 − 1 = 11 days later; 11 = 1 week and 4 days.", "4 days after Wednesday is Sunday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-155', 155, 'In a code, RIFLE is written as ULIOH. How is CAMP written in that code?', '[{"id": "ct-155-a", "label": "FDPS"}, {"id": "ct-155-b", "label": "SPDF"}, {"id": "ct-155-c", "label": "ECOR"}, {"id": "ct-155-d", "label": "GEQT"}]'::jsonb, 'ct-155-a', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of RIFLE moves 3 forward in the alphabet.", "Moving each letter of CAMP the same way gives FDPS."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-156', 156, 'Kabir walks 17 km north, then 16 km east, then 5 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-156-a", "label": "21 km"}, {"id": "ct-156-b", "label": "38 km"}, {"id": "ct-156-c", "label": "20 km"}, {"id": "ct-156-d", "label": "28 km"}]'::jsonb, 'ct-156-c', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 17 − 5 = 12 km north. East: 16 km.", "Distance = √(12² + 16²) = 20 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-157', 157, 'What comes next in the series? 2, 6, 18, 22, 66, 70, ?', '[{"id": "ct-157-a", "label": "210"}, {"id": "ct-157-b", "label": "214"}, {"id": "ct-157-c", "label": "74"}, {"id": "ct-157-d", "label": "206"}]'::jsonb, 'ct-157-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +4, then ×3.", "The last step was +4, so the next is ×3: 70 × 3 = 210."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-158', 158, 'One number in this series is wrong. Which one? 5, 9, 14, 20, 26, 35', '[{"id": "ct-158-a", "label": "26"}, {"id": "ct-158-b", "label": "20"}, {"id": "ct-158-c", "label": "14"}, {"id": "ct-158-d", "label": "35"}]'::jsonb, 'ct-158-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 1 each time: 4, 5, 6, 7, 8.", "The correct series is 5, 9, 14, 20, 27, 35, so 26 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-159', 159, 'What is the smaller angle between the hour and minute hands of a clock at 11:10?', '[{"id": "ct-159-a", "label": "85°"}, {"id": "ct-159-b", "label": "90°"}, {"id": "ct-159-c", "label": "270°"}, {"id": "ct-159-d", "label": "95°"}]'::jsonb, 'ct-159-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 11 + 0.5 × 10 = 335°. Minute hand: 6 × 10 = 60°.", "Difference = 275°; the smaller angle is 85°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-160', 160, 'In a code, MARCH is written as IDSBN. How is SALUTE written in that code?', '[{"id": "ct-160-a", "label": "GVWNCU"}, {"id": "ct-160-b", "label": "DSTKZR"}, {"id": "ct-160-c", "label": "TBMVUF"}, {"id": "ct-160-d", "label": "FUVMBT"}]'::jsonb, 'ct-160-d', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter moves 1 forward, then the word is written backwards.", "SALUTE → TBMVUF → FUVMBT."]}'::jsonb, 'hard', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-161', 161, 'What comes next in the series? 2, 4, 8, 16, ?', '[{"id": "ct-161-a", "label": "34"}, {"id": "ct-161-b", "label": "32"}, {"id": "ct-161-c", "label": "24"}, {"id": "ct-161-d", "label": "30"}]'::jsonb, 'ct-161-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 2 times the one before.", "16 × 2 = 32."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-162', 162, 'What comes next in the series? 3, 14, 25, 36, ?', '[{"id": "ct-162-a", "label": "58"}, {"id": "ct-162-b", "label": "48"}, {"id": "ct-162-c", "label": "46"}, {"id": "ct-162-d", "label": "47"}]'::jsonb, 'ct-162-d', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 11 more than the one before.", "36 + 11 = 47."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-163', 163, 'In a row of cadets, Arjun is 15th from the front and 13th from the back. How many cadets are in the row?', '[{"id": "ct-163-a", "label": "29"}, {"id": "ct-163-b", "label": "28"}, {"id": "ct-163-c", "label": "27"}, {"id": "ct-163-d", "label": "26"}]'::jsonb, 'ct-163-c', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 15 + 13 − 1.", "That is 27 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-164', 164, 'How many letters are there between C and G in the English alphabet?', '[{"id": "ct-164-a", "label": "3"}, {"id": "ct-164-b", "label": "2"}, {"id": "ct-164-c", "label": "5"}, {"id": "ct-164-d", "label": "4"}]'::jsonb, 'ct-164-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["C is 3rd and G is 7th.", "Letters strictly between: 7 − 3 − 1 = 3."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-165', 165, 'What is 25% of 80?', '[{"id": "ct-165-a", "label": "10"}, {"id": "ct-165-b", "label": "40"}, {"id": "ct-165-c", "label": "20"}, {"id": "ct-165-d", "label": "30"}]'::jsonb, 'ct-165-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["25% means 25 out of every 100.", "80 × 25 ÷ 100 = 20."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-166', 166, 'If the English alphabet is written backwards, which letter is 9th from the left?', '[{"id": "ct-166-a", "label": "R"}, {"id": "ct-166-b", "label": "I"}, {"id": "ct-166-c", "label": "S"}, {"id": "ct-166-d", "label": "Q"}]'::jsonb, 'ct-166-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["Backwards, the 9th letter from the left is the 9th from the end of A–Z.", "That is letter number 27 − 9 = 18: R."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-167', 167, 'What comes next in the series? 12, 23, 34, 45, ?', '[{"id": "ct-167-a", "label": "67"}, {"id": "ct-167-b", "label": "56"}, {"id": "ct-167-c", "label": "55"}, {"id": "ct-167-d", "label": "57"}]'::jsonb, 'ct-167-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 11 more than the one before.", "45 + 11 = 56."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-168', 168, 'The average of five numbers is 27. If the number 15 is removed, what is the average of the other four?', '[{"id": "ct-168-a", "label": "29"}, {"id": "ct-168-b", "label": "30"}, {"id": "ct-168-c", "label": "27"}, {"id": "ct-168-d", "label": "31"}]'::jsonb, 'ct-168-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 27 = 135.", "Remove 15: 120; divide by 4 = 30."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-169', 169, 'Meera is 5 years older than Ravi. Their ages add up to 25. How old is Ravi?', '[{"id": "ct-169-a", "label": "11"}, {"id": "ct-169-b", "label": "10"}, {"id": "ct-169-c", "label": "15"}, {"id": "ct-169-d", "label": "9"}]'::jsonb, 'ct-169-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 5; so 2r + 5 = 25.", "r = (25 − 5) ÷ 2 = 10."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-170', 170, 'If CAMP is coded as 33 (adding the letter positions A=1 … Z=26), what is the code for BADGE?', '[{"id": "ct-170-a", "label": "20"}, {"id": "ct-170-b", "label": "19"}, {"id": "ct-170-c", "label": "24"}, {"id": "ct-170-d", "label": "18"}]'::jsonb, 'ct-170-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["CAMP: 3 + 1 + 13 + 16 = 33.", "BADGE: 2 + 1 + 4 + 7 + 5 = 19."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-171', 171, 'What comes next in the series? 12, 13, 16, 21, 28, ?', '[{"id": "ct-171-a", "label": "38"}, {"id": "ct-171-b", "label": "39"}, {"id": "ct-171-c", "label": "35"}, {"id": "ct-171-d", "label": "37"}]'::jsonb, 'ct-171-d', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 1, 3, 5, 7: each grows by 2.", "Next gap is 9: 28 + 9 = 37."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-172', 172, 'What is the smaller angle between the hour and minute hands of a clock at 6:00?', '[{"id": "ct-172-a", "label": "195°"}, {"id": "ct-172-b", "label": "165°"}, {"id": "ct-172-c", "label": "180°"}, {"id": "ct-172-d", "label": "210°"}]'::jsonb, 'ct-172-c', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 6 − 5.5 × 0| = 180°; the smaller angle is 180°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-173', 173, '9 April 2027 is a Friday. What day of the week is 28 April 2027?', '[{"id": "ct-173-a", "label": "Thursday"}, {"id": "ct-173-b", "label": "Friday"}, {"id": "ct-173-c", "label": "Tuesday"}, {"id": "ct-173-d", "label": "Wednesday"}]'::jsonb, 'ct-173-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["28 − 9 = 19 days later; 19 = 2 weeks and 5 days.", "5 days after Friday is Wednesday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-174', 174, 'In a code, MARCH is written as OCTEJ. How is TROOP written in that code?', '[{"id": "ct-174-a", "label": "VTQQR"}, {"id": "ct-174-b", "label": "USPPQ"}, {"id": "ct-174-c", "label": "RQQTV"}, {"id": "ct-174-d", "label": "WURRS"}]'::jsonb, 'ct-174-a', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of MARCH moves 2 forward in the alphabet.", "Moving each letter of TROOP the same way gives VTQQR."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-175', 175, 'The average of five numbers is 21. If the number 41 is removed, what is the average of the other four?', '[{"id": "ct-175-a", "label": "15"}, {"id": "ct-175-b", "label": "17"}, {"id": "ct-175-c", "label": "21"}, {"id": "ct-175-d", "label": "16"}]'::jsonb, 'ct-175-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 21 = 105.", "Remove 41: 64; divide by 4 = 16."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-176', 176, 'Meera is 6 years older than Ravi. Their ages add up to 52. How old is Ravi?', '[{"id": "ct-176-a", "label": "23"}, {"id": "ct-176-b", "label": "29"}, {"id": "ct-176-c", "label": "22"}, {"id": "ct-176-d", "label": "24"}]'::jsonb, 'ct-176-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 6; so 2r + 6 = 52.", "r = (52 − 6) ÷ 2 = 23."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-177', 177, 'Isha faces east. She turns right, turns right, turns left, then turns left. Which way is she facing now?', '[{"id": "ct-177-a", "label": "West"}, {"id": "ct-177-b", "label": "East"}, {"id": "ct-177-c", "label": "South"}, {"id": "ct-177-d", "label": "North"}]'::jsonb, 'ct-177-b', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting east, the net turn lands on east."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-178', 178, 'Aman can clean the barracks in 10 days and Dev in 15 days. Working together, how many days will they take?', '[{"id": "ct-178-a", "label": "6 days"}, {"id": "ct-178-b", "label": "5 days"}, {"id": "ct-178-c", "label": "8 days"}, {"id": "ct-178-d", "label": "12 days"}]'::jsonb, 'ct-178-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["In one day they do 1/10 + 1/15 = 25/150 of the job.", "Together: 150 ÷ 25 = 6 days."]}'::jsonb, 'hard', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-179', 179, 'What comes next in the series? 4, 5, 15, 16, 48, 49, ?', '[{"id": "ct-179-a", "label": "146"}, {"id": "ct-179-b", "label": "148"}, {"id": "ct-179-c", "label": "147"}, {"id": "ct-179-d", "label": "50"}]'::jsonb, 'ct-179-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +1, then ×3.", "The last step was +1, so the next is ×3: 49 × 3 = 147."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-180', 180, 'One number in this series is wrong. Which one? 7, 12, 19, 30, 39, 52', '[{"id": "ct-180-a", "label": "30"}, {"id": "ct-180-b", "label": "19"}, {"id": "ct-180-c", "label": "52"}, {"id": "ct-180-d", "label": "39"}]'::jsonb, 'ct-180-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 2 each time: 5, 7, 9, 11, 13.", "The correct series is 7, 12, 19, 28, 39, 52, so 30 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-181', 181, 'In a row of cadets, Arjun is 21st from the front and 11th from the back. How many cadets are in the row?', '[{"id": "ct-181-a", "label": "32"}, {"id": "ct-181-b", "label": "33"}, {"id": "ct-181-c", "label": "31"}, {"id": "ct-181-d", "label": "30"}]'::jsonb, 'ct-181-c', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 21 + 11 − 1.", "That is 31 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-182', 182, 'How many letters are there between E and M in the English alphabet?', '[{"id": "ct-182-a", "label": "8"}, {"id": "ct-182-b", "label": "9"}, {"id": "ct-182-c", "label": "7"}, {"id": "ct-182-d", "label": "6"}]'::jsonb, 'ct-182-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["E is 5th and M is 13th.", "Letters strictly between: 13 − 5 − 1 = 7."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-183', 183, 'What comes next in the series? 11, 17, 23, 29, ?', '[{"id": "ct-183-a", "label": "35"}, {"id": "ct-183-b", "label": "36"}, {"id": "ct-183-c", "label": "41"}, {"id": "ct-183-d", "label": "34"}]'::jsonb, 'ct-183-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 6 more than the one before.", "29 + 6 = 35."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-184', 184, 'In a row of cadets, Arjun is 17th from the front and 8th from the back. How many cadets are in the row?', '[{"id": "ct-184-a", "label": "23"}, {"id": "ct-184-b", "label": "26"}, {"id": "ct-184-c", "label": "25"}, {"id": "ct-184-d", "label": "24"}]'::jsonb, 'ct-184-d', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 17 + 8 − 1.", "That is 24 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-185', 185, 'How many letters are there between B and G in the English alphabet?', '[{"id": "ct-185-a", "label": "3"}, {"id": "ct-185-b", "label": "5"}, {"id": "ct-185-c", "label": "6"}, {"id": "ct-185-d", "label": "4"}]'::jsonb, 'ct-185-d', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["B is 2nd and G is 7th.", "Letters strictly between: 7 − 2 − 1 = 4."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-186', 186, 'What is 75% of 160?', '[{"id": "ct-186-a", "label": "130"}, {"id": "ct-186-b", "label": "120"}, {"id": "ct-186-c", "label": "110"}, {"id": "ct-186-d", "label": "240"}]'::jsonb, 'ct-186-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["75% means 75 out of every 100.", "160 × 75 ÷ 100 = 120."]}'::jsonb, 'easy', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-187', 187, 'What comes next in the series? 9, 19, 29, 39, ?', '[{"id": "ct-187-a", "label": "48"}, {"id": "ct-187-b", "label": "59"}, {"id": "ct-187-c", "label": "49"}, {"id": "ct-187-d", "label": "50"}]'::jsonb, 'ct-187-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 10 more than the one before.", "39 + 10 = 49."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-188', 188, 'Which letter is 7th to the left of the 6th letter from the right of the English alphabet?', '[{"id": "ct-188-a", "label": "B"}, {"id": "ct-188-b", "label": "N"}, {"id": "ct-188-c", "label": "M"}, {"id": "ct-188-d", "label": "O"}]'::jsonb, 'ct-188-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 6th from the right is letter 21 (U).", "7 to the left: 21 − 7 = 14, which is N."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-189', 189, 'If RANK is coded as 44 (adding the letter positions A=1 … Z=26), what is the code for SQUAD?', '[{"id": "ct-189-a", "label": "61"}, {"id": "ct-189-b", "label": "62"}, {"id": "ct-189-c", "label": "67"}, {"id": "ct-189-d", "label": "63"}]'::jsonb, 'ct-189-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["RANK: 18 + 1 + 14 + 11 = 44.", "SQUAD: 19 + 17 + 21 + 1 + 4 = 62."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-190', 190, 'What comes next in the series? 8, 11, 15, 20, 26, ?', '[{"id": "ct-190-a", "label": "33"}, {"id": "ct-190-b", "label": "34"}, {"id": "ct-190-c", "label": "35"}, {"id": "ct-190-d", "label": "32"}]'::jsonb, 'ct-190-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 3, 4, 5, 6: each grows by 1.", "Next gap is 7: 26 + 7 = 33."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-191', 191, 'What is the smaller angle between the hour and minute hands of a clock at 10:00?', '[{"id": "ct-191-a", "label": "60°"}, {"id": "ct-191-b", "label": "45°"}, {"id": "ct-191-c", "label": "300°"}, {"id": "ct-191-d", "label": "75°"}]'::jsonb, 'ct-191-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 10 − 5.5 × 0| = 300°; the smaller angle is 60°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-192', 192, '4 February 2027 is a Thursday. What day of the week is 14 February 2027?', '[{"id": "ct-192-a", "label": "Sunday"}, {"id": "ct-192-b", "label": "Tuesday"}, {"id": "ct-192-c", "label": "Saturday"}, {"id": "ct-192-d", "label": "Monday"}]'::jsonb, 'ct-192-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["14 − 4 = 10 days later; 10 = 1 week and 3 days.", "3 days after Thursday is Sunday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-193', 193, 'In a code, RIFLE is written as SJGMF. How is TROOP written in that code?', '[{"id": "ct-193-a", "label": "TROOP"}, {"id": "ct-193-b", "label": "USPPQ"}, {"id": "ct-193-c", "label": "VTQQR"}, {"id": "ct-193-d", "label": "QPPSU"}]'::jsonb, 'ct-193-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of RIFLE moves 1 forward in the alphabet.", "Moving each letter of TROOP the same way gives USPPQ."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-194', 194, 'Kabir walks 11 km north, then 8 km east, then 5 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-194-a", "label": "24 km"}, {"id": "ct-194-b", "label": "10 km"}, {"id": "ct-194-c", "label": "14 km"}, {"id": "ct-194-d", "label": "11 km"}]'::jsonb, 'ct-194-b', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 11 − 5 = 6 km north. East: 8 km.", "Distance = √(6² + 8²) = 10 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-195', 195, 'The average of five numbers is 12. If the number 40 is removed, what is the average of the other four?', '[{"id": "ct-195-a", "label": "12"}, {"id": "ct-195-b", "label": "6"}, {"id": "ct-195-c", "label": "4"}, {"id": "ct-195-d", "label": "5"}]'::jsonb, 'ct-195-d', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 12 = 60.", "Remove 40: 20; divide by 4 = 5."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-196', 196, 'Meera is 4 years older than Ravi. Their ages add up to 38. How old is Ravi?', '[{"id": "ct-196-a", "label": "17"}, {"id": "ct-196-b", "label": "21"}, {"id": "ct-196-c", "label": "16"}, {"id": "ct-196-d", "label": "18"}]'::jsonb, 'ct-196-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 4; so 2r + 4 = 38.", "r = (38 − 4) ÷ 2 = 17."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-197', 197, 'What is the smaller angle between the hour and minute hands of a clock at 7:26?', '[{"id": "ct-197-a", "label": "54°"}, {"id": "ct-197-b", "label": "72°"}, {"id": "ct-197-c", "label": "77°"}, {"id": "ct-197-d", "label": "67°"}]'::jsonb, 'ct-197-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 7 + 0.5 × 26 = 223°. Minute hand: 6 × 26 = 156°.", "Difference = 67°; the smaller angle is 67°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-198', 198, 'Isha faces south. She turns left, turns left, turns left, then turns around. Which way is she facing now?', '[{"id": "ct-198-a", "label": "South"}, {"id": "ct-198-b", "label": "West"}, {"id": "ct-198-c", "label": "North"}, {"id": "ct-198-d", "label": "East"}]'::jsonb, 'ct-198-d', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting south, the net turn lands on east."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-199', 199, 'What comes next in the series? 2, 5, 10, 13, 26, 29, ?', '[{"id": "ct-199-a", "label": "61"}, {"id": "ct-199-b", "label": "58"}, {"id": "ct-199-c", "label": "55"}, {"id": "ct-199-d", "label": "32"}]'::jsonb, 'ct-199-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +3, then ×2.", "The last step was +3, so the next is ×2: 29 × 2 = 58."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-200', 200, 'One number in this series is wrong. Which one? 8, 13, 19, 29, 40, 53', '[{"id": "ct-200-a", "label": "53"}, {"id": "ct-200-b", "label": "40"}, {"id": "ct-200-c", "label": "19"}, {"id": "ct-200-d", "label": "29"}]'::jsonb, 'ct-200-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 2 each time: 5, 7, 9, 11, 13.", "The correct series is 8, 13, 20, 29, 40, 53, so 19 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-201', 201, 'In a row of cadets, Arjun is 16th from the front and 11th from the back. How many cadets are in the row?', '[{"id": "ct-201-a", "label": "27"}, {"id": "ct-201-b", "label": "25"}, {"id": "ct-201-c", "label": "26"}, {"id": "ct-201-d", "label": "28"}]'::jsonb, 'ct-201-c', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 16 + 11 − 1.", "That is 26 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-202', 202, 'What comes next in the series? F, H, J, L, ?', '[{"id": "ct-202-a", "label": "M"}, {"id": "ct-202-b", "label": "P"}, {"id": "ct-202-c", "label": "O"}, {"id": "ct-202-d", "label": "N"}]'::jsonb, 'ct-202-d', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 2 places forward.", "L + 2 = N."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-203', 203, 'How many letters are there between D and K in the English alphabet?', '[{"id": "ct-203-a", "label": "8"}, {"id": "ct-203-b", "label": "7"}, {"id": "ct-203-c", "label": "6"}, {"id": "ct-203-d", "label": "5"}]'::jsonb, 'ct-203-c', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["D is 4th and K is 11th.", "Letters strictly between: 11 − 4 − 1 = 6."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-204', 204, 'What comes next in the series? 5, 12, 19, 26, ?', '[{"id": "ct-204-a", "label": "32"}, {"id": "ct-204-b", "label": "34"}, {"id": "ct-204-c", "label": "33"}, {"id": "ct-204-d", "label": "40"}]'::jsonb, 'ct-204-c', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 7 more than the one before.", "26 + 7 = 33."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-205', 205, 'In a row of cadets, Arjun is 15th from the front and 7th from the back. How many cadets are in the row?', '[{"id": "ct-205-a", "label": "21"}, {"id": "ct-205-b", "label": "23"}, {"id": "ct-205-c", "label": "20"}, {"id": "ct-205-d", "label": "22"}]'::jsonb, 'ct-205-a', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 15 + 7 − 1.", "That is 21 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-206', 206, 'How many letters are there between J and Q in the English alphabet?', '[{"id": "ct-206-a", "label": "7"}, {"id": "ct-206-b", "label": "6"}, {"id": "ct-206-c", "label": "8"}, {"id": "ct-206-d", "label": "5"}]'::jsonb, 'ct-206-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["J is 10th and Q is 17th.", "Letters strictly between: 17 − 10 − 1 = 6."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-207', 207, 'If the English alphabet is written backwards, which letter is 10th from the left?', '[{"id": "ct-207-a", "label": "J"}, {"id": "ct-207-b", "label": "Q"}, {"id": "ct-207-c", "label": "P"}, {"id": "ct-207-d", "label": "R"}]'::jsonb, 'ct-207-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["Backwards, the 10th letter from the left is the 10th from the end of A–Z.", "That is letter number 27 − 10 = 17: Q."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-208', 208, 'Which letter is 4th to the left of the 6th letter from the right of the English alphabet?', '[{"id": "ct-208-a", "label": "Q"}, {"id": "ct-208-b", "label": "Y"}, {"id": "ct-208-c", "label": "R"}, {"id": "ct-208-d", "label": "P"}]'::jsonb, 'ct-208-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 6th from the right is letter 21 (U).", "4 to the left: 21 − 4 = 17, which is Q."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-209', 209, 'What comes next in the series? 7, 10, 14, 19, 25, ?', '[{"id": "ct-209-a", "label": "33"}, {"id": "ct-209-b", "label": "32"}, {"id": "ct-209-c", "label": "34"}, {"id": "ct-209-d", "label": "31"}]'::jsonb, 'ct-209-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 3, 4, 5, 6: each grows by 1.", "Next gap is 7: 25 + 7 = 32."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-210', 210, '3 November 2027 is a Wednesday. What day of the week is 18 November 2027?', '[{"id": "ct-210-a", "label": "Friday"}, {"id": "ct-210-b", "label": "Thursday"}, {"id": "ct-210-c", "label": "Wednesday"}, {"id": "ct-210-d", "label": "Saturday"}]'::jsonb, 'ct-210-b', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["18 − 3 = 15 days later; 15 = 2 weeks and 1 day.", "1 day after Wednesday is Thursday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-211', 211, 'Kabir walks 8 km north, then 12 km east, then 3 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-211-a", "label": "14 km"}, {"id": "ct-211-b", "label": "17 km"}, {"id": "ct-211-c", "label": "13 km"}, {"id": "ct-211-d", "label": "23 km"}]'::jsonb, 'ct-211-c', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 8 − 3 = 5 km north. East: 12 km.", "Distance = √(5² + 12²) = 13 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-212', 212, 'The average of five numbers is 26. If the number 6 is removed, what is the average of the other four?', '[{"id": "ct-212-a", "label": "32"}, {"id": "ct-212-b", "label": "31"}, {"id": "ct-212-c", "label": "26"}, {"id": "ct-212-d", "label": "30"}]'::jsonb, 'ct-212-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 26 = 130.", "Remove 6: 124; divide by 4 = 31."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-213', 213, 'Meera is 8 years older than Ravi. Their ages add up to 52. How old is Ravi?', '[{"id": "ct-213-a", "label": "21"}, {"id": "ct-213-b", "label": "22"}, {"id": "ct-213-c", "label": "30"}, {"id": "ct-213-d", "label": "23"}]'::jsonb, 'ct-213-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 8; so 2r + 8 = 52.", "r = (52 − 8) ÷ 2 = 22."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-214', 214, 'Which letter is 5th to the left of the 10th letter from the right of the English alphabet?', '[{"id": "ct-214-a", "label": "K"}, {"id": "ct-214-b", "label": "L"}, {"id": "ct-214-c", "label": "V"}, {"id": "ct-214-d", "label": "M"}]'::jsonb, 'ct-214-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 10th from the right is letter 17 (Q).", "5 to the left: 17 − 5 = 12, which is L."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-215', 215, '8 October 2027 is a Friday. What day of the week is 23 October 2027?', '[{"id": "ct-215-a", "label": "Sunday"}, {"id": "ct-215-b", "label": "Friday"}, {"id": "ct-215-c", "label": "Monday"}, {"id": "ct-215-d", "label": "Saturday"}]'::jsonb, 'ct-215-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["23 − 8 = 15 days later; 15 = 2 weeks and 1 day.", "1 day after Friday is Saturday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-216', 216, 'Meera is 8 years older than Ravi. Their ages add up to 40. How old is Ravi?', '[{"id": "ct-216-a", "label": "15"}, {"id": "ct-216-b", "label": "16"}, {"id": "ct-216-c", "label": "24"}, {"id": "ct-216-d", "label": "17"}]'::jsonb, 'ct-216-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 8; so 2r + 8 = 40.", "r = (40 − 8) ÷ 2 = 16."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-217', 217, 'What is the smaller angle between the hour and minute hands of a clock at 3:20?', '[{"id": "ct-217-a", "label": "30°"}, {"id": "ct-217-b", "label": "340°"}, {"id": "ct-217-c", "label": "25°"}, {"id": "ct-217-d", "label": "20°"}]'::jsonb, 'ct-217-d', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 3 + 0.5 × 20 = 100°. Minute hand: 6 × 20 = 120°.", "Difference = 20°; the smaller angle is 20°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-218', 218, 'In a code, MEDAL is written as MBEFN. How is SQUAD written in that code?', '[{"id": "ct-218-a", "label": "FCWSU"}, {"id": "ct-218-b", "label": "EBVRT"}, {"id": "ct-218-c", "label": "TRVBE"}, {"id": "ct-218-d", "label": "CZTPR"}]'::jsonb, 'ct-218-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter moves 1 forward, then the word is written backwards.", "SQUAD → TRVBE → EBVRT."]}'::jsonb, 'hard', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-219', 219, 'Isha faces east. She turns left, turns right, turns right, then turns around. Which way is she facing now?', '[{"id": "ct-219-a", "label": "South"}, {"id": "ct-219-b", "label": "North"}, {"id": "ct-219-c", "label": "West"}, {"id": "ct-219-d", "label": "East"}]'::jsonb, 'ct-219-b', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting east, the net turn lands on north."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-220', 220, 'One number in this series is wrong. Which one? 7, 11, 16, 22, 28, 37', '[{"id": "ct-220-a", "label": "16"}, {"id": "ct-220-b", "label": "28"}, {"id": "ct-220-c", "label": "37"}, {"id": "ct-220-d", "label": "22"}]'::jsonb, 'ct-220-b', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps should grow by 1 each time: 4, 5, 6, 7, 8.", "The correct series is 7, 11, 16, 22, 29, 37, so 28 is wrong."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-221', 221, 'What comes next in the series? 3, 6, 9, 12, ?', '[{"id": "ct-221-a", "label": "15"}, {"id": "ct-221-b", "label": "16"}, {"id": "ct-221-c", "label": "18"}, {"id": "ct-221-d", "label": "14"}]'::jsonb, 'ct-221-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 3 more than the one before.", "12 + 3 = 15."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-222', 222, 'In a row of cadets, Arjun is 21st from the front and 12th from the back. How many cadets are in the row?', '[{"id": "ct-222-a", "label": "31"}, {"id": "ct-222-b", "label": "34"}, {"id": "ct-222-c", "label": "32"}, {"id": "ct-222-d", "label": "33"}]'::jsonb, 'ct-222-c', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 21 + 12 − 1.", "That is 32 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-223', 223, 'What comes next in the series? G, I, K, M, ?', '[{"id": "ct-223-a", "label": "N"}, {"id": "ct-223-b", "label": "P"}, {"id": "ct-223-c", "label": "Q"}, {"id": "ct-223-d", "label": "O"}]'::jsonb, 'ct-223-d', '{"assesses": "Letter series: use letter positions (A=1 … Z=26) to find the step", "tips": ["Each letter moves 2 places forward.", "M + 2 = O."]}'::jsonb, 'easy', array['letter-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-224', 224, 'How many letters are there between N and S in the English alphabet?', '[{"id": "ct-224-a", "label": "4"}, {"id": "ct-224-b", "label": "3"}, {"id": "ct-224-c", "label": "5"}, {"id": "ct-224-d", "label": "6"}]'::jsonb, 'ct-224-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["N is 14th and S is 19th.", "Letters strictly between: 19 − 14 − 1 = 4."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-225', 225, 'What comes next in the series? 10, 23, 36, 49, ?', '[{"id": "ct-225-a", "label": "62"}, {"id": "ct-225-b", "label": "61"}, {"id": "ct-225-c", "label": "63"}, {"id": "ct-225-d", "label": "75"}]'::jsonb, 'ct-225-a', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["Each term is 13 more than the one before.", "49 + 13 = 62."]}'::jsonb, 'easy', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-226', 226, 'In a row of cadets, Arjun is 8th from the front and 10th from the back. How many cadets are in the row?', '[{"id": "ct-226-a", "label": "18"}, {"id": "ct-226-b", "label": "19"}, {"id": "ct-226-c", "label": "16"}, {"id": "ct-226-d", "label": "17"}]'::jsonb, 'ct-226-d', '{"assesses": "Ranking: positions from both ends overlap by one person", "tips": ["Count Arjun once: 8 + 10 − 1.", "That is 17 cadets."]}'::jsonb, 'easy', array['ranking-order']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-227', 227, 'How many letters are there between F and J in the English alphabet?', '[{"id": "ct-227-a", "label": "3"}, {"id": "ct-227-b", "label": "2"}, {"id": "ct-227-c", "label": "5"}, {"id": "ct-227-d", "label": "4"}]'::jsonb, 'ct-227-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["F is 6th and J is 10th.", "Letters strictly between: 10 − 6 − 1 = 3."]}'::jsonb, 'easy', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-228', 228, 'Which letter is 5th to the left of the 7th letter from the right of the English alphabet?', '[{"id": "ct-228-a", "label": "O"}, {"id": "ct-228-b", "label": "P"}, {"id": "ct-228-c", "label": "Y"}, {"id": "ct-228-d", "label": "N"}]'::jsonb, 'ct-228-a', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 7th from the right is letter 20 (T).", "5 to the left: 20 − 5 = 15, which is O."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-229', 229, 'What comes next in the series? 8, 12, 19, 29, 42, ?', '[{"id": "ct-229-a", "label": "59"}, {"id": "ct-229-b", "label": "55"}, {"id": "ct-229-c", "label": "61"}, {"id": "ct-229-d", "label": "58"}]'::jsonb, 'ct-229-d', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The gaps are 4, 7, 10, 13: each grows by 3.", "Next gap is 16: 42 + 16 = 58."]}'::jsonb, 'medium', array['number-series']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-230', 230, 'What is the smaller angle between the hour and minute hands of a clock at 3:00?', '[{"id": "ct-230-a", "label": "90°"}, {"id": "ct-230-b", "label": "105°"}, {"id": "ct-230-c", "label": "270°"}, {"id": "ct-230-d", "label": "75°"}]'::jsonb, 'ct-230-a', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30° per hour plus 0.5° per minute. Minute hand: 6° per minute.", "|30 × 3 − 5.5 × 0| = 90°; the smaller angle is 90°."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-231', 231, '3 December 2027 is a Friday. What day of the week is 22 December 2027?', '[{"id": "ct-231-a", "label": "Friday"}, {"id": "ct-231-b", "label": "Wednesday"}, {"id": "ct-231-c", "label": "Tuesday"}, {"id": "ct-231-d", "label": "Thursday"}]'::jsonb, 'ct-231-b', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["22 − 3 = 19 days later; 19 = 2 weeks and 5 days.", "5 days after Friday is Wednesday."]}'::jsonb, 'medium', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-232', 232, 'In a code, SALUTE is written as RZKTSD. How is MARCH written in that code?', '[{"id": "ct-232-a", "label": "LZQBG"}, {"id": "ct-232-b", "label": "GBQZL"}, {"id": "ct-232-c", "label": "KYPAF"}, {"id": "ct-232-d", "label": "MARCH"}]'::jsonb, 'ct-232-a', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter of SALUTE moves 1 back in the alphabet.", "Moving each letter of MARCH the same way gives LZQBG."]}'::jsonb, 'medium', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-233', 233, 'Kabir walks 9 km north, then 4 km east, then 6 km south. How far is he from where he started, in a straight line?', '[{"id": "ct-233-a", "label": "6 km"}, {"id": "ct-233-b", "label": "7 km"}, {"id": "ct-233-c", "label": "5 km"}, {"id": "ct-233-d", "label": "19 km"}]'::jsonb, 'ct-233-c', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["North–south: 9 − 6 = 3 km north. East: 4 km.", "Distance = √(3² + 4²) = 5 km."]}'::jsonb, 'medium', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-234', 234, 'The average of five numbers is 19. If the number 35 is removed, what is the average of the other four?', '[{"id": "ct-234-a", "label": "19"}, {"id": "ct-234-b", "label": "14"}, {"id": "ct-234-c", "label": "15"}, {"id": "ct-234-d", "label": "16"}]'::jsonb, 'ct-234-c', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Sum of five = 5 × 19 = 95.", "Remove 35: 60; divide by 4 = 15."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-235', 235, 'Meera is 4 years older than Ravi. Their ages add up to 22. How old is Ravi?', '[{"id": "ct-235-a", "label": "10"}, {"id": "ct-235-b", "label": "9"}, {"id": "ct-235-c", "label": "13"}, {"id": "ct-235-d", "label": "8"}]'::jsonb, 'ct-235-b', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["Ravi = r, Meera = r + 4; so 2r + 4 = 22.", "r = (22 − 4) ÷ 2 = 9."]}'::jsonb, 'medium', array['arithmetic']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-236', 236, 'Which letter is 8th to the left of the 4th letter from the right of the English alphabet?', '[{"id": "ct-236-a", "label": "E"}, {"id": "ct-236-b", "label": "O"}, {"id": "ct-236-c", "label": "P"}, {"id": "ct-236-d", "label": "N"}]'::jsonb, 'ct-236-b', '{"assesses": "Alphabet test: count letter positions carefully", "tips": ["The 4th from the right is letter 23 (W).", "8 to the left: 23 − 8 = 15, which is O."]}'::jsonb, 'medium', array['alphabet-test']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-237', 237, 'What is the smaller angle between the hour and minute hands of a clock at 4:20?', '[{"id": "ct-237-a", "label": "15°"}, {"id": "ct-237-b", "label": "20°"}, {"id": "ct-237-c", "label": "10°"}, {"id": "ct-237-d", "label": "0°"}]'::jsonb, 'ct-237-c', '{"assesses": "Calendar and clock: count days and angles step by step", "tips": ["Hour hand: 30 × 4 + 0.5 × 20 = 130°. Minute hand: 6 × 20 = 120°.", "Difference = 10°; the smaller angle is 10°."]}'::jsonb, 'hard', array['calendar-clock']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-238', 238, 'In a code, SQUAD is written as EBVRT. How is MEDAL written in that code?', '[{"id": "ct-238-a", "label": "NCFGO"}, {"id": "ct-238-b", "label": "MBEFN"}, {"id": "ct-238-c", "label": "NFEBM"}, {"id": "ct-238-d", "label": "KZCDL"}]'::jsonb, 'ct-238-b', '{"assesses": "Coding-decoding: work out how each letter changes, then apply it", "tips": ["Each letter moves 1 forward, then the word is written backwards.", "MEDAL → NFEBM → MBEFN."]}'::jsonb, 'hard', array['coding-decoding']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-239', 239, 'Isha faces south. She turns left, turns left, turns left, then turns left. Which way is she facing now?', '[{"id": "ct-239-a", "label": "North"}, {"id": "ct-239-b", "label": "South"}, {"id": "ct-239-c", "label": "West"}, {"id": "ct-239-d", "label": "East"}]'::jsonb, 'ct-239-b', '{"assesses": "Direction sense: track the moves on a simple grid", "tips": ["Count right turns as +1, left as −1 and turning around as +2 (quarter turns).", "Starting south, the net turn lands on south."]}'::jsonb, 'hard', array['direction-sense']::text[], 'EliteCadet'),
  ('oir-contest', 'ct-240', 240, 'What comes next in the series? 3, 6, 12, 15, 30, 33, ?', '[{"id": "ct-240-a", "label": "69"}, {"id": "ct-240-b", "label": "36"}, {"id": "ct-240-c", "label": "63"}, {"id": "ct-240-d", "label": "66"}]'::jsonb, 'ct-240-d', '{"assesses": "Number series: find the rule that links each term to the next", "tips": ["The steps alternate: +3, then ×2.", "The last step was +3, so the next is ×2: 33 × 2 = 66."]}'::jsonb, 'hard', array['number-series']::text[], 'EliteCadet')
on conflict (bank_slug, key) do nothing;
