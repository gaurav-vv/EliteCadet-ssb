-- SSB Academy — T109: guardian consent for students under 18, and scheduled retention.
-- Run once in the Supabase SQL Editor, AFTER 0024.
--
-- Decision 2026-10-19 (owner): the academy collects verifiable parental
-- consent (India DPDP Act 2023, s.9) the way it already enrols students — a
-- signed form — and its Academy Admin records it here (who, how, when). Until
-- then an under-18 account can sign in but cannot record any preparation data
-- or reach AI processing:
--  * every student's date of birth is asked once, first;
--  * consent_status() says 'needs_dob' | 'needs_consent' | 'ok';
--  * a trigger on every table a student writes refuses the write while the
--    status isn't 'ok' (so the rule holds however the write is made);
--  * recording, withdrawing and date-of-birth corrections are audited.

alter type public.notification_kind add value if not exists 'consent_needed';
alter type public.notification_kind add value if not exists 'consent_recorded';

create table public.student_consents (
  student_id uuid primary key references public.profiles(id) on delete cascade,
  date_of_birth date not null,
  guardian_name text,
  guardian_relationship text,
  consent_method text,
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at timestamptz,
  withdrawn_at timestamptz,
  withdrawn_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint student_consents_relationship check (guardian_relationship is null or guardian_relationship in ('mother', 'father', 'legal_guardian')),
  constraint student_consents_method check (consent_method is null or consent_method in ('signed_paper_form', 'signed_digital_form')),
  constraint student_consents_recorded check ((recorded_at is null) = (guardian_name is null) and (recorded_at is null) = (consent_method is null))
);

alter table public.student_consents enable row level security;
create policy "consents_own" on public.student_consents for select using (student_id = auth.uid());
create policy "consents_admin" on public.student_consents for select using (
  exists (select 1 from public.profiles p where p.id = student_id and p.academy_id is not null and p.academy_id = public.current_admin_academy_id())
  or public.is_super_admin()
);
revoke insert, update, delete on public.student_consents from authenticated, anon;
grant select on public.student_consents to authenticated;

create function public.is_minor(p_dob date)
returns boolean
language sql stable
as $$ select p_dob > ((now() at time zone 'Asia/Kolkata')::date - interval '18 years')::date $$;

-- Internal: no access check (used by the trigger and the functions below).
create function public.consent_status_of(p_student uuid)
returns text
language sql stable security definer set search_path = public
as $$
  select case
    when (select role from public.profiles where id = p_student) is distinct from 'student' then 'ok'
    when c.student_id is null then 'needs_dob'
    when public.is_minor(c.date_of_birth) and (c.recorded_at is null or c.withdrawn_at is not null) then 'needs_consent'
    else 'ok'
  end
  from (select 1) one left join public.student_consents c on c.student_id = p_student
$$;

-- The student, their academy's admins, their mentors and super admins.
create function public.consent_status(p_student uuid)
returns text
language plpgsql stable security definer set search_path = public
as $$
begin
  if not (
    p_student = auth.uid() or public.is_my_mentee(p_student) or public.is_super_admin()
    or exists (select 1 from public.profiles p where p.id = p_student and p.academy_id is not null and p.academy_id = public.current_admin_academy_id())
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return public.consent_status_of(p_student);
end;
$$;

-- Refuse a student's own writes until consent is in place. The student column
-- is passed as the trigger argument. Writes by staff or the worker are unaffected.
create function public.require_student_consent()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  sid uuid := (to_jsonb(new) ->> tg_argv[0])::uuid;
begin
  if sid is not null and sid = auth.uid() and public.consent_status_of(sid) <> 'ok' then
    raise exception 'guardian consent is needed before you can continue' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger consent_gate before insert or update on public.student_profiles for each row execute function public.require_student_consent('user_id');
create trigger consent_gate before insert or update on public.practice_answers for each row execute function public.require_student_consent('student_id');
create trigger consent_gate before insert or update on public.practice_attempts for each row execute function public.require_student_consent('student_id');
create trigger consent_gate before insert or update on public.assessment_attempts for each row execute function public.require_student_consent('student_id');
create trigger consent_gate before insert or update on public.interview_sessions for each row execute function public.require_student_consent('student_id');
create trigger consent_gate before insert or update on public.diagnostic_attempts for each row execute function public.require_student_consent('student_id');
create trigger consent_gate before insert or update on public.lesson_progress for each row execute function public.require_student_consent('student_id');
create trigger consent_gate before insert or update on public.content_progress for each row execute function public.require_student_consent('student_id');
create trigger consent_gate before insert or update on public.ai_mentor_messages for each row execute function public.require_student_consent('student_id');

-- The student gives their date of birth once; corrections go through their academy.
create function public.set_my_date_of_birth(p_dob date)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  academy uuid;
  admin uuid;
begin
  if me is null or public.current_user_role() <> 'student' then
    raise exception 'only a student gives a date of birth' using errcode = '42501';
  end if;
  if p_dob is null or p_dob > ((now() at time zone 'Asia/Kolkata')::date - interval '13 years')::date or p_dob < ((now() at time zone 'Asia/Kolkata')::date - interval '40 years')::date then
    raise exception 'enter your real date of birth (age 13 to 40)' using errcode = '23514';
  end if;
  if exists (select 1 from public.student_consents where student_id = me) then
    raise exception 'your date of birth is already recorded; ask your academy to correct it' using errcode = '23514';
  end if;
  insert into public.student_consents (student_id, date_of_birth) values (me, p_dob);
  if public.is_minor(p_dob) then
    select academy_id into academy from public.profiles where id = me;
    for admin in select id from public.profiles where role = 'academy_admin' and academy_id = academy and academy is not null loop
      perform public.notify(admin, 'consent_needed', 'Guardian consent needed',
        coalesce((select full_name from public.profiles where id = me), 'A student') || ' is under 18. Record their guardian''s consent to let them start.',
        '/academy/students/' || me, me);
    end loop;
  end if;
  return public.consent_status_of(me);
end;
$$;

create function public.require_student_admin(p_student uuid)
returns void
language plpgsql stable security definer set search_path = public
as $$
begin
  if not (
    public.is_super_admin()
    or exists (select 1 from public.profiles p where p.id = p_student and p.role = 'student' and p.academy_id is not null and p.academy_id = public.current_admin_academy_id())
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
end;
$$;

create function public.record_guardian_consent(p_student uuid, p_guardian_name text, p_relationship text, p_method text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  name text := btrim(coalesce(p_guardian_name, ''));
begin
  perform public.require_student_admin(p_student);
  if char_length(name) not between 2 and 120 then
    raise exception 'enter the guardian''s full name' using errcode = '23514';
  end if;
  if not exists (select 1 from public.student_consents where student_id = p_student) then
    raise exception 'the student has not given their date of birth yet' using errcode = '23514';
  end if;
  update public.student_consents
  set guardian_name = name, guardian_relationship = p_relationship, consent_method = p_method,
      recorded_by = auth.uid(), recorded_at = now(), withdrawn_at = null, withdrawn_reason = null, updated_at = now()
  where student_id = p_student;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'consent.recorded', 'student', p_student, jsonb_build_object('relationship', p_relationship, 'method', p_method));
  perform public.notify(p_student, 'consent_recorded', 'You''re all set', 'Your academy recorded your guardian''s consent. You can start preparing.', '/onboarding', null, false);
end;
$$;

create function public.withdraw_guardian_consent(p_student uuid, p_reason text)
returns void
language plpgsql
security definer set search_path = public
as $$
begin
  perform public.require_student_admin(p_student);
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'give a reason for withdrawing consent' using errcode = '23514';
  end if;
  update public.student_consents set withdrawn_at = now(), withdrawn_reason = left(btrim(p_reason), 500), updated_at = now()
  where student_id = p_student and recorded_at is not null and withdrawn_at is null;
  if not found then
    raise exception 'there is no active consent to withdraw' using errcode = '23514';
  end if;
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'consent.withdrawn', 'student', p_student, jsonb_build_object('reason', left(btrim(p_reason), 500)));
end;
$$;

create function public.correct_date_of_birth(p_student uuid, p_dob date, p_reason text)
returns void
language plpgsql
security definer set search_path = public
as $$
declare
  old_dob date;
begin
  perform public.require_student_admin(p_student);
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'give a reason for the correction' using errcode = '23514';
  end if;
  if p_dob is null or p_dob > ((now() at time zone 'Asia/Kolkata')::date - interval '13 years')::date or p_dob < ((now() at time zone 'Asia/Kolkata')::date - interval '40 years')::date then
    raise exception 'enter a date of birth for an age of 13 to 40' using errcode = '23514';
  end if;
  select date_of_birth into old_dob from public.student_consents where student_id = p_student;
  insert into public.student_consents (student_id, date_of_birth) values (p_student, p_dob)
  on conflict (student_id) do update set date_of_birth = excluded.date_of_birth, updated_at = now();
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), 'consent.dob_corrected', 'student', p_student, jsonb_build_object('from', old_dob, 'to', p_dob, 'reason', left(btrim(p_reason), 500)));
end;
$$;

revoke execute on function public.consent_status_of(uuid) from public, anon, authenticated;
revoke execute on function public.require_student_admin(uuid) from public, anon, authenticated;
revoke execute on function public.consent_status(uuid) from public, anon;
revoke execute on function public.set_my_date_of_birth(date) from public, anon;
revoke execute on function public.record_guardian_consent(uuid, text, text, text) from public, anon;
revoke execute on function public.withdraw_guardian_consent(uuid, text) from public, anon;
revoke execute on function public.correct_date_of_birth(uuid, date, text) from public, anon;
grant execute on function public.consent_status(uuid) to authenticated;
grant execute on function public.set_my_date_of_birth(date) to authenticated;
grant execute on function public.record_guardian_consent(uuid, text, text, text) to authenticated;
grant execute on function public.withdraw_guardian_consent(uuid, text) to authenticated;
grant execute on function public.correct_date_of_birth(uuid, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Retention: run the AI Mentor purge (0024) daily where pg_cron is available
-- (Supabase: enable "pg_cron" under Database → Extensions first). Elsewhere,
-- schedule `select public.purge_ai_mentor_memory();` with any daily job.
-- ---------------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('purge-ai-mentor-memory', '30 20 * * *', 'select public.purge_ai_mentor_memory()');
  end if;
end;
$$;
