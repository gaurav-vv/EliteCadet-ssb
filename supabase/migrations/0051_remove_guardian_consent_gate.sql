-- 0051: Guardian consent is no longer required (owner decision, 2026-12-24).
--
-- Nothing is dropped: the student_consents table, its columns and the record/correct functions stay,
-- so no data is lost and the gate can be brought back by restoring the bodies from 0037/0048/0049.
-- The four functions that made consent a gate are replaced so they never refuse anything:
--  * consent_status_of() answers 'ok' for everyone, so every caller (consent_status(), the live-meeting
--    and turn checks from 0049, the retry check in 0050) lets students through;
--  * require_student_consent() (the `consent_gate` triggers from 0037, 0044, 0046, 0047) does nothing;
--  * require_my_consent() (0049) does nothing;
--  * consent_notify_new_academy() (0048) no longer sends "consent needed" notifications;
--  * set_my_date_of_birth() (0048) still records a date of birth (the app no longer asks for one) but
--    sends no notification and answers 'ok'.
-- Safe to run again: every function is created or replaced.

create or replace function public.consent_status_of(p_student uuid)
returns text
language sql stable security definer set search_path = public
as $$ select 'ok'::text $$;

create or replace function public.require_student_consent()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  return new;
end;
$$;

create or replace function public.require_my_consent()
returns void
language plpgsql
stable
security definer set search_path = public
as $$
begin
  return;
end;
$$;

create or replace function public.consent_notify_new_academy()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  return new;
end;
$$;

create or replace function public.set_my_date_of_birth(p_dob date)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or public.current_user_role() <> 'student' then
    raise exception 'only a student gives a date of birth' using errcode = '42501';
  end if;
  if p_dob is null or p_dob > ((now() at time zone 'Asia/Kolkata')::date - interval '13 years')::date or p_dob < ((now() at time zone 'Asia/Kolkata')::date - interval '40 years')::date then
    raise exception 'enter your real date of birth (age 13 to 40)' using errcode = '23514';
  end if;
  if exists (select 1 from public.student_consents where student_id = me) then
    raise exception 'your date of birth is already recorded; your academy or a super admin can correct it' using errcode = '23514';
  end if;
  insert into public.student_consents (student_id, date_of_birth) values (me, p_dob);
  return 'ok';
end;
$$;
