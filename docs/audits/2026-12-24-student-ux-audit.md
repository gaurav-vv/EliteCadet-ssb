# EliteCadet student experience: audit report

*Audit only. No project files were changed. Audit run 2026-12-24 against commit 7716aca plus the then-uncommitted weekly contest, since committed as 2d6bd92.*

## 1. Summary

The student app has a strong core, but three things are broken. First, under-18 students who sign up on their own are locked out for good. Second, the weekly contest can be cheated: a student can check whether each answer is right while the contest is still open. Third, practice banks and the timed OIR test never show which option was right or wrong.

After adversarial checking, 107 findings were confirmed. I merged them into **77 numbered items: 3 P0 (broken), 23 P1 (confusing) and 51 P2 (polish)**. No finding was left uncertain and none was dropped.

The biggest risks after the P0s:
- Students lose written answers on patchy data. This hits timed TAT/WAT/SRT, contest picks, and bank autosave.
- Home sends students to the wrong first step and shows zeros that read like a verdict.
- The database still lets an under-18 student without consent join live meetings and chat.
- Many screens past the Practice centre still use the old design.

**Coverage limits:**
- The hosted Supabase project is paused, so every signed-in /student page was reviewed from code only.
- These were checked live in the browser: the public pages (/, /signup, /login, /forgot-password, /reset-password, /accept-invite, /request-demo, /terms, /privacy) and the fixture preview of the Practice centre, contest page, contest run and contest review at 375, 768 and 1280px.
- You asked for desktop and 375px screenshots of every issue. That wasn't possible for signed-in pages. A few screenshots were taken in the browser pane for live checks, but none were saved as files. Evidence is file:line.

## 2. The 5 changes that would most improve how a defence aspirant feels

1. **"My work is never lost."** Keep drafts of timed tests and long answers on the phone, and warn before leaving. Make bank autosave and contest saves honest: a pick stays visible, and "Saved" only shows when it really is saved. Budget Android phones drop background tabs and data cuts out. Losing a 30-minute SRT or a contest answer is the fastest way to make a 17-year-old give up. *Items 4, 5, 6, 48 (S1, S2, P1, S3, S6, X5, P8, S17).*

2. **"The app lets me in."** Give self-signed-up under-18s a real way to get consent, a sign-out button, and honest wording. Show students who have no academy what they *can* do, instead of mentor-only zeros. The youngest NDA aspirants are blocked on day one today. *Items 1, 15, 16, 71 (J1, C1, X2, S16, J7, J11).*

3. **"I know exactly what to do today."** The changes:
   - Home shows set-up and the starting-point check first, and never the same session twice.
   - The live contest appears at the top of Practice and on Home.
   - Only one orange "do this first" highlight per screen.
   - "Continue" resumes where the student stopped, and the end of a bank says what comes next.
   - Day pages mark the next module.

   *Items 13, 14, 17, 27, 43, 52 (J2, J3, J4, V8, J5, V2, C6, J10, J8).*

4. **"I can see I'm learning and improving."** Show the right and wrong answer after "Check answer". Give a retry when AI feedback fails. Replace "0 of 7" and false "You're all done" with honest wording. Without these, the practise → feedback → improve loop is broken. *Items 3, 10, 11, 12 (M1, S4, S5, C17).*

5. **"The weekly contest is fair and works on my phone."** The changes:
   - Close the answer leak.
   - Make "Finish contest" and question jumps visible on a phone.
   - Show "Starting…" while the contest starts on slow data.
   - Make the ranking readable at 375px.
   - Seed enough questions so the contest doesn't vanish in week 4.

   This is the "serious, ranked SSB preparation" moment. *Items 2, 7, 8, 9, 19, 26 (X1, J6, M2, M3, M7, S7, M5, X6).*

## 3. Findings

Numbering runs straight through all three sections, so you can approve ranges such as "items 1–26, 30". Within P2, items are ordered by fix group. Group letters are explained in section 4.

### P0 — broken

**1. Under-18 students who sign up on their own are locked out, and are told their academy was informed**
*Student journey / safety · /signup → /onboarding/consent → every /student page · Group A*
- **Problem:** A self-signed-up student has no academy. If they are under 18, every page sends them to the consent page, which says "We've let your academy know". In fact nobody is told, no screen exists where anyone can record consent for them, and the page has no sign-out, no "check again" and no way to fix a mistyped date of birth.
- **Evidence:**
  - Self-signup leaves academy_id null: 0005_users_rbac.sql:168-186 and 0007_batch_membership.sql:358-369.
  - 0037_guardian_consent.sql:126-132 notifies only academy admins, and only when the academy is not null. :122-123 refuses a second date of birth.
  - ConsentPanel is mounted only at app/academy/students/[id]/page.tsx:72. Nothing under app/admin mentions consent.
  - app/student/layout.tsx:21-22 redirects every student page to the consent page. consent/page.tsx:28-40 has no actions on it.
  - Wording: lib/i18n/messages.ts:58, :60, :61 and signup-form.tsx:246 ("Your academy will ask…").
  - Checked live: /signup at 375px has no academy field.
- **Fix:**
  1. Decide in specs.md who collects consent for a minor with no academy (specs.md:672 conflicts with :695).
  2. Add a new migration. set_my_date_of_birth should also notify super admins when there is no academy, and notify the academy admin when a pending student later joins an academy.
  3. Mount the existing ConsentPanel (record consent, correct date of birth) on app/admin/users/[id]. record_guardian_consent already allows a super admin.
  4. Have getMyConsentStatus say whether the student has an academy, and change the waiting wording based on that.
  5. Add "Sign out", "Check again" and "Wrong date of birth?" to the consent page and the onboarding layout.
  6. Fix the sign-up sentence.
  7. Add workflow-check cases.

  The same wrong assumption in the contest wording is fixed in item 9.
- **Files:** specs.md · supabase/migrations/0048_consent_no_academy.sql (new) · supabase/tests/workflow-check.sql · app/admin/users/[id]/page.tsx · app/onboarding/consent/page.tsx · app/onboarding/layout.tsx · lib/i18n/messages.ts · components/auth/signup-form.tsx · lib/server/consent/service.ts · types/consent.ts
- **IDs:** J1, C1, X2, S16
- **Status:** FIXED 2026-12-24 (commit 6dcbbb2)

**2. During a weekly contest, a student can read whether each saved answer is right, then change the wrong ones**
*Correctness and safety · /student/practice/contests/[id] · Group A*
- **Problem:** Each answer is stored with a `correct` flag, and students can still read their own rows through the database API. Anyone who opens browser developer tools can score 20/20 in minutes.
- **Evidence:**
  - 0047_weekly_contest.sql:83 defines `correct`. :429-432 writes it on every save and allows overwriting until finish.
  - :106-107 is the `contest_answers_own_read` policy. :110 revokes only insert, update and delete.
  - contest_sheet hides `correct` (:344), but the table itself does not.
  - workflow-check.sql §29 has no test for this. Line 1480 shows the table can be read directly.
  - specs.md §8a.4j forbids this.
- **Fix:** Revoke SELECT on contest_answers from authenticated and anon, and drop the own_read and mentor_read policies. The app reads answers only through security-definer functions. Better: compute correctness when reading, by joining practice_items, and stop storing `correct`. That also fixes item 75. Edit 0047 and the catch-up file in place: they are committed (2d6bd92) but not applied to any hosted database. Update workflow-check line 1480 and add a test that a student can't read contest_answers before close.
- **Files:** supabase/migrations/0047_weekly_contest.sql · supabase/catchup/production_catchup_0005_0047.sql · supabase/tests/workflow-check.sql
- **IDs:** X1
- **Status:** FIXED 2026-12-24 in commit 2d772b2: the `correct` flag is gone, correctness is computed on read (also the contest half of item 75), and students and mentors have no access to `contest_answers`. DB workflow check 550 passed.

**3. Practice banks, the timed OIR test and the starting-point check never show which option is right, and the picked option is almost invisible**
*Mobile and accessibility · /student/practice/[day]/[module], /student/diagnostic · Group C*
- **Problem:** A later CSS rule wipes the right, wrong and selected styles. After "Check answer", a wrong answer shows no correct option, yet the text says "the highlighted option was correct". In the timed OIR test, the tapped option is about 1.13:1 against white. Screen readers never hear which option is chosen.
- **Evidence:**
  - globals.css:403-415 (the option state styles) is overridden by `.workspace-app .glass-thin` at :490-503. Only `.problem-option` gets the later fix (:514-525).
  - bank-practice-runner.tsx:170, mcq-test-runner.tsx:49 and diagnostic-runner.tsx:60 don't use `problem-option`.
  - bank-practice-runner.tsx:181 has the "highlighted option" text.
  - Checked live: correct, wrong and unselected options computed identical.
- **Fix:**
  - Add `problem-option` to the option class in all three runners. No globals.css change is needed.
  - In bank-practice-runner, show "Correct answer" / "Your answer" text on reveal (as contest-review.tsx:47-49 does) and replace the "highlighted" wording.
  - Add aria-pressed (or radio roles) and min-h-11 in bank-practice-runner and mcq-test-runner. diagnostic-runner already has the right ARIA.
- **Files:** components/practice/bank-practice-runner.tsx · components/practice/mcq-test-runner.tsx · components/diagnostic/diagnostic-runner.tsx
- **IDs:** M1
- **Status:** FIXED 2026-12-24 (commits b52f3ff, ee46fb3)

### P1 — confusing

**4. Timed tests and long written answers are lost on a reload, a dropped tab or a tab-bar tap**
*States / Performance · psychology/[test], [day]/[module] test mode, lecturette, gto/gpe, assessments/[id], interview/ai/[sessionId], diagnostic, interview/mock, conference/mock · Group C*
- **Problem:** Answers live only in memory, and the leave-page warning switches off after a failed submit. A 30-minute TAT/SRT/WAT, a GPE plan or a Lecturette recap is gone if Android drops the tab, the student pulls to refresh after "We couldn't reach the server", or a thumb hits the bottom tab bar.
- **Evidence:**
  - Answers held only in useState: carousel-runner.tsx:22-23, budget-runner.tsx:17, mcq-test-runner.tsx:19, lecturette-runner.tsx:25-26, gpe-runner.tsx:25, interview-room.tsx:37.
  - attempt-form.tsx:17/58 saves only on tap.
  - The warning is off in the error phase: practice-session.tsx:45, ssb-bank-test-session.tsx:67, mock-session.tsx:63-64.
  - The screen admits it: "your progress up to that point is not saved" (practice-session.tsx:92, ssb-bank-test-session.tsx:112).
  - BottomTabs shows on every page (workspace-layout.tsx:70).
- **Fix:**
  - One shared leave-guard hook, active during in_progress, submitting and error, and in MockSession until saved.
  - One shared draft hook that saves to localStorage under a key including the user id and the test (phones are shared). Save {index, responses, startedAt, idempotencyKey} after each item and when the tab is hidden.
  - On return, offer Resume with the time left recalculated from startedAt. Don't restart the timer, or a reload buys extra time. Reuse the idempotency key.
  - Clear the draft on submit or when time runs out.
  - For attempt-form, debounce autosave through the existing saveAttemptAction.
  - Leave the shared tab bar alone.
  - Only after drafts work, change the instruction wording ("The timer starts when you press Start and can't be paused…") and show total time on bank tests.
- **Files:** hooks/use-leave-page-guard.ts (new) · hooks/use-draft.ts (new) · components/practice/practice-session.tsx · ssb-bank-test-session.tsx · mock-session.tsx · carousel-runner.tsx · budget-runner.tsx · mcq-test-runner.tsx · lecturette-runner.tsx · gpe-runner.tsx · components/student/assessments/attempt-form.tsx · components/interview/interview-room.tsx · components/diagnostic/diagnostic-runner.tsx · app/student/practice/[day]/[module]/page.tsx
- **IDs:** S1, S2, P1, C3 (timed-test wording)
- **Status:** FIXED 2026-12-24 (commit 43bd394). Lecturette, GPE, diagnostic and mock drafts use sessionStorage (survive a reload, not a closed tab); follow-up in task.md T122

**5. Bank autosave can save old text, or file one question's answer under another, while saying "Saved to your account"**
*States · /student/practice/[day]/[module], /student/practice/interview · Group C*
- **Problem:** After a failed save, the older text overwrites newer typing. The pending answer for question B can be sent as question A's answer. Mentors then read the wrong version.
- **Evidence:** bank-practice-runner.tsx:65 merges `{ ...pending.current?.patch, ...patch }` with the failed patch last and ignores the key. The 900 ms flush is at :91, retry at :201, and "Saved" at :128.
- **Fix:** Keep pending changes per question. On failure, merge so newer text wins, and never merge across questions. Show "Saved" only when no newer edit is waiting. Use item 4's leave guard while anything is unsaved.
- **Files:** components/practice/bank-practice-runner.tsx
- **IDs:** S3
- **Status:** FIXED 2026-12-24 (commit ee46fb3)

**6. A contest answer that fails to save is cleared, the message says the opposite, and the error follows the student to the next question**
*States / Safety / Performance · /student/practice/contests/[id] · Group B*
- **Problem:** On a network blip the pick is removed, but the message says "still selected". The error stays on the next question. A slow failed save can wipe a newer successful pick, and "Saved" can show for a pick still being sent.
- **Evidence:**
  - contest-runner.tsx:62-81: the revert at :71-77, the shared `saving` flag at :67/:70, "Saved" at :122.
  - contests/service.ts:180 "Your choice is still selected", and safe-action.ts:5 "…what you entered is still here".
  - The error is cleared only in choose() (:68).
  - Checked live: /zz-practice-preview?view=run at 375px.
- **Fix:**
  - Track a request number per question. Show "Saved" only when the latest request for that question has finished. Roll back only if the failing request is still the latest.
  - Keep the pick visible as "Not saved yet. Retrying…", with automatic retry and a Retry button.
  - Store errors per question and clear them on navigation.
  - Fix the service wording to "We couldn't save that answer. Please tap it again."
  - On time-up failure, go to the contest page once the deadline has passed. The server already scores at the deadline.
- **Files:** components/contests/contest-runner.tsx · lib/server/contests/service.ts
- **IDs:** S6, X5, P8
- **Status:** FIXED 2026-12-24 (commits 5a38222, 300052e)

**7. Tapping "Finish contest" on a phone seems to do nothing**
*Journey / Accessibility · /student/practice/contests/[id] · Group B*
- **Problem:** The confirm box opens below the question map, behind the bottom tab bar, and focus doesn't move. Students tap again or panic while the clock runs.
- **Evidence:**
  - contest-runner.tsx:143 only sets state. The alertdialog is at :177-192, with no focus handling and no Escape.
  - "Finish early" (:193) unmounts itself, so focus goes to the page body.
  - Checked live at 375px: the button's top was at y=384 and the box at y=784 of 812. At 1280px the box was cut off at the bottom.
- **Fix:** Show the confirm box in place of the Previous/Finish row and reuse it for "Finish early". On open, focus "Yes, finish". Escape means "Keep going", and focus returns to the trigger. Add aria-describedby pointing at the warning sentence. The Radix dialog in components/ui/dialog.tsx is also acceptable.
- **Files:** components/contests/contest-runner.tsx
- **IDs:** J6, M2
- **Status:** FIXED 2026-12-24 (commit 5a38222)

**8. Contest: jumping to a question changes it off-screen, and time warnings and "Saved" are never announced**
*Accessibility · /student/practice/contests/[id] · Group B*
- **Problem:** Tapping a map number changes the question above the screen, so the student still sees the map. Screen-reader users get no time warning before auto-finish and never hear "Saved".
- **Evidence:**
  - contest-runner.tsx:162-172 and :135-146 only call setIndex.
  - Checked live: after tapping 20, the heading was at top -210px.
  - The timer is aria-live="off" (:94) and nothing warns before auto-finish at :53-55.
  - The save text (:122) is outside the live region at :127.
- **Fix:**
  - After a map jump, Next or Previous (not on first load), scroll the question into view with scroll-margin to clear the sticky header and timer, and focus the h1 (tabIndex -1).
  - Announce 5 minutes left, 1 minute left and "Time's up" in the existing live region before auto-finish, and announce "Answer saved" / "Couldn't save" there too. This can be done inline, or with item 21's helper once it lands.
- **Files:** components/contests/contest-runner.tsx
- **IDs:** M3, M4 (contest part)
- **Status:** FIXED 2026-12-24 (commit 5a38222)

**9. "Start the contest" shows nothing while starting, and any refusal is shown as a consent problem**
*Accessibility / States / Safety · /student/practice/contests · Group B*
- **Problem:** On slow data the button doesn't change. Every "unauthorized" error is mapped to the consent message. The contest wording also tells no-academy minors that their academy will record consent.
- **Evidence:**
  - contest-home.tsx:157-163 is a plain form with no pending state.
  - lib/actions/contests.ts:16 maps every `unauthorized` error to ?error=consent, and contests/page.tsx:10 shows it again on reload.
  - contest-home.tsx:40 and contests/service.ts:108/110 contain the academy consent wording.
- **Fix:** Move the button into a small client component using useFormStatus, showing "Starting…" and disabled, with a status announcement. Return a separate code for consent refusal and map only that one to ?error=consent. Make the consent wording not promise an academy.
- **Files:** components/contests/contest-home.tsx · components/contests/start-contest-button.tsx (new) · lib/actions/contests.ts · lib/server/contests/service.ts
- **IDs:** M7, S7, C1 and X2 (contest wording parts)
- **Status:** FIXED 2026-12-24 (commit 300052e)

**10. When AI feedback fails for good, the student hits a dead end**
*States · psychology, lecturette and GPE results; interview/ai/[sessionId]; diagnostic/[id] · Group F*
- **Problem:** A failed feedback job shows "AI feedback isn't available" with no action. The promised notification never comes, and the page stops checking after 3 minutes without telling the student. This goes against AGENTS.md §11.
- **Evidence:**
  - lib/server/ai/feedback.ts:70 turns failed jobs into "unavailable".
  - ai-feedback.tsx:129-133 shows that with no action.
  - The pending wording at :126 promises a notification, but notify_ai_feedback (0043:108-132) only fires when feedback is created.
  - pending-refresh.tsx stops after 180 s.
- **Fix:**
  - Add a "Try again" server action. It re-queues the job through a database function that checks the student owns the attempt and caps retries.
  - Notify the student when a practice-feedback job fails for good ("We couldn't prepare feedback. Tap to try again.").
  - When polling stops, show "Still preparing. Check again" with a button.
- **Files:** lib/server/ai/feedback.ts · lib/actions/practice.ts · components/practice/ai-feedback.tsx · components/practice/pending-refresh.tsx · supabase/migrations/0053_ai_feedback_retry.sql (new)
- **IDs:** S4
- **Status:** PARTIAL 2026-12-24 (commit f83ef7a; migration is 0050_ai_feedback_retry.sql). Done for psychology, Lecturette and GPE results: Try again (3 per attempt), failure notification, Still preparing / Check again. Interview, diagnostic and GD feedback still show the plain 'isn't available' message with no Try again

**11. Home shows load failures and "no data yet" as zeros, or as "You're all done for today"**
*States / Copy · /student, /student/practice · Group B*
- **Problem:** A server hiccup shows a broken streak, "0 of 7 Areas strong or improving", or a false "all done". Every new student opens Home to a row of zeros that read like a score. This breaks §8 (no fabricated data).
- **Evidence:**
  - dashboards/service.ts:65 (readiness falls back to null) and :67-70 (`today` becomes []).
  - student-home.tsx:12/:21-24.
  - next-steps.tsx:14-20.
  - practice-centre streak at :78.
- **Fix:**
  - Keep readiness, streak and today failures separate in StudentDashboard.
  - Show "—" with "Couldn't load. Try again" for a failed value.
  - For new students show "Finish your starting-point check to see this" or "Answer one question to start a streak" instead of zeros.
  - Never show the "all done" message when the step inputs failed to load.

  This needs item 12 first.
- **Files:** lib/server/dashboards/service.ts · types/dashboards.ts · components/student/student-home.tsx · components/practice/practice-centre.tsx · app/student/practice/page.tsx
- **IDs:** S5, C17 ("0 of 7")
- **Status:** FIXED 2026-12-24 (commits 8b76ecf, e390328)

**12. The streak query hides its own errors and returns 0**
*States · server code behind /student and /student/practice · Group A*
- **Problem:** getMyStreak ignores failed queries and reports 0. This is the server half of item 11.
- **Evidence:** lib/server/practice/service.ts:176-187 never checks answers.error or attempts.error.
- **Fix:** Return null or an error flag on failure. Coordinate the type change with Group B's item 11 so the callers are updated at the same time.
- **Files:** lib/server/practice/service.ts
- **IDs:** S5
- **Status:** FIXED 2026-12-24 (commit 8a1d96e)

**13. Home's "Today" steps put assessments and future sessions before set-up and the starting-point check, and can list one session twice**
*Student journey · /student · Group B*
- **Problem:**
  - A new student is told to start step 1 on an assessment before their plan exists.
  - "Attend X" fills a slot all week for a session that isn't today.
  - On session day the same session takes two of the three slots.
- **Evidence:**
  - lib/student/today.ts:28-42 adds recommendations first, caps at 3, and removes duplicates only by link.
  - progress/service.ts:110-116 adds "Attend" with href /student/sessions whatever the date.
  - compute.ts:96-97 puts set-up and the starting-point check only in roadmap.today.
- **Fix:** Change todaySteps only:
  1. Set-up and the starting-point check first, when missing.
  2. Drop the "Attend" recommendation that links to /student/sessions; the dated "join today" step covers it.
  3. Then assessments, then the rest of the plan.

  Leave progress/service.ts alone, because Progress reads it. Update the unit test.
- **Files:** lib/student/today.ts · tests/unit/lib/student-today.test.ts
- **IDs:** J2
- **Status:** FIXED 2026-12-24 (commit 17e3876)

**14. The live weekly contest is buried at the bottom of Practice and never appears on Home**
*Student journey · /student/practice, /student · Group B*
- **Problem:** The once-a-week ranked event is the last block on the page and absent from Home. On a phone it is easy to miss the whole weekend.
- **Evidence:**
  - practice-centre.tsx:45-52 and :286 put the banner inside the last section.
  - Checked live: at 375px the banner sits at y=2986 of a 4161px page.
  - today.ts and compute.ts never add the contest.
  - specs.md §8a.4j says the contest is a reason to come back on a fixed day.
- **Fix:** When the contest is "start" or "resume", show the banner directly under the Up next card. Add the contest to StudentDashboard and add a Home step in todaySteps. Keep one warm highlight (item 27).
- **Files:** components/practice/practice-centre.tsx · lib/student/today.ts · lib/server/dashboards/service.ts · types/dashboards.ts · tests/unit/lib/student-today.test.ts
- **IDs:** J3
- **Status:** FIXED 2026-12-24 (commits 17e3876, e390328)

**15. Students without an academy see mentor-only numbers on Home**
*Student journey · /student · Group B*
- **Problem:** Home always shows "0 Reviews from your mentor", a number that can never change for an independent aspirant.
- **Evidence:** student-home.tsx:22-23. Self-signup students have no academy (0005:168-186).
- **Fix:** Add a hasAcademy flag to the dashboard data. For students with no academy, replace the mentor-review stat with a practice-based one, such as problems solved.
- **Files:** components/student/student-home.tsx · lib/server/dashboards/service.ts · types/dashboards.ts
- **IDs:** J7 (Home part), C17 (mentor stat)
- **Status:** FIXED 2026-12-24 (commit 8b76ecf)

**16. Sessions, Assessments and Progress look broken for students without an academy, and Progress loses its readiness block on any error**
*Student journey / States · /student/sessions, /student/assessments, /student/progress · Group D*
- **Problem:** The empty states tell independent students to wait for a mentor they will never have. On Progress, the readiness profile silently disappears when it fails to load, which looks like the student's work was deleted.
- **Evidence:** sessions/page.tsx:16, :21 · assessments/page.tsx:23 · progress/page.tsx:43 (empty hint) and :24 (readiness renders only when the load worked).
- **Fix:**
  - For students with no academy, use one honest line ("Sessions and mentor reviews come with an academy. Ask your academy to add <email>.") plus a link to Practice.
  - On Progress, add a small retry message when readiness fails to load.
  - Read the academy flag from the profile, or add it to progress data if needed.
- **Files:** app/student/sessions/page.tsx · app/student/assessments/page.tsx · app/student/progress/page.tsx · lib/server/progress/service.ts (only if needed)
- **IDs:** J7, S10 (Progress part)
- **Status:** FIXED 2026-12-24 (commit e53d1f5). Progress stat cards still show to students with no academy (outside the fix; follow-up in T122)

**17. The practice-bank screen has no title, "Continue" restarts at question 1, and the last question is a dead end**
*Journey / Visual / Copy · /student/practice/[day]/[module], /student/practice/interview · Group C*
- **Problem:**
  - "Continue" always opens item 1.
  - The screen never says which bank it is and has no heading (an h1 is missing for screen readers).
  - The last item just greys out "Next".
  - "Check answer" or "Mark done" and "Next" are both filled buttons.
- **Evidence:**
  - bank-practice-runner.tsx:45 `useState(0)`.
  - :130-150 has no title prop and no h1.
  - :216-221 only disables Next.
  - :177, :190 and :218 all use the filled variant.
  - [day]/[module]/page.tsx:104-116 passes no title. interview/page.tsx:28-46 has the same gap.
  - Wording: "Type your response…" (:187) and "Mark done" (:192), while mark-done-button.tsx:27 says "Mark as done".
- **Fix:**
  - Start at the first unanswered item.
  - Add an optional title, eyebrow and description prop and render PageHeader only when given, so piq-interview.tsx keeps its own h1. Pass "Practice · Day 2" and the module title, and "Personal interview" from the interview page.
  - Change "Item N of M" to the real noun, falling back to "question".
  - On the last item, show a completion card ("All 30 done") with one filled button to the next module or day, and a secondary "Back to Day N".
  - Make "Next" an outline button until the item is done or revealed.
  - Use "Mark as done".
- **Files:** components/practice/bank-practice-runner.tsx · app/student/practice/[day]/[module]/page.tsx · app/student/practice/interview/page.tsx
- **IDs:** J5, V2, C6, V7 (runner part)
- **Status:** FIXED 2026-12-24 (commit ee46fb3)

**18. The primary button is built four different ways, and the contest shows two filled buttons at once**
*Visual · /student, /student/practice, /student/practice/contests, contests/[id] · Group B*
- **Problem:** Button size and weight change from page to page. While the finish confirm is open, "Next" or "Finish contest" and "Yes, finish" are both filled, so it's unclear which to press.
- **Evidence:**
  - next-steps.tsx:38.
  - practice-centre.tsx:140 and contest-home.tsx:160, :165, :181, :200.
  - downloads-view.tsx:26 (fixed in item 60).
  - button.tsx:8-11/23.
  - contest-runner.tsx:139/:143 together with :184.
- **Fix:** Add a "primary" size to buttonVariants (min-h-11 px-5 text-[15px] font-semibold) and use it through `<Button asChild>`. Make contest Next and Finish outline buttons while confirming.
- **Files:** components/ui/button.tsx · components/ui/next-steps.tsx · components/practice/practice-centre.tsx · components/contests/contest-home.tsx · components/contests/contest-runner.tsx
- **IDs:** V7
- **Status:** FIXED 2026-12-24 (commit 6cc6ad7, used in e390328, ceed724, 5a38222)

**19. The contest ranking table is clipped at 375px, and times wrap onto four lines**
*Mobile · /student/practice/contests · Group B*
- **Problem:** The Time column is cut off, and every time wraps as "18 / min / 24 / s".
- **Evidence:**
  - contest-home.tsx:230-262 is a 4-column table inside overflow-hidden.
  - format.ts:23-27 builds the time with spaces.
  - Checked live: the table is 309px wide inside a 303px wrapper.
  - §7.9 says tables under 900px should become stacked rows.
- **Fix:** Below sm, show stacked rows: "rank · name", with score and time underneath. Keep time on one line in a compact form such as 18:24. Use overflow-x-auto as a fallback.
- **Files:** components/contests/contest-home.tsx
- **IDs:** M5
- **Status:** FIXED 2026-12-24 (commit ceed724)

**20. The selected chip is shown only by text colour: sign-up role, problem filters, leaderboard period**
*Accessibility / Journey · /signup, /student/practice/problems, problems/leaderboard · Group G (needs approval: globals.css)*
- **Problem:** "I'm a student" and "I run an academy" look the same except for two dark text colours. The same is true of the filter chips. This fails the "never colour-only" rule.
- **Evidence:**
  - globals.css:285-288 is overridden by :490-503.
  - Checked live on /signup at 375px: identical border, background and weight.
  - Chips are 34px tall (filter-chip.tsx:17, py-1.5).
  - filter-chip uses pill radius.
- **Fix:** Add a `.workspace-app/.site-public/.flow-page .filter-chip[data-active="true"]` rule after :503 with a green border, a light green tint and weight 600. Optionally add a check icon. Add min-h-11 and rounded-control to filter-chip. The problem-set and leaderboard chips pick up the rule with no changes.
- **Files:** app/globals.css · components/ui/filter-chip.tsx
- **IDs:** M6, J15, M10 (chip part), V16 (chip radius)
- **Status:** FIXED 2026-12-24 (commit 2ccfbc7). Inline chips elsewhere still use rounded-pill / sm:min-h-0 (V16 radius follow-up)

**21. Test timers flood screen readers every second, or never warn**
*Accessibility · psychology/[test], [day]/[module] timed tests, lecturette, gto/gpe · Group C*
- **Problem:** WAT/SRT/OIR timers announce every second over the prompt. Lecturette and GPE never warn before time is up.
- **Evidence:**
  - mcq-test-runner.tsx:37-39, budget-runner.tsx:35-37 and carousel-runner.tsx:99 use aria-live="polite" on a value that changes every second (use-countdown.ts:26).
  - lecturette-runner.tsx:120 is aria-live="off".
  - gpe-runner.tsx:103-112 has no live region.
- **Fix:** Set the visible clocks to aria-live="off". Add a small shared announcer that speaks only at 5 minutes, 1 minute, 10 seconds and "Time's up", and say "Time's up" before auto-submit. Use it in all five runners. Item 8 may reuse it for the contest.
- **Files:** components/ui/time-announcer.tsx (new) · components/practice/mcq-test-runner.tsx · budget-runner.tsx · carousel-runner.tsx · lecturette-runner.tsx · gpe-runner.tsx
- **IDs:** M4
- **Status:** FIXED 2026-12-24 (commits 38191ea, 43bd394)

**22. The timed SDT/budget answer box has no screen-reader label**
*Accessibility · /student/practice/psychology/[test] · Group C*
- **Problem:** The only name is the placeholder, so screen-reader users hear an unnamed "edit text".
- **Evidence:** budget-runner.tsx:40-45, used by practice-session.tsx:106.
- **Fix:** Give the prompt an id and add aria-labelledby, or use aria-label "Your response to item N".
- **Files:** components/practice/budget-runner.tsx
- **IDs:** M8
- **Status:** FIXED 2026-12-24 (commit 38191ea)

**23. Students can see "Run supabase/migrations/0004…sql in the Supabase SQL Editor", and consent refusals appear as "You don't have permission"**
*Copy / States / Safety · any student page using mapDbError · Group A (needs approval: shared lib, used by about 30 modules)*
- **Problem:**
  - When production migrations lag behind the code, a 17-year-old sees SQL file names and admin instructions.
  - A student without consent who gets in during a failed consent check is told "You don't have permission to do that".
- **Evidence:**
  - lib/server/users/service.ts:22-31 (setup message for 42703, 42P01, PGRST205 and 22P02) and :31-32 (every 42501 becomes "permission").
  - Imported by diagnostic/service.ts:7, progress, assessments, sessions, practice/service.ts:72/116/148/217 and contests/service.ts:110.
  - consent/service.ts:39 treats an error as "ok".
- **Fix:**
  - For "not set up", return the caller's plain fallback with code not_set_up and log the database code on the server.
  - Keep the setup text only on the super-admin users pages, which can check `code === 'not_set_up'`.
  - Treat 22P02 as a validation or not-found error.
  - Map 42501 errors that mention consent to one plain sentence linking to /onboarding/consent.
- **Files:** lib/server/users/service.ts · app/admin/users/page.tsx · app/admin/users/[id]/page.tsx
- **IDs:** C2, S8, X7
- **Status:** FIXED 2026-12-24 (commit b5d1921)

**24. The database doesn't enforce the guardian-consent rule for live meetings, meeting chat, or GD and interview turns**
*Correctness and safety · sessions/[id]/room, gto/gd/[sessionId], interview/ai/[sessionId] · Group A (needs approval: auth/consent model)*
- **Problem:** An under-18 student in a batch without recorded consent can get a video token and post chat by calling the action directly. After consent is withdrawn, GD and interview turns keep being stored and processed. Only the UI redirect stands in the way.
- **Evidence:**
  - 0025:66-88 can_join_live_meeting and :140-170 post_live_meeting_message have no consent check.
  - meetings/service.ts:145-169 joinMeeting mints a token with no check.
  - 0044 post_gd_message and 0019 answer_interview_turn are not gated.
  - Consent triggers exist only on the tables listed in 0037:95-103, 0044:74, 0046:145-151 and 0047:113-118.
- **Fix:**
  - Add a student consent check in can_join_live_meeting. That also hides chat from students without consent, which is intended.
  - Add consent checks on live_meeting_messages and inside post_gd_message, skip_gd_wait and answer_interview_turn.
  - Check consent in joinMeeting before minting a token.
  - Add workflow-check cases.
- **Files:** supabase/migrations/0049_consent_gate_live_and_turns.sql (new) · supabase/tests/workflow-check.sql · lib/server/meetings/service.ts
- **IDs:** X3
- **Status:** FIXED 2026-12-24 (commit 17e32b8)

**25. Joining the problem-set leaderboard also publishes the student's contest score and rank, which the opt-in text doesn't say**
*Correctness and safety · problems/leaderboard, /student/practice/contests · Group B*
- **Problem:** A 16-year-old agrees to show "how many problems I solved". Their weekly contest score and rank then appear by first name to every aspirant on the platform.
- **Evidence:**
  - 0047:486-495 contest_ranking joins problem_leaderboard_optins, across all academies.
  - leaderboard-opt-in.tsx:33 is the only text the student sees.
  - contest-home.tsx:47 says it only after the fact.
- **Fix:** At minimum, change the opt-in text in both states to "others see your first name, how many problems you solved, and your weekly contest score and rank". Show students who already opted in a one-time notice and an opt-out link on the contest page. A separate contest opt-in is listed under "Needs your decision".
- **Files:** components/problems/leaderboard-opt-in.tsx · components/contests/contest-home.tsx
- **IDs:** X4
- **Status:** FIXED 2026-12-24 (commit ceed724)

**26. The weekly contest runs out of questions after 3 weeks, with no warning to anyone**
*Correctness and safety · /student/practice/contests, Practice banner · Group A*
- **Problem:** The 60 seeded questions cover exactly 3 contests of 20. A contest is created on any visit, so questions are used up even in weeks nobody competes. In week 4 students see a vague "on their way" message.
- **Evidence:**
  - 0047:126-170 (20 per contest; each question used once).
  - workflow-check.sql:1421-1422 (60 questions).
  - 0047:272-285 contest_current creates the contest on any visit.
  - contest-home.tsx:113-116.
- **Fix:** Seed at least 12 weeks of questions before launch using scripts/content/generate_oir_contest.py. Show "contest questions left: N weeks" in the super-admin bank editor. Creating the contest only when the first student starts is optional and changes the spec. The week-4 wording is fixed in item 30.
- **Files:** scripts/content/generate_oir_contest.py · supabase/migrations/0047_weekly_contest.sql · supabase/catchup/production_catchup_0005_0047.sql · app/admin/practice/page.tsx · lib/server/practice/service.ts
- **IDs:** X6
- **Status:** FIXED 2026-12-24 (commits df8d8c6, 17e32b8 for contest_questions_left)

### P2 — polish

*Group B: Home, Practice centre, contest, problem set*

**27. The Practice centre shows up to three orange "do this first" highlights, and the white number on orange fails contrast**
*Journey / Visual / Accessibility · /student/practice, /student · Group B*
- **Problem:** The Up next card, the next Day tile and the live contest banner are all orange. The orange circled "2" means Day 2 but sits under "Step 2 · Practise". White on #e46c0a is 3.26:1.
- **Evidence:** practice-centre.tsx:123-127, :196/:200/:233, :386/:392 · globals.css:543 · next-steps.tsx:27 · checked live.
- **Fix:**
  - Keep orange only on the Up next card, or on the contest if item 14 promotes it.
  - Give the Day tile a neutral "In progress" tag and drop data-next. Leave the CSS rule alone.
  - Give the contest banner a neutral border and a green "Open now" tag.
  - Put "Day 2" as text in the eyebrow instead of a circled number.
  - Use bg-(--accent-warm-text) for filled number badges.
- **Files:** components/practice/practice-centre.tsx · components/ui/next-steps.tsx
- **IDs:** J4, V8, M12

**28. Home step cards: buttons say "Open", step numbers clash with tab steps, and there are two streak names**
*Copy / Accessibility · /student, /student/practice, problem pages · Group B*
- **Problem:**
  - Screen readers hear "Start step 1, Open, Open".
  - Home "Step 1" is not the "Step 1 · Learn" on the tab pages.
  - "Practice streak" and "Problem streak" compete.
- **Evidence:** next-steps.tsx:30, :41 · today.ts:16 (STEP_VERB is never used) · practice-centre.tsx:63, :78, :89 · problem-set-view.tsx:55, :70 · problems/page.tsx:16, [key]/page.tsx:32, leaderboard/page.tsx:30.
- **Fix:**
  - Add an sr-only step title inside each link.
  - Add an optional `action` field to NextStep, falling back to today's labels for other roles, and map the student's step kind through STEP_VERB.
  - Label Home cards "Today · 1 of 3". NextSteps is shared by all roles; see section 5.
  - Rename the problem streak "Daily problem streak".
  - Use one problem-set eyebrow, "Practise · Problem set", and keep "Compete" for the contest only.
- **Files:** components/ui/next-steps.tsx · components/student/student-home.tsx · app/student/page.tsx · lib/student/today.ts · components/practice/practice-centre.tsx · components/problems/problem-set-view.tsx · app/student/practice/problems/page.tsx · problems/[key]/page.tsx · problems/leaderboard/page.tsx
- **IDs:** M13, C17, C4 (Home and problem-set part)

**29. Home's "See everything" goes to a menu, not to Progress**
*Journey · /student · Group B*
- **Evidence:** student-home.tsx:19 → /student/me, a 6-row menu.
- **Fix:** Link to /student/progress with the label "See your progress".
- **Files:** components/student/student-home.tsx
- **IDs:** J13

**30. Contest wording hard-codes "20 questions, 30 minutes", says "Saturday morning" for 12:00 am, and promises questions "on their way"**
*Copy · /student/practice/contests, /student/practice · Group B*
- **Evidence:** practice-centre.tsx:394 · contest-home.tsx:36, :113-116, :153-154. The rules already use c.questionCount and c.durationSeconds (:90-91). format.ts:9 shows "12:00 am".
- **Fix:** Build the strings from c.questionCount and the duration in minutes. Show 00:00 as "midnight" or "00:00 IST". Replace "on their way" with a concrete date, or drop the promise.
- **Files:** components/contests/contest-home.tsx · components/practice/practice-centre.tsx · lib/contests/format.ts
- **IDs:** J16, C8, X6 (wording part)

**31. Ranking and solver wording is confusing: "Cadet" with no way to change it, and a correct answer sounds like a penalty**
*Journey / Copy · /student/practice/contests, problems/[key] · Group B*
- **Evidence:**
  - contest-home.tsx:47, with no link to the opt-in (the opt-in lives only at leaderboard/page.tsx:34).
  - problem-solver.tsx:121.
  - contest-review.tsx:23 says "missed first" but the list is in question order.
  - The leaderboard counts any eventual correct try (item 74).
- **Fix:**
  - Under the ranking add "Show your first name: join the leaderboard", linking to the leaderboard page.
  - Ranking intro: "Highest score first; if scores tie, the faster time wins…".
  - Solver: "Correct! Because you opened the solution first, this one doesn't count…".
  - Review: "Start with the ones marked wrong". Check that the status icon has a text label.
  - Explain in the leaderboard intro how solves are counted, and show "Solved on try N" if item 74 is approved.
- **Files:** components/contests/contest-home.tsx · components/problems/problem-solver.tsx · components/contests/contest-review.tsx · components/problems/leaderboard-opt-in.tsx
- **IDs:** J17, C20, X8 (wording part)

**32. Practice centre wording: "everything you answer is saved", developer words, and blaming the academy**
*Copy · /student/practice · Group B*
- **Evidence:**
  - practice-centre.tsx:63: "everything you answer is saved", which is false for timed tests.
  - :70 and :187: "journey".
  - :40: "Group Planning".
  - :279: "OIR" is never expanded.
  - :103-104: "Your academy hasn't published any practice questions", but banks are platform-wide (0014_practice.sql:22, 95, 137).
- **Fix:**
  - Intro: "Practice answers save as you type; timed tests save when you finish."
  - Call the structure "the 5 SSB days".
  - Use "Group Planning Exercise (GPE)".
  - Write "OIR (Officer Intelligence Rating)" on first use.
  - Empty state: "Practice questions are being added. Meanwhile, try a timed test or today's problem below."
- **Files:** components/practice/practice-centre.tsx
- **IDs:** C3, C9, C11, C14 (Practice centre parts), C18

**33. Problem difficulty uses the status colours (red "Hard"), and "Not tried" is nearly invisible**
*Visual · /student/practice, problems, problems/[key] · Group B*
- **Evidence:** problem-badges.tsx:6 maps difficulty to success, warning and danger. :35 draws "Not tried" in text-hairline (about 1.2:1).
- **Fix:** Show difficulty as a neutral label with a 1–3 bar glyph in ink-secondary. Draw "Not tried" in ink-secondary.
- **Files:** components/problems/problem-badges.tsx
- **IDs:** V9

**34. At 375px, boxes inside boxes shrink the Up next card's text to about 250px**
*Visual · /student/practice, /student, contests · Group B*
- **Evidence:** page-section.tsx:27 (p-5) · practice-centre.tsx:123 (p-6) · next-steps.tsx:25 · contest-home.tsx:130, :145, :178 · checked live: 343 → 301 → 251px.
- **Fix:** Below sm, use p-4 for PageSection and the inner cards.
- **Files:** components/ui/page-section.tsx · components/practice/practice-centre.tsx · components/ui/next-steps.tsx · components/contests/contest-home.tsx
- **IDs:** V14

**35. The problem-set search box shows no keyboard focus**
*Accessibility · /student/practice/problems · Group B*
- **Evidence:** problem-set-view.tsx:131 `outline-none`. The wrapper at :123 has no focus-within style.
- **Fix:** Remove outline-none, or add a focus-within outline to the wrapper.
- **Files:** components/problems/problem-set-view.tsx
- **IDs:** M11

**36. Contest and Practice errors are dead text or look like "no data"; Practice also runs a platform-wide count it doesn't need**
*States / Performance · /student/practice/contests, /student/practice · Group B*
- **Evidence:**
  - contest-home.tsx:43 and :221 show grey text with no retry.
  - contests/page.tsx:19 turns a failed load into "No past contests yet".
  - practice/page.tsx:26 with practice-centre.tsx:286 makes the banner disappear on error.
  - practice/page.tsx:16 calls getProblemList.
- **Fix:** Use RetryErrorState for current-contest, ranking and past-list errors. Pass the past-list error separately from an empty list. Show "Couldn't load the weekly contest. Try again" in the banner slot. Once item 72 lands, call its lighter per-student function on /student/practice instead of getProblemList.
- **Files:** app/student/practice/contests/page.tsx · components/contests/contest-home.tsx · app/student/practice/page.tsx · components/practice/practice-centre.tsx
- **IDs:** S9, P4 (page part)

**37. Contest status is frozen at page load: "Opens in 2 minutes" never becomes Start**
*States · /student/practice/contests, /student/practice · Group B*
- **Evidence:** contests/page.tsx:20 passes a server-side nowMs. contest-home.tsx:109-173 and practice-centre.tsx:372-398 compute the status once.
- **Fix:** Add a small client component that ticks the countdown and calls router.refresh() when the start or end time passes.
- **Files:** components/contests/contest-home.tsx · components/contests/contest-clock.tsx (new) · components/practice/practice-centre.tsx
- **IDs:** S13

**38. The loading skeleton is shaped like the old dashboard, and the Practice centre waits for its slowest query**
*States · all /student routes, /student/practice · Group B*
- **Evidence:** workspace-page-loading.tsx:12-20 shows a 4-up stat grid. practice/page.tsx:16 awaits five calls in one Promise.all with no Suspense.
- **Fix:** Make the skeleton mimic stacked PageSections. Wrap the Practice centre blocks in Suspense with a fallback per section.
- **Files:** components/layout/workspace/workspace-page-loading.tsx · app/student/practice/page.tsx · components/practice/practice-centre.tsx
- **IDs:** S14 (workspace part)

**39. Finishing a contest renders the contest pages three times**
*Performance · contests/[id] → contests · Group B*
- **Evidence:** lib/actions/contests.ts:27 revalidatePath, then contest-runner.tsx:45-46 calls push and refresh.
- **Fix:** Remove router.refresh().
- **Files:** components/contests/contest-runner.tsx · lib/actions/contests.ts
- **IDs:** P9

**40. The contest page waits for the ranking only after two other reads finish**
*Performance · /student/practice/contests · Group B*
- **Evidence:** contests/page.tsx:11-13 makes the ranking a second, serial round trip.
- **Fix:** Render the ranking in its own async component inside Suspense, so the Start/Resume card appears first.
- **Files:** app/student/practice/contests/page.tsx · components/contests/contest-home.tsx
- **IDs:** P10

**41. The problem set renders all 117+ rows, each a prefetching link**
*Performance · /student/practice/problems · Group B*
- **Evidence:** problem-set-view.tsx:164-185 has no paging. list-panel.tsx:25 uses the default prefetch.
- **Fix:** Add an optional `prefetch` prop to ListRow and pass false for this list. Paging with the existing pagination component (import it, don't edit it) is optional.
- **Files:** components/problems/problem-set-view.tsx · components/ui/list-panel.tsx · lib/problems/catalog.ts
- **IDs:** P11

**42. Look-and-feel pass on contest and problem pages**
*Visual / Mobile · contests, problems pages · Group B (after item 67)*
- **Problem:** Back links are 12px and about 16px tall. Chips are pill-shaped and drop below 44px on tablets. The "Worked solution" toggle is 21px tall.
- **Evidence:** contest-home.tsx:29 · contest-review.tsx:14, :58-59 · problem-set-view.tsx:32, :50 · leaderboard/page.tsx:24, :45 · problems/[key]/page.tsx:30.
- **Fix:**
  - Use item 67's BackLink.
  - rounded-pill → rounded-control.
  - Replace `sm:min-h-0` with `pointer-fine:min-h-0`.
  - Move the padding from `<details>` to `<summary>` and add min-h-11.
- **Files:** components/contests/contest-home.tsx · components/contests/contest-review.tsx · components/problems/problem-set-view.tsx · app/student/practice/problems/[key]/page.tsx · app/student/practice/problems/leaderboard/page.tsx
- **IDs:** V11, M9, V16, M10 (contest and problem parts)

*Group C: Practice tasks and test runners*

**43. Day pages show every module as equal, with no "next" marker, no next-day link, and an h1 of just "Day 2"**
*Journey / Copy · /student/practice/[day], [day]/[module] · Group C*
- **Evidence:**
  - [day]/page.tsx:34-35 and :40-58.
  - Reading and info modules ([module]/page.tsx:42-84) end with no next action.
  - centre.ts:30 has the "Guides and tasks" tag.
- **Fix:**
  - Tag the mission module "Up next" using getMyJourneyProgress.
  - Add a "Next: Day N+1" link at the bottom, and "Next in Day N" at the end of reading and info modules.
  - Make the h1 `Day ${n} · ${dayMeta.title}`.
  - Change the tag to "Read and practise".
  - Don't reorder journey.ts.
- **Files:** app/student/practice/[day]/page.tsx · app/student/practice/[day]/[module]/page.tsx · lib/practice/centre.ts
- **IDs:** J10, C19

**44. Test result pages offer only "Practise again", with no way back to the plan**
*Journey · psychology, lecturette and GPE results · Group C*
- **Evidence:** psychology/results/[attemptId]/page.tsx:21-35 · lecturette/results:22-36 · gpe/results:22-36.
- **Fix:** Add an outline "Back to Practice" button (or the Day page for Day-2 tests) next to "Practise again". Keep "Practise again" as the only filled button.
- **Files:** the three results page.tsx files
- **IDs:** J12

**45. Past attempts disappear when they fail to load**
*States · psychology, lecturette, gto/gpe, gto/gd, interview/ai · Group C*
- **Evidence:** psychology/page.tsx:40 · lecturette/page.tsx:38 · gto/gpe/page.tsx:31 · gto/gd/page.tsx:48 · interview/ai/page.tsx:29 (no else branch).
- **Fix:** When the load failed, show a compact RetryErrorState ("We couldn't load your past attempts"). Hide the block only when the list is truly empty.
- **Files:** those five page.tsx files
- **IDs:** S10

**46. A bank with no active questions crashes the timed test or shows a blank page**
*States · psychology/[test], [day]/[module] · Group C*
- **Evidence:** practice/service.ts:61-83 can return []. carousel-runner.tsx:26/54 and budget-runner.tsx:20/39 read fields of undefined. bank-practice-runner.tsx:123 returns null.
- **Fix:** When there are no items, render EmptyState ("No questions here yet. Try another test.") with the back link, and never mount a runner.
- **Files:** app/student/practice/psychology/[test]/page.tsx · app/student/practice/[day]/[module]/page.tsx
- **IDs:** S11

**47. Some actions ignore failure: mock self-review ticks, interview "Skip", GD "move on"**
*States · interview/mock, conference/mock, interview/ai/[sessionId], gto/gd/[sessionId] · Group C*
- **Evidence:** mock-session.tsx:106 · interview-room.tsx:91-97 · gd-room.tsx:99-104.
- **Fix:** Wrap each call in safeAction, check result.ok, and show an inline error with retry ("Not saved, retry" for ticks).
- **Files:** components/practice/mock-session.tsx · components/interview/interview-room.tsx · components/discussion/gd-room.tsx
- **IDs:** S12

**48. Assessment save and submit messages appear at the top of a long form, out of sight**
*States · /student/assessments/[id] · Group C*
- **Evidence:** attempt-form.tsx:45-49 (message at the top), :56-74 (buttons at the bottom). "Draft saved." stays on screen after later edits.
- **Fix:** Show the status next to the buttons in an aria-live region. Clear it on the next edit. Scroll or focus errors into view. Do this together with item 4.
- **Files:** components/student/assessments/attempt-form.tsx
- **IDs:** S17

**49. Practice-task wording: wrong facts, two "Mock interviews", four names for GPE, developer words, unexplained acronyms**
*Copy · psychology, interview, gto/gpe, day pages · Group C*
- **Evidence:**
  - psychology/page.tsx:26 calls the tests "SSB screening" (screening is Day 1, per journey.ts:17, :101).
  - "Mock interview" names two different things: interview-start.tsx:18, interview/ai/page.tsx:12, interview/mock/page.tsx:9, :30.
  - GPE names: journey.ts:184, gpe/page.tsx:11, :22, gpe/results:12.
  - "bank" and "items": journey-final-summary.tsx:20, journey-progress-ring.tsx:19, journey.ts:215, practice-session.tsx:89, ssb-bank-test-session.tsx:110, psychology/page.tsx:34, bank-practice-runner.tsx:142.
  - IO and PIQ unexplained: journey.ts:194. "ten standard OLQs" at :214 conflicts with 15 elsewhere.
- **Fix:**
  - Psychology intro: "Four written tests from Day 2 of the SSB, timed like the real ones…".
  - Rename to "Timed AI interview" and "Written interview drill" on every surface.
  - Use "Group Planning Exercise (GPE)" and "GPE feedback".
  - Remove "bank" and "items"; use pictures, words, situations or questions. Change display strings only, never ids.
  - Expand OIR, IO and PIQ on first use, and check the OLQ count.
- **Files:** app/student/practice/psychology/page.tsx · components/interview/interview-start.tsx · app/student/practice/interview/ai/page.tsx · interview/mock/page.tsx · interview/page.tsx · gto/gpe/page.tsx · gto/gpe/results/[attemptId]/page.tsx · lib/practice/journey.ts · components/practice/journey-final-summary.tsx · journey-progress-ring.tsx · practice-session.tsx · ssb-bank-test-session.tsx · bank-practice-runner.tsx
- **IDs:** C5, C7, C9, C11, C14 (practice-task parts)

**50. A self-assessment checklist pulls the whole 22 KB journey catalogue into client JavaScript**
*Performance · day-5 self-assessment · Group C*
- **Evidence:** self-assessment-checklist.tsx:5 imports SELF_ASSESSMENT_TRAITS from journey.ts.
- **Fix:** Move the constant into lib/practice/self-assessment-traits.ts and re-export it from journey.ts.
- **Files:** components/student/self-assessment-checklist.tsx · lib/practice/journey.ts · lib/practice/self-assessment-traits.ts (new)
- **IDs:** P12 (journey part)

**51. Look-and-feel pass on practice-task pages: hand-made headers, 12px back links, three status styles, sans labels, pills**
*Visual / Mobile · psychology, [day], [day]/[module], interview, gto, lecturette, conference and results pages · Group C (after item 67)*
- **Evidence:**
  - Hand-made headers: psychology/page.tsx:24-26; gd/[sessionId]/page.tsx:25 (26px); ssb-bank-test-session.tsx:104, :158; practice-session.tsx:84, :134 (text-2xl/xl).
  - Back links as listed in M9 (36 instances).
  - StatusBadge on psychology/page.tsx:52-59 and interview/ai/page.tsx.
  - Hand-made uppercase labels: gpe-runner.tsx:107, lecturette-runner.tsx:85, :117, interview-room.tsx:55, briefing-view.tsx:16.
  - gto/page.tsx uses rounded-pill.
- **Fix:** Use PageHeader for page tops, item 67's BackLink, and StatusTag (with the new info tone). Replace hand-made labels with `.eyebrow`. Change pills to rounded-control. Do each file in one pass.
- **Files:** app/student/practice/psychology/page.tsx · psychology/[test]/page.tsx · psychology/results/[attemptId]/page.tsx · [day]/page.tsx · [day]/[module]/page.tsx · interview/page.tsx · interview/ai/page.tsx · interview/ai/[sessionId]/page.tsx · interview/mock/page.tsx · gto/page.tsx · gto/gd/page.tsx · gto/gd/[sessionId]/page.tsx · gto/gpe/page.tsx · gto/gpe/results/[attemptId]/page.tsx · lecturette/page.tsx · lecturette/results/[attemptId]/page.tsx · conference/mock/page.tsx · components/practice/ssb-bank-test-session.tsx · practice-session.tsx · mock-session.tsx · piq-interview.tsx · bank-practice-runner.tsx · gpe-runner.tsx · lecturette-runner.tsx · components/interview/interview-room.tsx · components/briefing/briefing-view.tsx
- **IDs:** V5, V10, V11, M9, V12, V16 (practice-task parts)

*Group D: Me, Progress, Plan, Sessions, Assessments*

**52. "What to do next" lives in four places with four different lists**
*Journey · /student/roadmap, /student/progress · Group D*
- **Evidence:** roadmap-view.tsx:39 (Your plan "Today" = roadmap.today) · progress/page.tsx:25-42 ("Next steps" = raw recommendations) · Home uses todaySteps.
- **Fix:** Have Your plan's "Today" render todaySteps (import only; item 13 owns today.ts), or rename it "Plan suggestions". Rename Progress's list "Suggestions" or link it to Home. Leave Practice's "Up next" as it is.
- **Files:** components/roadmap/roadmap-view.tsx · app/student/roadmap/page.tsx · app/student/progress/page.tsx
- **IDs:** J8

**53. Tabs and labels disagree with where you are: Me rows switch the tab to Practice, news pages have no active tab, onboarding step 3 is unlabelled**
*Journey / Visual · /student/me, assessments, diagnostic, news · Group D*
- **Evidence:**
  - layout.tsx:14 puts assessments and diagnostic under the Practice tab, while their eyebrows say Me: assessments/page.tsx:19, [id]/page.tsx:27, diagnostic/page.tsx:21, diagnostic/[id]/page.tsx:26.
  - layout.tsx:12-16 has no match for /student/news.
  - layout.tsx:37-39 search covers the library only.
  - diagnostic/page.tsx:20 "Step 2 of 2" (see item 71).
- **Fix:**
  - Move /student/assessments and /student/diagnostic into Me's match.
  - Use the eyebrow format "{Tab} · {Area}".
  - Add /student/news to Learn's match.
  - Keep "Search the library…" and clarify the Library description (item 56).
  - Label the starting-point check "Step 3 of 3 · Starting point" when it comes from onboarding.
- **Files:** app/student/layout.tsx · app/student/me/page.tsx · app/student/assessments/page.tsx · assessments/[id]/page.tsx · app/student/diagnostic/page.tsx · diagnostic/[id]/page.tsx
- **IDs:** J9, V12 (tab part), J14 (match part), C10 (nav part), J11 and C4 (diagnostic label)

**54. The starting-point check has four names; area labels say "evidence" and "your weakest area"**
*Copy · /student/me, diagnostic, roadmap, progress · Group D*
- **Evidence:**
  - compute.ts:97, :105, :110 · me/page.tsx:12 ("re-check once a week") vs the 4-week suggestion · diagnostic/page.tsx:9, :20-22.
  - readiness-profile.tsx:14 · roadmap-view.tsx:8 · compute.ts:61-65.
  - Also in compute.ts: "GTO days of the journey" (:26) and "Run a mock interview" (:99).
- **Fix:**
  - Use "Starting-point check" everywhere, including the metadata title.
  - Me note: "You can check again every few weeks."
  - One label, "Not enough practice yet", plus "Practise {name} a few times so we can see where you are."
  - Replace "weakest" with "{name} needs the most work right now".
  - Roadmap: "Go through Day 3 and Day 4 (GTO)", and use the item 49 interview name.
- **Files:** lib/server/roadmap/compute.ts · app/student/me/page.tsx · app/student/diagnostic/page.tsx · components/progress/readiness-profile.tsx · components/roadmap/roadmap-view.tsx
- **IDs:** C12, C13, C7 and C9 (plan parts)

**55. Look-and-feel pass on Me pages**
*Visual · profile, progress, roadmap, sessions, assessments, diagnostic · Group D (after item 67)*
- **Evidence:**
  - Hand-made headers: profile/page.tsx:14-15, assessments/[id]:27-28, diagnostic:20-22, sessions/[id]:35.
  - 18px h2s: progress-views.tsx:78, :84, :91, readiness-profile.tsx:22, :54, roadmap-view.tsx:43, :65, today-mission.tsx:12.
  - Hand-made labels: progress-views:45, roadmap-view:17, session-agenda:43, feedback-view:10, :31, diagnostic-comparison:35, diagnostic/[id]:37.
  - StatusBadge in readiness-profile and roadmap-view; a third Tag in assessment-tags.tsx:4.
  - Pills: roadmap-view.tsx:30, session-filter-tabs.
  - Back links: sessions/[id]:32, assessments/[id]:25, diagnostic/[id].
- **Fix:** PageHeader for page tops and PageSection for blocks, BackLink, StatusTag, `.eyebrow`, rounded-control.
- **Files:** app/student/profile/page.tsx · assessments/[id]/page.tsx · diagnostic/page.tsx · diagnostic/[id]/page.tsx · sessions/[id]/page.tsx · components/progress/progress-views.tsx · readiness-profile.tsx · components/roadmap/roadmap-view.tsx · today-mission.tsx · components/sessions/session-agenda.tsx · session-filter-tabs.tsx · components/assessments/feedback-view.tsx · assessment-tags.tsx · components/diagnostic/diagnostic-comparison.tsx
- **IDs:** V5, V10, V11, M9, V12, V16 (Me parts)

*Group E: Learn, Resources, Day 2, News*

**56. Learn has no "continue" course, the last lesson ends with nothing to do, and Library and Resources overlap**
*Journey / Copy · /student/learn, lessons, resources · Group E*
- **Evidence:**
  - learn/page.tsx:13-14, :23, :29-44.
  - complete-lesson.tsx:35, and [lessonId]/page.tsx:35 passes null on the last lesson.
  - resources-home-view.tsx:82.
  - downloads-view.tsx:50, :111 ("library" wording inside Resources).
- **Fix:**
  - Mark the most recently started unfinished course "Continue".
  - On the last lesson, show "Course done. Practise it" linking to the matching practice.
  - Give Courses, Library, Resources and News one distinct line each.
  - Change the downloads wording to "Resources".
- **Files:** app/student/learn/page.tsx · components/courses/complete-lesson.tsx · app/student/learn/[slug]/[lessonId]/page.tsx · components/student/resources/views/resources-home-view.tsx · downloads-view.tsx
- **IDs:** J18, C10

**57. The Day 2 library is a leftover of the old glass design**
*Visual · /student/resources/day-2(/[category]) · Group E*
- **Evidence:** day2-hero.tsx:22, :34 · day2-fullday-banner.tsx:38 · day2-journey.tsx:21, :41 · lib/day2/categories.ts:42-46 (per-test colours; the TAT orange #c2703d is close to the "do this first" orange) · day-2/page.tsx:28-48.
- **Fix:**
  - Rebuild the landing and category pages from PageHeader and PageSection.
  - Use the standard green primary link.
  - Drop the blob, the gradient line and the rise-in animation.
  - Map every category accent to the brand green, or remove it.

  Item 64 then deletes the --day2-* tokens.
- **Files:** components/student/day2/day2-hero.tsx · day2-journey.tsx · day2-fullday-banner.tsx · day2-category-hero.tsx · day2-beginner-path.tsx · day2-recently-viewed.tsx · day2-resource-card.tsx · day2-resource-list.tsx · day2-flip-card.tsx · lib/day2/categories.ts · app/student/resources/day-2/page.tsx · day-2/[category]/page.tsx
- **IDs:** V3

**58. Resources uses rainbow category colours (different for tag and icon), Title Case headings, a sidebar and off-scale radii**
*Visual / Copy · /student/resources and sub-pages · Group E*
- **Evidence:** resource-ui.tsx:24-40 · resources-home-view.tsx:154, :164-197 · resources-sidebar.tsx:27-88, :31, :55, :81 · resource-category-view.tsx:57 · reading-view.tsx:74 · downloads-view.tsx:72, :107.
- **Fix:**
  - Neutral CategoryTag; icons in brand green on surface-base. Delete TAG_TONE and CATEGORY_ICON_TONE.
  - Use PageSection with sentence-case headings.
  - Move the sidebar panels into a grey PageSection under the list.
  - Use rounded-control and rounded-card.
- **Files:** components/student/resources/resource-ui.tsx · resources-sidebar.tsx · views/resources-home-view.tsx · resource-category-view.tsx · resource-detail-view.tsx · downloads-view.tsx · reading-view.tsx · videos-view.tsx
- **IDs:** V4, C10 (Title Case)

**59. News art uses hard-coded indigo, an undefined colour token (blank poster on slow data), and a rose/indigo badge palette**
*Visual · /student/news/[id], resources/current-affairs, resources/videos · Group E*
- **Evidence:**
  - news-thumbnail.tsx:27-33, :92, :96 (9px text), :105.
  - video-player.tsx:27 uses `--academy-navy`, which is defined nowhere.
  - latest-news-panel.tsx:7-14 is live through news-browser.tsx:3.
  - news-ticker and dashboard-news are dead code.
- **Fix:**
  - Replace bg-(--academy-navy) with bg-ink.
  - Use a flat ink or ink-to-green wash, and 11px text.
  - Make NewsCategoryBadge neutral, and keep formatCheckedAt or move it into news-browser.
  - Only then delete the LatestNewsPanel export, news-ticker.tsx and dashboard-news.tsx.
- **Files:** components/student/news-thumbnail.tsx · components/student/resources/video-player.tsx · components/student/latest-news-panel.tsx · components/student/news-browser.tsx · components/student/news-ticker.tsx · components/dashboards/dashboard-news.tsx
- **IDs:** V13

**60. Look-and-feel pass on Learn, News, Library and AI Mentor**
*Visual / Mobile · learn, news, library, resources, mentor · Group E (after items 67 and 18)*
- **Evidence:**
  - Hand-made headers: learn/[slug]/page.tsx:23-24, news/[id]/page.tsx:72 (24px).
  - Back links in many styles: learn/[slug]:19, news/[id]:22, day-2/page.tsx:31-33, news-browser:92, resource views, library-view:82.
  - news/page.tsx:16 back label says "Dashboard".
  - StatusBadge on learn/[slug].
  - Radius and pills: news/[id]:79, content-tags, mentor-chat.
  - mentor-chat.tsx:25 toggle has no minimum height.
  - downloads-view.tsx:26 uses its own primary button style.
- **Fix:** PageHeader, BackLink (label "Learn"), StatusTag, rounded-control/card, min-h-11 on the toggle, and the item 18 primary size.
- **Files:** app/student/learn/[slug]/page.tsx · learn/[slug]/[lessonId]/page.tsx · app/student/news/page.tsx · news/[id]/page.tsx · components/student/news-browser.tsx · components/content/library-view.tsx · components/content/content-tags.tsx · components/ai-mentor/mentor-chat.tsx · components/student/resources/views/resource-category-view.tsx · resource-detail-view.tsx · downloads-view.tsx · videos-view.tsx · reading-view.tsx · app/student/resources/day-2/page.tsx
- **IDs:** V5, V7, V10, V11, M9, V16, M10 (mentor-chat), J14 (back label)

*Group F: AI feedback*

**61. Every practice autosave re-renders the whole page and layout on the server**
*Performance · [day]/[module] practice mode, /student/practice/interview · Group F*
- **Evidence:** lib/actions/practice.ts:10-14 · bank-practice-runner.tsx:35, :88-93.
- **Fix:** Call revalidatePath only when the save changes progress (sets `done`).
- **Files:** lib/actions/practice.ts
- **IDs:** P2

**62. Waiting screens poll with a full-page refresh every 2–2.5 seconds**
*Performance · interview/ai, gto/gd, mentor, results pages · Group F*
- **Evidence:** pending-refresh.tsx:10-18 has no in-flight guard, no pause when hidden and no backoff. Callers: interview-room.tsx:100, gd-room.tsx:105, mentor-chat.tsx:149.
- **Fix:** Wrap the refresh in useTransition and skip a tick while one is pending. Pause while the tab is hidden and refresh once when it comes back. Back off (×1.5, capped at 10 s).
- **Files:** components/practice/pending-refresh.tsx
- **IDs:** P3

**63. Look-and-feel pass on AI feedback**
*Visual · every feedback screen · Group F (after item 67)*
- **Evidence:** ai-feedback.tsx:74 has a hand-made uppercase label and uses StatusBadge.
- **Fix:** Use `.eyebrow` and StatusTag.
- **Files:** components/practice/ai-feedback.tsx
- **IDs:** V10, V12 (feedback part)

*Group G: Global styles, root layout, shared building blocks*

**64. Inside the student workspace, shadcn tokens, the button glow and the Day 2 colour still resolve to old indigo/grey values; the global error page uses retired tokens**
*Visual · all /student pages, error page · Group G (needs approval: tokens)*
- **Evidence:**
  - globals.css:105-122 are fixed at :root.
  - Checked live: --foreground #1c1c1e, --border #00000014, --shadow-glow-accent indigo, --day2-full #4a55e8.
  - globals.css:66, :96.
  - app/global-error.tsx hard-codes #F5F5F7, #1C1C1E and radius 14.
- **Fix:**
  - Re-declare --background, --foreground, --muted-foreground, --border, --input and --destructive in the .workspace-app/.site-public/.flow-page block, and set --shadow-glow-accent to none.
  - Restyle global-error to the §7.0 tokens.
  - After item 57, delete the --day2-* tokens and their Tailwind mappings.
- **Files:** app/globals.css · app/global-error.tsx
- **IDs:** V1, V3 (token part), S14 (global-error)

**65. Cards in the test flow have square corners**
*Visual · runners, mock sessions, PIQ, journey summary · Group G (needs approval)*
- **Evidence:** .glass-regular sets no radius (globals.css:223-229, :476-490). Elements listed in V6: mcq-test-runner.tsx:41, carousel-runner.tsx:101 and others.
- **Fix:** Add a default `border-radius: var(--radius-card)` inside `@layer base` (or with `:where()`), so Tailwind rounded-* classes still win. Don't add an unlayered rule; that is the §7.12 trap.
- **Files:** app/globals.css
- **IDs:** V6

**66. Browser tabs say "SSB Academy" while the app says "EliteCadet"**
*Visual / Copy · all routes · Group G*
- **Evidence:** app/layout.tsx:21-27 · workspace-footer.tsx:9 ("{role} workspace") · workspace-brand.tsx:19 (text-[10px]).
- **Fix:** After your brand decision, use the template "%s · EliteCadet" and update the description. Make the footer "© year EliteCadet"; this changes all roles. Raise the wordmark label to 11px or more.
- **Files:** app/layout.tsx · components/layout/workspace/workspace-footer.tsx · components/layout/workspace/workspace-brand.tsx
- **IDs:** V15, C16, V16 (wordmark size)

**67. Shared building blocks: BackLink, StatusTag info tone, PageHeader back prop**
*Visual / Mobile · enabler for items 42, 51, 55, 60, 63 · Group G (do first)*
- **Problem:** There is no shared back link (there are 36 hand-made 12px ones) and StatusTag has no "info" tone, so pages fall back to the academy StatusBadge.
- **Evidence:** M9/V11 lists · status-tag.tsx:25 · status-badge.tsx:19 · consent-panel.tsx uses StatusBadge.
- **Fix:**
  - Add components/ui/back-link.tsx (ChevronLeft, 14px, brand green, inline-flex min-h-11).
  - Add an optional `back` prop to PageHeader.
  - Add an "info" tone to StatusTag.
  - Switch ConsentPanel to StatusTag.
- **Files:** components/ui/back-link.tsx (new) · components/ui/page-header.tsx · components/ui/status-tag.tsx · components/consent/consent-panel.tsx
- **IDs:** V10, V11, M9

**68. An invisible full-screen blur(120px) layer animates forever on every page**
*Performance / Accessibility · all routes · Group G*
- **Evidence:** app/layout.tsx:37-38 · globals.css:622-635 · checked live: getAnimations() = ['ambient-drift'] under an opaque background.
- **Fix:** Delete the div, the .ambient-wash rule, the @keyframes and its reduced-motion references.
- **Files:** app/layout.tsx · app/globals.css
- **IDs:** M14, P6

**69. "Try again" gives no feedback while retrying**
*States · every page using RetryErrorState · Group G*
- **Evidence:** retry-error-state.tsx:8-11 · error-state.tsx.
- **Fix:** Wrap router.refresh() in useTransition and show "Trying again…" with the button disabled.
- **Files:** components/academy/shared/retry-error-state.tsx · components/ui/error-state.tsx
- **IDs:** S15

**70. A lighter shell: two unused font families on every page, and every role's icons in the student tab bar**
*Performance · all routes · Group G*
- **Evidence:**
  - app/layout.tsx:5-13 loads Geist and Geist Mono.
  - Checked live: 5 font preloads, 208 KB, about 52 KB of it unused.
  - globals.css:167-169, :684.
  - bottom-tabs.tsx:7 imports a 37-icon map (nav-icons.tsx).
- **Fix:** Remove Geist and Geist Mono, point --font-sans at Inter and --font-mono at IBM Plex Mono. Add a small tab-icon map for bottom-tabs.
- **Files:** app/layout.tsx · app/globals.css · components/ui/nav-icons.tsx · components/layout/workspace/bottom-tabs.tsx
- **IDs:** P5, P12 (shell part)

*Group A: Database, consent and safety*

**71. Onboarding step count is wrong, and onboarding has no error or loading screens**
*Journey / States · /onboarding/consent, /onboarding · Group A*
- **Evidence:** consent/page.tsx:22 has no step label, onboarding/page.tsx:22 says "Step 1 of 2", and diagnostic says "Step 2 of 2" (three screens). There is no app/onboarding/error.tsx or loading.tsx.
- **Fix:** Label the screens "Step 1 of 3 · Your age" and "Step 2 of 3 · Your goals" (the step-3 label is in item 53). Add error.tsx using RouteError, and loading.tsx. Sign-out is in item 1.
- **Files:** app/onboarding/consent/page.tsx · app/onboarding/page.tsx · app/onboarding/layout.tsx · app/onboarding/error.tsx (new) · app/onboarding/loading.tsx (new)
- **IDs:** J11, C4 (onboarding part), S14 (onboarding part)

**72. The Practice tab runs a platform-wide count of all problem submissions for numbers it never shows**
*Performance · /student/practice · Group A (needs approval: new RPC)*
- **Evidence:** 0046:175-205 problem_list · practice-centre.tsx:87, :271-273 use only status, key, number and prompt.
- **Fix:** Add a light per-student RPC and a service function (getMyProblemSummary). Group B switches the page to it in item 36. Skip the counter table.
- **Files:** supabase/migrations/0052_problem_list_perf.sql (new) · lib/server/problems/service.ts · types/problems.ts
- **IDs:** P4

**73. First paint of every student page waits on four layout reads, and preferences are read twice**
*Performance · all /student routes · Group A*
- **Evidence:** app/student/layout.tsx:20. getMyPreferences (preferences.ts:58) and getMyConsentStatus are not wrapped in cache(), so Home, roadmap, mentor and profile repeat the query.
- **Fix:** Wrap both in React cache(). Don't refactor the shared shell without a measurement.
- **Files:** lib/server/student/preferences.ts · lib/server/consent/service.ts
- **IDs:** P7

**74. The problem-set leaderboard counts guessing until right as a clean solve**
*Correctness and safety · problems, leaderboard · Group A (decision needed)*
- **Evidence:** 0046:165, :439-449 · problem_submit allows 30 tries a minute (:307).
- **Fix:** If you approve, rank on first-try solves in a new migration. 0046 is already committed (commit 7e46c6f), so don't edit it. The wording is in item 31.
- **Files:** supabase/migrations/0051_problem_set_fairness.sql (new)
- **IDs:** X8

**75. Fixing a wrong answer key doesn't rescore contest results or problem solves**
*Correctness and safety · contests, problems · Group A*
- **Evidence:** 0047:430, :200 · 0046:313, :317 · practice/service.ts:296-297, :391 (the bank editor lists the contest bank) · contest_sheet :344-345 then contradicts itself.
- **Fix:** For contests, compute correctness when reading (the same change as item 2). For problems, recompute in a trigger or when reading, in the new migration. Warn in the bank editor when a question has already been used.
- **Files:** supabase/migrations/0047_weekly_contest.sql · supabase/catchup/production_catchup_0005_0047.sql · supabase/migrations/0051_problem_set_fairness.sql · lib/server/practice/service.ts
- **IDs:** X9

**76. Timed-test answers can be read straight from the database during the test**
*Correctness and safety · timed tests · Group A (needs approval)*
- **Evidence:**
  - 0046:50-52 RLS lets signed-in users read correct_option_id.
  - practice/service.ts:20, :60-85.
  - Self-paced mode already sends answers to the browser.
- **Fix:** Revoke table SELECT and re-grant every column except correct_option_id. Move the admin editor to a security-definer function. Reveal self-paced answers one at a time through a security-definer function. The client change (bank-practice-runner fetching the answer on "Check") is a follow-up for Group C after this lands, and is not included here.
- **Files:** supabase/migrations/0050_practice_answer_privacy.sql (new) · lib/server/practice/service.ts · supabase/tests/workflow-check.sql
- **IDs:** X10

*Group H: Public pages*

**77. Landing page: "For Academics", an unverified "defence officers" claim, vague buttons; small login links**
*Copy / Mobile · /, /login · Group H*
- **Evidence:**
  - app/(public)/page.tsx:72-73, :100-109, :127.
  - login-form.tsx:125 ("Forgot password?" is 101×16) and :157 ("Sign up" is 50×17).
  - Checked live.
- **Fix:**
  - "For academies" / "Set up your academy".
  - "Get guidance from your academy's mentors…".
  - "Create a free student account".
  - Replace the "3 Roles" stat with something lasting, such as "Weekly OIR contest".
  - Make the login links inline-flex min-h-11.
- **Files:** app/(public)/page.tsx · components/auth/login-form.tsx
- **IDs:** C15, M10 (login part)

## 4. Fix groups for parallel agents

No file appears in more than one group. Where a group needs another group's work, it is listed as "depends on". That is an ordering link, not a shared file.

**Before starting:**
- The weekly-contest work (T121) is now committed (2d6bd92). Migration 0047 is not applied to any hosted database yet, so item 2 can still edit it in place.
- New migration numbers are pre-assigned so groups don't collide: 0048 consent, 0049 consent gate, 0050 answer privacy, 0051 problem-set fairness, 0052 problem-list performance (all Group A), and 0053 AI feedback retry (Group F).

**Group A — Database, consent and safety** · items 1, 2, 12, 23, 24, 26, 71, 72, 73, 74, 75, 76
- **Needs your approval** (AGENTS.md §19: auth and consent model, migrations and database contract, shared lib/server/users/service.ts, specs.md).
- **Files:** specs.md · supabase/migrations/0047_weekly_contest.sql · supabase/catchup/production_catchup_0005_0047.sql · supabase/tests/workflow-check.sql · supabase/migrations/0048–0052 (new) · scripts/content/generate_oir_contest.py · app/admin/users/page.tsx · app/admin/users/[id]/page.tsx · app/admin/practice/page.tsx · app/onboarding/consent/page.tsx · app/onboarding/layout.tsx · app/onboarding/page.tsx · app/onboarding/error.tsx (new) · app/onboarding/loading.tsx (new) · lib/i18n/messages.ts · components/auth/signup-form.tsx · lib/server/consent/service.ts · types/consent.ts · lib/server/meetings/service.ts · lib/server/users/service.ts · lib/server/practice/service.ts · lib/server/problems/service.ts · types/problems.ts · lib/server/student/preferences.ts
- **Order:**
  1. 2 + 75 (contest part), editing 0047 before it's applied.
  2. 1, after your consent decision.
  3. 24
  4. 23
  5. 12, together with B's item 11.
  6. 26
  7. 71
  8. 73
  9. 72, which unblocks B's item 36.
  10. 74 and 75 (problem part).
  11. 76, then hand the runner follow-up to Group C.

**Group B — Home, Practice centre, weekly contest, problem set** · items 6, 7, 8, 9, 11, 13, 14, 15, 18, 19, 25, 27–42
- **Light approval:** item 18 adds a button size to the design system.
- **Files:** app/student/page.tsx · app/student/practice/page.tsx · app/student/practice/contests/page.tsx · app/student/practice/problems/page.tsx · problems/[key]/page.tsx · problems/leaderboard/page.tsx · components/practice/practice-centre.tsx · components/student/student-home.tsx · components/ui/next-steps.tsx · components/ui/page-section.tsx · components/ui/button.tsx · components/ui/list-panel.tsx · components/layout/workspace/workspace-page-loading.tsx · components/contests/contest-home.tsx · contest-runner.tsx · contest-review.tsx · start-contest-button.tsx (new) · contest-clock.tsx (new) · components/problems/problem-set-view.tsx · problem-solver.tsx · problem-badges.tsx · leaderboard-opt-in.tsx · lib/student/today.ts · tests/unit/lib/student-today.test.ts · lib/server/dashboards/service.ts · types/dashboards.ts · lib/actions/contests.ts · lib/server/contests/service.ts · lib/contests/format.ts · lib/problems/catalog.ts
- **Order:**
  1. Contest runner: 6 → 7 → 8 → 39.
  2. Contest page: 9 → 19 → 25 → 30 → 31 → 37 → 40.
  3. Home: 13 → 14 → 15 → 11 (with A's item 12) → 28 → 29.
  4. Then 18 → 27 → 34 → 32 → 33 → 35.
  5. 36 (after A's item 72) → 38 → 41.
  6. 42 (after G's item 67).

**Group C — Practice tasks and test runners** · items 3, 4, 5, 17, 21, 22, 43–51
- **Files:** components/practice/bank-practice-runner.tsx · mcq-test-runner.tsx · carousel-runner.tsx · budget-runner.tsx · practice-session.tsx · ssb-bank-test-session.tsx · mock-session.tsx · lecturette-runner.tsx · gpe-runner.tsx · piq-interview.tsx · journey-final-summary.tsx · journey-progress-ring.tsx · components/diagnostic/diagnostic-runner.tsx · components/student/assessments/attempt-form.tsx · components/student/self-assessment-checklist.tsx · components/interview/interview-room.tsx · interview-start.tsx · components/discussion/gd-room.tsx · components/briefing/briefing-view.tsx · components/ui/time-announcer.tsx (new) · hooks/use-leave-page-guard.ts (new) · hooks/use-draft.ts (new) · lib/practice/journey.ts · lib/practice/self-assessment-traits.ts (new) · lib/practice/centre.ts · app/student/practice/[day]/page.tsx · [day]/[module]/page.tsx · psychology/page.tsx · psychology/[test]/page.tsx · psychology/results/[attemptId]/page.tsx · lecturette/page.tsx · lecturette/results/[attemptId]/page.tsx · gto/page.tsx · gto/gd/page.tsx · gto/gd/[sessionId]/page.tsx · gto/gpe/page.tsx · gto/gpe/results/[attemptId]/page.tsx · interview/page.tsx · interview/ai/page.tsx · interview/ai/[sessionId]/page.tsx · interview/mock/page.tsx · conference/mock/page.tsx
- **Order:** 3 → 5 → 17 → 4 → 48 → 21 → 22 → 46 → 47 → 43 → 44 → 45 → 49 → 50 → 51 (after G's item 67).

**Group D — Me, Progress, Plan, Sessions, Assessments** · items 16, 52, 53, 54, 55
- **Files:** app/student/layout.tsx · app/student/me/page.tsx · app/student/progress/page.tsx · app/student/roadmap/page.tsx · app/student/profile/page.tsx · app/student/sessions/page.tsx · sessions/[id]/page.tsx · app/student/assessments/page.tsx · assessments/[id]/page.tsx · app/student/diagnostic/page.tsx · diagnostic/[id]/page.tsx · components/roadmap/roadmap-view.tsx · today-mission.tsx · components/progress/progress-views.tsx · readiness-profile.tsx · components/sessions/session-agenda.tsx · session-filter-tabs.tsx · components/assessments/feedback-view.tsx · assessment-tags.tsx · components/diagnostic/diagnostic-comparison.tsx · lib/server/roadmap/compute.ts · lib/server/progress/service.ts
- **Order:** 16 → 53 → 52 (after B's item 13) → 54 → 55 (after G's item 67).

**Group E — Learn, Resources, Day 2, News** · items 56–60
- **Files:** app/student/learn/page.tsx · learn/[slug]/page.tsx · learn/[slug]/[lessonId]/page.tsx · components/courses/complete-lesson.tsx · app/student/news/page.tsx · news/[id]/page.tsx · components/student/news-thumbnail.tsx · news-browser.tsx · latest-news-panel.tsx · news-ticker.tsx · components/dashboards/dashboard-news.tsx · components/student/resources/video-player.tsx · resource-ui.tsx · resources-sidebar.tsx · views/resources-home-view.tsx · resource-category-view.tsx · resource-detail-view.tsx · downloads-view.tsx · reading-view.tsx · videos-view.tsx · components/student/day2/* (9 files) · lib/day2/categories.ts · app/student/resources/day-2/page.tsx · day-2/[category]/page.tsx · components/ai-mentor/mentor-chat.tsx · components/content/content-tags.tsx · components/content/library-view.tsx
- **Order:** 56 → 57 (then tell Group G so item 64 can delete the Day 2 tokens) → 58 → 59 → 60 (after G's item 67 and B's item 18).

**Group F — AI feedback recovery** · items 10, 61, 62, 63
- **Needs your approval:** new migration and database function.
- **Files:** components/practice/ai-feedback.tsx · components/practice/pending-refresh.tsx · lib/actions/practice.ts · lib/server/ai/feedback.ts · supabase/migrations/0053_ai_feedback_retry.sql (new)
- **Order:** 10 → 62 → 61 → 63 (after G's item 67).

**Group G — Global styles, root layout, shared building blocks** · items 20, 64–70
- **Needs your approval:** design tokens in app/globals.css and shared design-system components.
- **Files:** app/globals.css · app/layout.tsx · app/global-error.tsx · components/layout/workspace/workspace-footer.tsx · workspace-brand.tsx · bottom-tabs.tsx · components/ui/nav-icons.tsx · components/ui/filter-chip.tsx · components/ui/back-link.tsx (new) · components/ui/page-header.tsx · components/ui/status-tag.tsx · components/consent/consent-panel.tsx · components/academy/shared/retry-error-state.tsx · components/ui/error-state.tsx
- **Order:** 67 first (it unblocks the look-and-feel passes) → 20 → 69 → 68 → 70 → 65 → 66 (after your brand decision) → 64 (Day 2 token deletion after E's item 57).

**Group H — Public pages** · item 77
- **Files:** app/(public)/page.tsx · components/auth/login-form.tsx

## 5. Needs your decision

1. **Consent for minors with no academy** (item 1). Who records it: a super-admin queue, or must a minor join with an academy code or invite? specs.md:672 says no-academy students aren't part of the product yet, but :695 allows self-signup. What contact route should the waiting screen give?
2. **Students with no academy** (items 15–16). Should the Sessions tab be hidden or renamed for them?
3. **Brand name** (item 66). EliteCadet or SSB Academy? AGENTS.md still says SSB Academy.
4. **Contest name display** (item 25). Keep reusing the problem-set opt-in with clearer wording, or add a separate contest opt-in (needs a spec change and a migration)?
5. **Problem-set leaderboard rule** (item 74). Count only first-try solves, or keep "solved eventually"? specs.md §8a.4i currently allows the latter.
6. **Contest question supply** (item 26). How many weeks to seed before launch, and who writes the questions? Should a contest be created on any visit, or only when the first student starts?
7. **Home step wording** (item 28). "Today · 1 of 3" instead of "Step N"? NextSteps is shared by all four roles' Home pages, so record this in status.md as a §7.0 adjustment.
8. **Timed test after a reload** (item 4). Resume with the remaining time, or only offer "Submit what you wrote"?
9. **AI feedback retries** (item 10). How many student retries per attempt?
10. **Answer privacy for personal timed tests** (item 76). Lock it down now, which is a bigger change touching the admin editor and self-paced mode, or later?
11. **Learn tab** (item 56). Merge the Library and Resources entry points into one card?
12. **Landing page claim** (item 77). Can "experienced defence officers" be verified? If not, it should go (§8).

## 6. Unconfirmed findings

None. Every finding passed adversarial verification. Several had their severity or fix corrected by the verifier, and those corrections are reflected above.

## Appendix: dropped findings

None were refuted. Some parts of findings were narrowed during verification:
- S7: the "expired session shows the consent message" case only occurs on the unprotected preview.
- S15: the "expired session loops on Try again" part was refuted, because the proxy redirects to login.
- V7: the claim that budget-runner has two filled buttons was wrong.
- V13: latest-news-panel.tsx is still in use; only news-ticker and dashboard-news are dead code.

## Coverage

- **Checked live** (dev server, the reviewers' own tabs, at 375×812, 768×1024 and 1280×900):
  - Public pages: /, /signup, /login, /forgot-password, /reset-password, /accept-invite, /request-demo, /terms, /privacy.
  - Fixture preview: Practice centre (states new, mid and done; contest banner states), contest page (wait, start, done), contest run, contest review.
  - What was measured: overflow, touch-target size, contrast, focus rings, computed CSS states, font preloads and running animations.
  - No horizontal overflow was found on any page that rendered.
- **Code only:** every signed-in /student page (Home, Me, Progress, Plan, Day pages, banks, psychology/lecturette/GTO/interview runners, problem pages, Learn, Resources, News) and the consent pages. The hosted Supabase project is paused, so these redirect to login.
- **Screenshots:** you asked for desktop and 375px screenshots of every issue. That wasn't possible for signed-in pages. Browser-pane screenshots exist only for the contest run, ranking, Practice centre and /signup at 375px, plus the Practice centre at 1280px. None were saved as files. Evidence everywhere else is file:line.
- **Not done:**
  - No production build, so client JS sizes are estimates.
  - No unit tests run.
  - No real screen reader or low-end Android device.
  - No real database timings.
  - The hosted project's Postgres grants were not checked; item 2 assumes Supabase defaults.
  - Not reviewed: the AI worker prompts, database-stored notification text, lesson and article bodies, the Hindi path, the video room in depth, and mentor/academy/admin pages except where a student depends on them.
  - app/zz-practice-preview and docs/ were excluded as instructed.