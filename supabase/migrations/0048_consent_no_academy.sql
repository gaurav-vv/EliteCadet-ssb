-- 0048: Guardian consent for students who signed up on their own (no academy).
-- Audit 2026-12-24 item 1; owner decision 2026-12-24 (specs.md §8a.3d).
--
-- EliteCadet is for every aspirant, so a student who signs up without an academy stays in the
-- product. Before this, an under-18 student with no academy was paused for good: 0037 told only
-- the academy's admins, and there was no academy. Now:
--  * When such a student gives an under-18 date of birth, every active super admin is told, and a
--    super admin records the guardian's consent (or corrects the date of birth) from the user's
--    page. record_guardian_consent / correct_date_of_birth already allow a super admin (0037).
--  * When a student who is still waiting for consent later joins an academy, that academy's admins
--    are told too, so either side can record it.
--  * The student's "consent recorded" notification says who recorded it.
--  * The consent gate itself (0037) is unchanged.
--  * Safe to run again: functions are replaced and the trigger is dropped and recreated.

-- The student gives their date of birth once; corrections go through their academy or a super admin.
create or replace function public.set_my_date_of_birth(p_dob date)
returns text
language plpgsql
security definer set search_path = public
as $$
declare
  me uuid := auth.uid();
  academy uuid;
  admin uuid;
  who text;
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
  if public.is_minor(p_dob) then
    select academy_id, coalesce(nullif(btrim(full_name), ''), 'A student') into academy, who from public.profiles where id = me;
    if academy is not null then
      for admin in select id from public.profiles where role = 'academy_admin' and academy_id = academy loop
        perform public.notify(admin, 'consent_needed', 'Guardian consent needed',
          who || ' is under 18. Record their guardian''s consent to let them start.',
          '/academy/students/' || me, me);
      end loop;
    else
      for admin in select id from public.profiles where role = 'super_admin' and status = 'active' loop
        perform public.notify(admin, 'consent_needed', 'Guardian consent needed',
          who || ' signed up without an academy and is under 18. Record their guardian''s consent to let them start.',
          '/admin/users/' || me, me);
      end loop;
    end if;
  end if;
  return public.consent_status_of(me);
end;
$$;

-- Same as 0037, except the student is told who recorded the consent.
create or replace function public.record_guardian_consent(p_student uuid, p_guardian_name text, p_relationship text, p_method text)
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
  perform public.notify(p_student, 'consent_recorded', 'You''re all set',
    case when public.is_super_admin() then 'The EliteCadet team recorded your guardian''s consent. You can start preparing.'
         else 'Your academy recorded your guardian''s consent. You can start preparing.' end,
    '/onboarding', null, false);
end;
$$;

-- A student still waiting for consent joins an academy: tell that academy's admins as well.
create or replace function public.consent_notify_new_academy()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  admin uuid;
begin
  if new.role = 'student' and new.academy_id is not null and new.academy_id is distinct from old.academy_id
     and public.consent_status_of(new.id) = 'needs_consent' then
    for admin in select id from public.profiles where role = 'academy_admin' and academy_id = new.academy_id loop
      perform public.notify(admin, 'consent_needed', 'Guardian consent needed',
        coalesce(nullif(btrim(new.full_name), ''), 'A student') || ' joined your academy and is under 18. Record their guardian''s consent to let them start.',
        '/academy/students/' || new.id, new.id);
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_consent_new_academy on public.profiles;
create trigger profiles_consent_new_academy after update of academy_id on public.profiles
  for each row execute function public.consent_notify_new_academy();

revoke execute on function public.consent_notify_new_academy() from public, anon, authenticated;
revoke execute on function public.set_my_date_of_birth(date) from public, anon;
revoke execute on function public.record_guardian_consent(uuid, text, text, text) from public, anon;
grant execute on function public.set_my_date_of_birth(date) to authenticated;
grant execute on function public.record_guardian_consent(uuid, text, text, text) to authenticated;
