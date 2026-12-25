# Migration checklist: bringing the hosted database up to 0056

Written 25 Dec 2026 from the headers of `supabase/migrations/0001…0056` (updated after merging `gaurav-vv/main`, whose five migrations are now 0052–0056). The migration files are the source of truth; this is a checklist for applying them. Nothing here has been run against a hosted database.

## Before you start
1. **Use a test project first** (a new Supabase project), not the live one. Apply everything there, click through the app, then repeat on production.
2. **Back up production** (Supabase dashboard → Database → Backups; take a manual backup or download one).
3. **Resume the project** if it is paused (the hosted project was paused as of 24 Dec).
4. **Never edit `supabase_migrations.schema_migrations` with SQL.** If history is wrong, use `supabase migration repair` (see `docs/database-migrations.md`).
5. Type passwords and keys yourself; do not paste them in chat or into files.

## Step 1: Find out what the database already has (read-only)
Open Supabase → SQL Editor. Run the "Hosted project: read-only audit" queries in `docs/database-migrations.md` (section "Hosted project: read-only audit"):
- the history table query (`select version, name from supabase_migrations.schema_migrations order by version`) — it may not exist if migrations were pasted by hand;
- the per-migration feature checks (they report which tables and columns exist, per migration number).

Write down the highest migration that is **fully** present. The last recorded evidence (30 Oct 2026) was: 0005–0027 applied, 0028 applied or moot, 0029–0033 unknown. `status.md` (Dec 2026) says 0045–0050 are not applied.

## Step 2: Choose the route
| Situation | Route |
|---|---|
| Database has only 0001–0004 | Paste `supabase/catchup/production_catchup_0005_0056.sql` once in the SQL Editor. It is one all-or-nothing transaction with pre-checks (any error rolls everything back) |
| Database is at some number N between 0005 and 0055 | Apply the individual files `N+1` … `0056` in order (table below), one at a time, in the SQL Editor or with `supabase db push` |
| New empty project | Apply `0001` … `0056` in order |

Rules: apply **in numeric order**; **0004 must run on its own** (a new enum value cannot be used in the same transaction); run each file once; after each, check for errors before the next.

## Step 3: The migrations in order

| # | Migration | What it adds | Notes |
|---|---|---|---|
| 0001 | init_auth | Profiles, roles, academies, sign-up trigger | |
| 0002 | academies_update_policy | Academy admin can edit own academy name | |
| 0003 | batches | Batches | |
| 0004 | super_admin_role | `super_admin` role | **Run alone** |
| 0005 | users_rbac | Central users, role profile tables, audit log | |
| 0006 | academies | Academy management | |
| 0007 | batch_membership | Students and mentors in batches | |
| 0008 | contents | Platform learning content, read rules | |
| 0009 | mentor_content | Mentor content, templates, content requests | |
| 0010 | sessions | Mentor availability and sessions | |
| 0011 | assessments | Assessments, attempts, feedback | |
| 0012 | progress | Progress sources and views | |
| 0013 | notifications_analytics | Notifications and platform analytics | |
| 0014 | practice | Practice banks and items, saved attempts | Seeds the original banks |
| 0015 | auth_trusted_role_sync | Applies server-granted roles from Auth | Needed for super-admin grant |
| 0016 | demo_requests | Landing-page demo requests | |
| 0017 | ai_jobs | AI job queue, evaluations, usage | Needed by the worker |
| 0018 | psychology_feedback | AI feedback on TAT/WAT/SRT/SD | |
| 0019 | ai_interview | AI interview with follow-ups | |
| 0020 | readiness_signals | Readiness profile | |
| 0021 | diagnostic_roadmap | Onboarding preferences, diagnostic | |
| 0022 | live_meetings | LiveKit meeting rooms on sessions | |
| 0023 | live_meetings_academy_admin | Academy admins run meetings | |
| 0024 | independent_mentors | Independent mentors, cleanup on academy change | |
| 0025 | meeting_chat_attendance | Meeting chat, attendance (75% rule) | |
| 0026 | fix_sessions_read_returning | Fix (was a second "0022") | The history may have recorded the wrong one of 0022/0026; check with the audit |
| 0027 | mentor_onboarding | Add mentor: manual profile and invite | |
| 0028 | backfill_missing_profiles | Repair: profile for every sign-in | |
| 0029–0033 | indexes | Speed: indexes on assessments, requests, student, mentor and meeting keys | Safe, no behaviour change |
| 0034 | courses | Courses, versioned lessons, review flow | Student Learn needs it |
| 0035 | mentor_feedback_briefing | Structured mentor feedback, AI briefing | |
| 0036 | ai_mentor | AI Mentor chat | |
| 0037 | guardian_consent | Guardian consent (under 18) and retention job | The daily purge needs the `pg_cron` extension enabled first; if you enable it later, re-run that block. Consent itself is removed again by 0051 |
| 0038 | security_hardening | Security fixes: active-account checks, batch cleanup | Important |
| 0039 | content_owner_academy | Academy-owned content | |
| 0040 | file_materials | File uploads in Storage (private bucket `materials`) | Creates the bucket |
| 0041 | ai_evaluation_reviews | Mentor review of AI evaluations | |
| 0042 | lecturette | Lecturette practice bank | Run after 0030 |
| 0043 | gto_planning | Group Planning Exercise bank | |
| 0044 | group_discussion | GD with AI participants | |
| 0045 | elitecadet_content | 269 original practice items, 8 new banks, `source` column | `on conflict do nothing`: safe to run twice |
| 0046 | problem_set | OIR problem set and leaderboard | Was made safe to run twice |
| 0047 | weekly_contest | Weekly OIR contests (240 questions over 12 weeks) | Was edited in place before ever being applied: apply the current file |
| 0048 | consent_no_academy | Consent for students without an academy | Superseded by 0051 but still applied in order |
| 0049 | consent_gate_live_and_turns | Consent gate on meetings and AI turns | Superseded by 0051 |
| 0050 | ai_feedback_retry | Student can retry failed AI feedback (3 per attempt) | |
| 0051 | remove_guardian_consent_gate | Removes the consent requirement (owner decision, 24 Dec) | |
| 0052 | mentor_students | Independent mentors get directly assigned students (was 0034 on Gaurav's side) | Redefines `is_my_mentee` and keeps 0038's hardening; needs 0038 first |
| 0053 | academy_notifications | Academy admins are told when invited people join and when mentors schedule sessions (was 0035) | |
| 0054 | student_progress_single_pass | `student_progress` view rebuilt in one pass, faster (was 0036) | Replaces one view definition |
| 0055 | academy_performance_functions | Two read-only functions for academy performance (was 0037) | |
| 0056 | student_performance_functions | Four read-only functions behind the student Home/Progress reads (was 0038) | The app calls these; deploy the database before the app. Last |

## Step 4: After applying
1. Re-run the audit queries: every migration up to 0056 should now report present.
2. In the SQL Editor run `supabase/snippets/audit_self_granted_roles.sql`: it must list only staff you expect.
3. Create the first super admin if none exists (`supabase/snippets/grant_super_admin.sql`; person signs up first; do two).
4. Supabase dashboard → Authentication: check sign-up, email confirmation, CAPTCHA, SMTP, redirect URLs, password rules (see `docs/PLATFORM_GUIDE.md` §9).
5. Confirm Storage has the private `materials` bucket.
6. Optional: enable `pg_cron` and re-run the 0037 schedule block.
7. Click through as a real student (Home, Practice, Learn, Sessions, Me), a mentor, an academy admin and a super admin; follow the checklist in `docs/PLATFORM_GUIDE.md` §10.
8. Only then merge to `main`.

## If something fails
- Stop at the first error; do not skip a migration.
- The catch-up file rolls back fully. Individual files may leave a half-applied state: read the error, fix the cause, and re-run only that file if it is written to be re-runnable (0045, 0046 are); otherwise restore the backup and retry on a test project.

## If Gaurav's database already ran his migrations under the old numbers
On the `gaurav-vv` side these five were `0034_mentor_students`, `0035_academy_notifications`, `0036_student_progress_single_pass`, `0037_academy_performance_functions`, `0038_student_performance_functions`. They are now `0052`–`0056` (the same SQL, apart from one change in 0052, below). Two different numbering schemes cannot both be right for one database, so find out first:

1. In that database run `select version, name from supabase_migrations.schema_migrations order by version;` and look for `mentor_students` and `student_performance_functions`. (If migrations were pasted by hand there may be no history table; then check whether `public.mentor_students` and `public.my_assessments()` exist.)
2. **If they exist**, those five are already in the database. Do **not** run 0052–0056 again; everything in 0034–0051 *of this branch* still has to be applied. Do that by hand in the SQL Editor, one file at a time, **not** with `supabase db push`: the CLI goes by the number and would treat this branch's 0034–0038 as already applied because Gaurav's files used those numbers. Afterwards repair the history table (`supabase migration repair`) so it matches the new numbering. After applying, re-run the definition of `is_my_mentee` from 0052 (it adds the same-academy and active-account rules from 0038).
3. **If they do not exist**, nothing special: apply in order as above.

Change made to 0052 during the merge: `is_my_mentee` (and its helper `is_assigned_mentee`) now keep migration 0038's rules (same academy, active account). Without this the later migration silently undid the security hardening; `supabase/tests/workflow-check.sql` section 34 now covers it.
