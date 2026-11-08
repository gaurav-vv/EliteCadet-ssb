-- SSB Academy — T106: courses, versioned lessons and the review workflow
-- (PRD §14, FR-CONT-01). Run once in the Supabase SQL Editor, AFTER 0021.
--
--  * Curriculum: course → module → lesson. A course names the competency it
--    builds (a readiness dimension), so the roadmap can say why it's suggested.
--  * Every lesson is versioned. A version moves draft → review → approved →
--    published; publishing a new version deprecates the old one; anything can
--    be archived. Content can only change while a version is a draft —
--    after that it is frozen, so "changes create a new version" (PRD §14.4).
--  * Human review is a hard rule: the person who approves a version must not
--    be the person who wrote it, AI-drafted or not (PRD §14.4).
--  * Every transition is written to audit_log with actor, time and reason
--    (PRD §20.5).
--  * A student's completion records the exact version they completed, so it
--    stays valid and traceable after the lesson is updated (FR-CONT-01).
--  * Authoring and review are super-admin work for now; all writes go through
--    the functions below.

create type public.lesson_state as enum ('draft', 'review', 'approved', 'published', 'deprecated', 'archived');
create type public.lesson_format as enum ('text', 'video');
create type public.course_status as enum ('draft', 'published', 'archived');

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null default '',
  -- The readiness dimension this course builds.
  competency text not null,
  position integer not null default 0,
  status public.course_status not null default 'draft',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint courses_slug check (slug ~ '^[a-z0-9-]{2,60}$'),
  constraint courses_title check (char_length(btrim(title)) between 3 and 120),
  constraint courses_summary check (char_length(summary) <= 500),
  constraint courses_competency check (competency in ('communication', 'self_awareness', 'interview', 'psychology', 'gto', 'revision', 'consistency', 'general'))
);

create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses(id) on delete cascade,
  title text not null,
  position integer not null,
  constraint course_modules_title check (char_length(btrim(title)) between 2 and 120),
  constraint course_modules_position unique (course_id, position) deferrable initially deferred
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules(id) on delete cascade,
  position integer not null,
  -- The version students see; null until the first publish.
  published_version_id uuid,
  created_at timestamptz not null default now(),
  constraint lessons_position unique (module_id, position) deferrable initially deferred
);

create table public.lesson_versions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  version integer not null,
  state public.lesson_state not null default 'draft',
  title text not null,
  format public.lesson_format not null default 'text',
  body text not null default '',
  video_url text,
  duration_minutes integer,
  ai_drafted boolean not null default false,
  author_id uuid references public.profiles(id) on delete set null,
  approved_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  approved_at timestamptz,
  published_at timestamptz,
  constraint lesson_versions_number unique (lesson_id, version),
  constraint lesson_versions_title check (char_length(btrim(title)) between 3 and 140),
  constraint lesson_versions_body check (char_length(body) <= 20000),
  constraint lesson_versions_video check (video_url is null or video_url ~ '^https://(www\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com|player\.vimeo\.com|vimeo\.com)/'),
  constraint lesson_versions_format check ((format = 'video') = (video_url is not null)),
  constraint lesson_versions_duration check (duration_minutes is null or duration_minutes between 1 and 240)
);

alter table public.lessons add constraint lessons_published_version foreign key (published_version_id) references public.lesson_versions(id) on delete set null;
create index lesson_versions_lesson_idx on public.lesson_versions (lesson_id, version desc);

-- Content is frozen once a version leaves draft (and for review, until it is
-- sent back): only the state machine's own columns may change after that.
create function public.guard_lesson_version()
returns trigger
language plpgsql
as $$
begin
  if old.state <> 'draft' and (new.title, new.format, new.body, new.video_url, new.duration_minutes, new.ai_drafted, new.lesson_id, new.version, new.author_id)
     is distinct from (old.title, old.format, old.body, old.video_url, old.duration_minutes, old.ai_drafted, old.lesson_id, old.version, old.author_id) then
    raise exception 'only a draft can be edited; create a new version instead' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger lesson_versions_guard before update on public.lesson_versions
  for each row execute function public.guard_lesson_version();

-- Completions record the version the student actually completed.
create table public.lesson_progress (
  student_id uuid not null references public.profiles(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  version_id uuid not null references public.lesson_versions(id) on delete restrict,
  completed_at timestamptz not null default now(),
  primary key (student_id, lesson_id)
);

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------

alter table public.courses enable row level security;
alter table public.course_modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_versions enable row level security;
alter table public.lesson_progress enable row level security;

create policy "courses_read_published" on public.courses for select using (auth.uid() is not null and status = 'published');
create policy "courses_super" on public.courses for select using (public.is_super_admin());
create policy "course_modules_read" on public.course_modules for select using (
  public.is_super_admin() or exists (select 1 from public.courses c where c.id = course_id and c.status = 'published')
);
create policy "lessons_read" on public.lessons for select using (
  public.is_super_admin() or exists (select 1 from public.course_modules m join public.courses c on c.id = m.course_id where m.id = module_id and c.status = 'published')
);
-- Learners see published versions, and any version they themselves completed.
create policy "lesson_versions_read_published" on public.lesson_versions for select using (
  auth.uid() is not null and state in ('published', 'deprecated')
  and exists (select 1 from public.lessons l join public.course_modules m on m.id = l.module_id join public.courses c on c.id = m.course_id where l.id = lesson_id and c.status = 'published')
);
create policy "lesson_versions_super" on public.lesson_versions for select using (public.is_super_admin());

create policy "lesson_progress_own" on public.lesson_progress for select using (student_id = auth.uid());
create policy "lesson_progress_mentor" on public.lesson_progress for select using (public.is_my_mentee(student_id));

revoke insert, update, delete on public.courses, public.course_modules, public.lessons, public.lesson_versions, public.lesson_progress from authenticated, anon;
grant select on public.courses, public.course_modules, public.lessons, public.lesson_versions, public.lesson_progress to authenticated;

-- ---------------------------------------------------------------------------
-- Authoring (super admin)
-- ---------------------------------------------------------------------------

create function public.require_super_admin()
returns void
language plpgsql
stable
security definer set search_path = public
as $$
begin
  if not public.is_super_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

create function public.course_audit(p_action text, p_target_type text, p_target uuid, p_details jsonb)
returns void
language sql
security definer set search_path = public
as $$
  insert into public.audit_log (actor_id, action, target_type, target_id, details) values (auth.uid(), p_action, p_target_type, p_target, p_details);
$$;

create function public.save_course(p_id uuid, p_slug text, p_title text, p_summary text, p_competency text, p_status public.course_status)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  cid uuid;
begin
  perform public.require_super_admin();
  if p_id is null then
    insert into public.courses (slug, title, summary, competency, status, position, created_by)
    values (p_slug, btrim(p_title), coalesce(btrim(p_summary), ''), p_competency, coalesce(p_status, 'draft'), (select coalesce(max(position), 0) + 1 from public.courses), auth.uid())
    returning id into cid;
    perform public.course_audit('course.created', 'course', cid, jsonb_build_object('title', p_title));
  else
    -- A course can only be published once it has a published lesson.
    if p_status = 'published' and not exists (
      select 1 from public.lessons l join public.course_modules m on m.id = l.module_id where m.course_id = p_id and l.published_version_id is not null
    ) then
      raise exception 'publish at least one lesson first' using errcode = '23514';
    end if;
    update public.courses set slug = p_slug, title = btrim(p_title), summary = coalesce(btrim(p_summary), ''), competency = p_competency, status = p_status, updated_at = now()
    where id = p_id returning id into cid;
    if cid is null then
      raise exception 'no such course' using errcode = 'P0002';
    end if;
    perform public.course_audit('course.updated', 'course', cid, jsonb_build_object('status', p_status));
  end if;
  return cid;
end;
$$;

create function public.add_course_module(p_course uuid, p_title text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  mid uuid;
begin
  perform public.require_super_admin();
  insert into public.course_modules (course_id, title, position)
  values (p_course, btrim(p_title), (select coalesce(max(position), 0) + 1 from public.course_modules where course_id = p_course))
  returning id into mid;
  return mid;
end;
$$;

-- A new lesson starts with a draft version 1.
create function public.add_lesson(p_module uuid, p_title text)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  lid uuid;
begin
  perform public.require_super_admin();
  insert into public.lessons (module_id, position)
  values (p_module, (select coalesce(max(position), 0) + 1 from public.lessons where module_id = p_module))
  returning id into lid;
  insert into public.lesson_versions (lesson_id, version, title, author_id) values (lid, 1, btrim(p_title), auth.uid());
  perform public.course_audit('lesson.created', 'lesson', lid, jsonb_build_object('title', p_title));
  return lid;
end;
$$;

create function public.save_lesson_draft(p_version uuid, p_title text, p_format public.lesson_format, p_body text, p_video_url text, p_duration integer, p_ai_drafted boolean)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  perform public.require_super_admin();
  update public.lesson_versions
  set title = btrim(p_title), format = p_format, body = coalesce(p_body, ''),
      video_url = case when p_format = 'video' then nullif(btrim(p_video_url), '') end,
      duration_minutes = p_duration, ai_drafted = coalesce(p_ai_drafted, false)
  where id = p_version and state = 'draft';
  if not found then
    raise exception 'only a draft can be edited; create a new version instead' using errcode = '23514';
  end if;
end;
$$;

-- Start a new draft from the latest version (to change published content).
create function public.new_lesson_version(p_lesson uuid)
returns uuid
language plpgsql
security definer set search_path = public
as $$
declare
  src public.lesson_versions%rowtype;
  vid uuid;
begin
  perform public.require_super_admin();
  if exists (select 1 from public.lesson_versions where lesson_id = p_lesson and state in ('draft', 'review', 'approved')) then
    raise exception 'finish the version already in progress first' using errcode = '23514';
  end if;
  select * into src from public.lesson_versions where lesson_id = p_lesson order by version desc limit 1;
  insert into public.lesson_versions (lesson_id, version, title, format, body, video_url, duration_minutes, author_id)
  values (p_lesson, src.version + 1, src.title, src.format, src.body, src.video_url, src.duration_minutes, auth.uid())
  returning id into vid;
  perform public.course_audit('lesson.version_created', 'lesson', p_lesson, jsonb_build_object('version', src.version + 1));
  return vid;
end;
$$;

-- The state machine. Every move is audited with its reason.
create function public.transition_lesson_version(p_version uuid, p_to public.lesson_state, p_note text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  v public.lesson_versions%rowtype;
  me uuid := auth.uid();
begin
  perform public.require_super_admin();
  select * into v from public.lesson_versions where id = p_version for update;
  if not found then
    raise exception 'no such version' using errcode = 'P0002';
  end if;

  if p_to = 'review' and v.state = 'draft' then
    if char_length(btrim(v.body)) < 20 and v.video_url is null then
      raise exception 'add the lesson content before sending it for review' using errcode = '23514';
    end if;
    update public.lesson_versions set state = 'review', submitted_at = now() where id = p_version;
  elsif p_to = 'draft' and v.state = 'review' then
    if coalesce(btrim(p_note), '') = '' then
      raise exception 'say what needs to change' using errcode = '23514';
    end if;
    update public.lesson_versions set state = 'draft' where id = p_version;
  elsif p_to = 'approved' and v.state = 'review' then
    -- Human review: someone other than the author approves (PRD §14.4).
    if v.author_id = me then
      raise exception 'another reviewer must approve your own lesson' using errcode = '42501';
    end if;
    update public.lesson_versions set state = 'approved', approved_by = me, approved_at = now() where id = p_version;
  elsif p_to = 'published' and v.state = 'approved' then
    update public.lesson_versions set state = 'deprecated' where lesson_id = v.lesson_id and state = 'published';
    update public.lesson_versions set state = 'published', published_at = now() where id = p_version;
    update public.lessons set published_version_id = p_version where id = v.lesson_id;
  elsif p_to = 'archived' and v.state <> 'archived' then
    update public.lesson_versions set state = 'archived' where id = p_version;
    update public.lessons set published_version_id = null where id = v.lesson_id and published_version_id = p_version;
  else
    raise exception 'a % version cannot become %', v.state, p_to using errcode = '23514';
  end if;

  perform public.course_audit('lesson.' || p_to::text, 'lesson_version', p_version,
    jsonb_build_object('lesson_id', v.lesson_id, 'version', v.version, 'from', v.state, 'to', p_to, 'note', nullif(btrim(coalesce(p_note, '')), '')));
end;
$$;

-- ---------------------------------------------------------------------------
-- Learning
-- ---------------------------------------------------------------------------

-- Complete the lesson's current published version (idempotent; a later
-- version can be completed again and replaces the record).
create function public.complete_lesson(p_lesson uuid)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  vid uuid;
begin
  if auth.uid() is null or public.current_user_role() <> 'student' then
    raise exception 'only a student completes lessons' using errcode = '42501';
  end if;
  select l.published_version_id into vid
  from public.lessons l join public.course_modules m on m.id = l.module_id join public.courses c on c.id = m.course_id
  where l.id = p_lesson and c.status = 'published';
  if vid is null then
    raise exception 'that lesson is not available' using errcode = 'P0002';
  end if;
  insert into public.lesson_progress (student_id, lesson_id, version_id) values (auth.uid(), p_lesson, vid)
  on conflict (student_id, lesson_id) do update set version_id = excluded.version_id, completed_at = now()
  where public.lesson_progress.version_id <> excluded.version_id;
end;
$$;

revoke execute on function public.require_super_admin() from public, anon;
revoke execute on function public.course_audit(text, text, uuid, jsonb) from public, anon, authenticated;
do $$
declare
  f text;
begin
  foreach f in array array[
    'public.save_course(uuid, text, text, text, text, public.course_status)',
    'public.add_course_module(uuid, text)',
    'public.add_lesson(uuid, text)',
    'public.save_lesson_draft(uuid, text, public.lesson_format, text, text, integer, boolean)',
    'public.new_lesson_version(uuid)',
    'public.transition_lesson_version(uuid, public.lesson_state, text)',
    'public.complete_lesson(uuid)'
  ] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end;
$$;

-- Lesson completions count as reading and as active days in the readiness
-- profile (0020, one line changed in each).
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
-- The PRD's core course outline (§14.2), as drafts: structure only. Lessons
-- are written and SME-reviewed by the content team before anything publishes.
-- ---------------------------------------------------------------------------

insert into public.courses (slug, title, summary, competency, position) values
  ('ssb-fundamentals', 'SSB Fundamentals', 'How the five days work, what is assessed and how to prepare.', 'general', 1),
  ('olqs', 'Officer Like Qualities', 'The qualities the board looks for, and how they show up in everyday behaviour.', 'self_awareness', 2),
  ('personal-interview', 'Personal Interview', 'Preparing honest, specific answers that match your PIQ.', 'interview', 3),
  ('psychology-tests', 'Psychology Tests', 'TAT, WAT, SRT and SD: formats, timing and practice habits.', 'psychology', 4);

insert into public.course_modules (course_id, title, position)
select c.id, m.title, m.position
from public.courses c
join (values
  ('ssb-fundamentals', 'The SSB process', 1), ('ssb-fundamentals', 'Reporting and screening', 2), ('ssb-fundamentals', 'Preparing week by week', 3),
  ('olqs', 'What OLQs are', 1), ('olqs', 'Building them day to day', 2),
  ('personal-interview', 'Your PIQ and your story', 1), ('personal-interview', 'Answering follow-up questions', 2),
  ('psychology-tests', 'TAT', 1), ('psychology-tests', 'WAT', 2), ('psychology-tests', 'SRT', 3), ('psychology-tests', 'Self Description', 4)
) as m(slug, title, position) on m.slug = c.slug;
