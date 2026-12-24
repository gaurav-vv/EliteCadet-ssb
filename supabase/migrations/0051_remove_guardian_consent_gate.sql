-- 0051: Guardian consent is no longer required (owner decision, 2026-12-24).
--
-- Nothing is dropped: the student_consents table, its columns and the record/correct functions stay,
-- so no data is lost and the gate can be brought back by restoring the bodies from 0037/0048/0049.
-- The four functions that made consent a gate are replaced so they never refuse anything:
--  * consent_status_of() answers 'ok' for everyone, so every caller (consent_status(), the live-meeting
--    and turn checks from 0049, the retry check in 0050) lets students through;
--  * require_student_consent() (the `consent_gate` triggers from 0037, 0044, 0046, 0047) does nothing;
--  * require_my_consent() (0049) does nothing;
--  * consent_notify_new_academy() (0048) no longer sends "consent needed" notifications.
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
