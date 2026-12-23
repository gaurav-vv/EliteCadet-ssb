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
-- 60 original contest questions (three weeks: 7 easy, 9 medium, 4 hard each)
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
  ('oir-contest', 'ct-060', 60, 'Aman can clean the barracks in 12 days and Dev in 24 days. Working together, how many days will they take?', '[{"id": "ct-060-a", "label": "8 days"}, {"id": "ct-060-b", "label": "12 days"}, {"id": "ct-060-c", "label": "10 days"}, {"id": "ct-060-d", "label": "18 days"}]'::jsonb, 'ct-060-a', '{"assesses": "Arithmetic reasoning: write the relation, then solve", "tips": ["In one day they do 1/12 + 1/24 = 36/288 of the job.", "Together: 288 ÷ 36 = 8 days."]}'::jsonb, 'hard', array['arithmetic']::text[], 'EliteCadet')
on conflict (bank_slug, key) do nothing;
