# EliteCadet Platform Guide

How the platform is put together, who can access what, how the admin panel reaches the student website, and how to check that it all works.

- **Written:** 18 Dec 2026, from a read-only audit of the code and migrations in this repository.
- **Audience:** the owner (non-technical) and any engineer new to the project.
- **Evidence rule:** every statement comes from code or documents in the repo (file paths given). Anything that could not be confirmed from the repo is marked **UNVERIFIED**. Nothing in the live Supabase or Vercel dashboards was inspected.
- **Terms used once:** *RLS* (row-level security) = rules inside the database that decide which rows each signed-in person can read or write, even if the app code has a bug. *Server action* = a function the browser triggers that runs on the server. *Service-role key* = a Supabase master key that skips RLS; it must never reach a browser.

---

## 1. The platform in one page

EliteCadet is one Next.js web application with four workspaces for four roles, sitting on one Supabase database.

```text
 Browser
   |  page loads, form submits (server actions)
   v
 Vercel (Mumbai, bom1)  -- proxy.ts checks login + role on every request
   |  Next.js app: pages, server actions, 6 small HTTP endpoints
   |  talks to the database AS THE SIGNED-IN USER (RLS applies)
   v
 Supabase: Postgres (+RLS) + Auth + Storage bucket "materials"
   ^
   |  queue table ai_jobs
 AI worker (separate always-on Node process, worker/)  --> Claude API
 LiveKit Cloud (video meetings) <--> signed webhook --> Vercel
```

| Workspace | Path | Role | What it is for |
|---|---|---|---|
| Student | `/student` | `student` | Home (today's steps), Learn, Practice, Sessions, Me |
| Mentor | `/mentor` | `mentor` | Mentees, evaluations, sessions, own content |
| Academy | `/academy` | `academy_admin` | Own academy's students, mentors, batches, documents |
| Admin | `/admin` | `super_admin` | Platform-wide: users, academies, content, courses, practice banks, analytics |

There is **no separate REST API** for the product. Pages read data on the server and changes go through server actions. The only HTTP endpoints are the six listed in section 6.

Where the code lives: `app/<workspace>` (pages) · `lib/actions/*` (what buttons call) · `lib/server/*` (business rules and database access) · `lib/supabase/*` (database connections) · `supabase/migrations/*` (database structure, 45 files) · `worker/` (AI worker).

---

## 2. Who can access what

### 2.1 The four roles
Stored in one place: `profiles.role` (plus `academy_id` and `status`). Defined in `supabase/migrations/0001_init_auth.sql` and `0004_super_admin_role.sql`; permissions in `lib/server/permissions/rbac.ts`.

| Role | Can do | Cannot do |
|---|---|---|
| `super_admin` | Everything under `/admin`: users, academies, content, courses, practice banks, analytics | (no limits inside the platform) |
| `academy_admin` | Manage **their own academy only**: add/import students, invite mentors, batches, documents, academy settings | See any other academy |
| `mentor` | Own mentees, sessions, evaluations, own content | Platform content, other mentors' mentees |
| `student` | Own practice, progress, assigned content, sessions | Anyone else's data |

**There are no "delegated editor" or per-area admin roles.** A design for them existed briefly and was dropped before it was ever applied (`status.md`, 2026-10-07 entry). Today, anyone who needs to edit platform content must be a full super admin, which also gives them user and academy management. Scoped editors would need a new spec first.

### 2.2 How a request is checked
1. `proxy.ts` runs on almost every request. A public page with no login cookie is let through untouched.
2. Otherwise it verifies the login token, then **reads the person's profile row on every request** (so suspensions take effect at once).
3. Rules: no login on a protected path → `/login`; suspended person or suspended academy → signed out; wrong role for the path → `/forbidden`; a failed lookup → `/login?reason=account_unavailable` (an outage never shows "forbidden").
4. Path rules (`lib/auth/redirect.ts`): `/admin` = super admin · `/student` and `/onboarding` = student · `/mentor` = mentor · `/academy` = academy admin.
5. The admin layout checks the role again (`app/admin/layout.tsx`). Every admin action re-checks inside `lib/server/*` (a hand-crafted request cannot skip the page check).
6. Finally the database enforces RLS regardless of what the app does.

### 2.3 Academy isolation
An academy admin's academy comes from their own profile in the database, never from anything the browser sends (`current_admin_academy_id()`). Mentor and batch relationships require the same academy. Migration `0038_security_hardening.sql` also makes suspended accounts and academies fail these checks and clears batch memberships when someone's role or academy changes. This is checked by reading the code; it has **not been proven by running the tests here** (UNVERIFIED by execution; CI runs an RLS check, `supabase/tests/run-workflow-check.sh`).

### 2.4 Secrets
The master key (`SUPABASE_SERVICE_ROLE_KEY`) is used only in server files (`lib/supabase/admin.ts` throws if run in a browser). No browser-side file imports it. Browser-visible variables are only the Supabase URL, the public anon key and the site URL. `.env.local` and `.env.hosted.local` are git-ignored (confirmed). The AI key lives only on the worker host.

---

## 3. The admin panel, page by page

`/admin` has four tabs: **Home, People, Content, Analytics**. Library, Courses, Practice banks and Requests sit under Content (`lib/admin/sections.ts`).

| Page | What the super admin can do | Changes (tables) |
|---|---|---|
| Home `/admin` | See counts and "what waits on you" | read only |
| Users `/admin/users`, `/users/[id]` | Search; change role; suspend/reactivate; invite an independent mentor; move a person to an academy | `profiles`, `audit_log`, Supabase Auth |
| Academies `/admin/academies`, `/[id]` | Create/edit; suspend/reactivate; add or remove members by email | `academies`, `profiles`, `audit_log` |
| Library `/admin/content`, `/new`, `/[id]` | Create platform content; draft → published → archived; assign to academies or batches; attach a file | `contents`, `content_assignments`, Storage `materials`, `audit_log` |
| Requests `/admin/content-requests` | Quote, start, deliver, settle a mentor's content request | `content_requests`, `contents`, `audit_log` |
| Courses `/admin/courses`, `/[id]`, `/lessons/[id]` | Create courses, modules, lessons; review → approve → publish a lesson | `courses`, `course_modules`, `lessons`, `lesson_versions`, `audit_log` |
| Practice banks `/admin/practice`, `/[slug]` | Add, edit, hide/show, reorder questions in an existing bank; set a bank's timer | `practice_items`, `practice_banks.timing` |
| Analytics `/admin/analytics` | View 30/90/365-day analytics | read only |
| Notifications `/admin/notifications` | Read own notifications | read only |

**What the admin panel cannot do (common surprises):**
- Cannot **create or delete a practice bank** or an item (hide only), and cannot change which test uses which bank. That mapping is fixed in code (`lib/practice/journey.ts`, `lib/practice/activities.ts`).
- Cannot **send notifications**. They are created automatically by database triggers when things happen (a session is scheduled, an assessment is published, a batch member is added).
- Cannot **create a student**. A student must sign up, or be invited/imported by an academy admin. Super admin can invite only *independent mentors*.
- One super admin **cannot publish a lesson alone**: the author cannot approve their own lesson (`transition_lesson_version`). Keep **two** super-admin accounts.
- Practice edits are **not recorded in the audit log** (see 9).

---

## 4. How an admin change reaches the student website

**Mechanism:** the student pages read the database fresh on each page load. The code uses no long-lived caching (no `unstable_cache`, `revalidateTag`, `use cache` or `force-cache`; only the lecturette page is forced dynamic). Actions also call `revalidatePath` to refresh the admin's own view. So a change should show for a student on their **next page load**. **UNVERIFIED on the live Vercel deployment**: response headers have not been inspected.

| Admin change | Stored in | Student sees it in | Notes |
|---|---|---|---|
| Add/edit/hide a practice question | `practice_items` | Practice → Psychology/OIR etc. | **Live immediately**, no draft stage. Changes the real test size (section 5) |
| Change a bank timer | `practice_banks.timing` | Same | Immediate |
| Publish a course lesson | `lessons.published_version_id` | Learn | Visible only when the course is published **and** a lesson version is published (draft → review → approved → published; approver ≠ author) |
| Publish library content | `contents` + `content_assignments` | Library | Student sees it only if visibility is "everyone" or it is assigned to their academy/batch (`can_read_content`, `0008`) |
| Mentor content request delivered | mentor's own `contents` as a **draft** | Library, after the mentor publishes and assigns it | It is a commissioning flow, not an editorial approval. Fees are settled outside the app |
| Create academy / add member / invite mentor | `academies`, `profiles`, Auth | The person's own workspace | Suspending a person or academy blocks sign-in |
| Notifications | `notifications` (by database triggers) | Bell + `/student/notifications` | **No trigger fires when content or a lesson is published**, so students are not told about new material |

Minor refresh gaps (low risk because pages are dynamic): user/academy actions revalidate only admin paths, not the student's Home.

---

## 5. Practice banks: the part most likely to surprise you

- A **bank** is a list of questions (`practice_banks`); its items are in `practice_items` (key, position, prompt, options, correct option, guidance, `active`, `source`). A database trigger (`check_practice_item`) checks each item and assigns the next free position.
- **Timed psychology and OIR tests use every active item in the bank**, in position order. So adding 5 WAT words makes a 65-word test; the real test is 60. WAT gives 15 s per word (total grows); SRT and SDT have a fixed total time (30 and 15 min), so more items means less time each; OIR time is 45 s × item count.
- **Sampled banks** (random picks, so a bigger pool just adds variety): mock interview (8), conference (4), lecturette (4 chits by easy/medium/hard key prefix `lec-e-`/`lec-m-`/`lec-h-`), group discussion topics, group planning scenarios.
- **Sets:** migration `0045` created `wat-set-2`, `srt-set-2`, `tat-set-2`, `ppdt-set-2…6` plus 269 other items. **A student cannot pick a set yet** (task T118 is not built), so these banks are stored but unused. Editing them in admin has no student effect.
- **Seed vs admin edits:** content seeded by migrations (`0014`, `0042`–`0045`) and content added in admin both live in the same tables. `0045` uses "on conflict do nothing", so re-running it never overwrites admin edits or un-hides hidden items. Re-running `0014`/`0042`–`0044` fails with duplicate-key errors (noisy, not destructive). **Admin edits exist only in the database**: a database rebuilt from migrations will not have them. Back up before any rebuild.

---

## 6. API calls, services and background work

**HTTP endpoints (all six `route.ts` files):**

| Path | Who | Purpose |
|---|---|---|
| `GET /auth/callback` | public (email links) | Turn an email link into a session (open-redirect safe) |
| `POST /api/livekit/webhook` | LiveKit only (signature checked) | Record joins/leaves; close overdue meetings |
| `GET /files/[contentId]` | signed in and allowed to read the item | Redirect to a 5-minute signed download link |
| `GET /student/resources/downloads/[slug]` | student | Generated PDF |
| `GET /academy/resources/downloads/[slug]` | academy admin | Same PDF |
| `GET /dev-preview/[role]` | nobody in production | Demo logins; 404 unless not-production **and** `DEV_PREVIEW_ENABLED=true` |

**Server actions:** 24 files in `lib/actions/` plus `lib/auth/actions.ts`, grouped by role (auth, student, mentor, academy admin, super admin, cross-role). Each is a thin wrapper; the service in `lib/server/*` re-checks permission every time. Errors come back as plain-language results (unauthorized, validation error, not found, server error), never raw database text.

**Standard chain** (e.g. a student submits a practice answer): button → server action → service (checks role, validates) → insert as the signed-in user (RLS applies) → a duplicate retry returns the original row → page refreshes. AI feedback is queued by a database trigger, not by the web request.

**AI worker** (`worker/`, a separate process): polls the `ai_jobs` table every 3 s and wakes on a database notification; retries with backoff (3 attempts, then `dead`); a crashed job is re-claimed after 10 min. **If the worker is down, nothing is lost:** answers are saved, feedback shows "pending"/"unavailable", the interview falls back to the question bank, the group discussion to a neutral prompt, the briefing to "facts only". Jobs run when it returns. Daily caps limit cost (interviews 10, psychology evaluations 20, AI Mentor 30 per student).

**Other background work:** the daily AI-Mentor memory purge uses `pg_cron` **only if that extension is enabled** (otherwise it does not run). Meetings have no timer: overdue meetings are closed when the next LiveKit webhook arrives. Defence news is fetched from PIB with an 8-second timeout and a last-good-copy fallback.

**Environment variables** (names only; no values were read): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SITE_URL` / `NEXT_PUBLIC_SITE_URL`, `LIVEKIT_URL`/`LIVEKIT_API_KEY`/`LIVEKIT_API_SECRET`, `DEV_PREVIEW_ENABLED`/`DEV_PREVIEW_PASSWORD` (never in production); worker: `DATABASE_URL`, `ANTHROPIC_API_KEY`, `AI_*` tuning, `WORKER_*`, `POLL_INTERVAL_MS`. Undocumented in `.env.example`: `NEXT_PUBLIC_SITE_URL`, the whole worker set (see `worker/README.md`), `SUPABASE_DB_URL`.

---

## 7. Deployment and environments

| Item | Known | UNVERIFIED |
|---|---|---|
| Vercel | `vercel.json` pins region `bom1` (Mumbai) | whether Vercel is connected to GitHub, which branch deploys |
| Supabase | Runbook plans staging + production in Mumbai (`ap-south-1`); a hosted project id is named in `docs/MIGRATION_READINESS.md` | which project is live now; whether it is the Mumbai one |
| Worker | `worker/README.md` says Railway or Render, background process, no public port | whether it is deployed anywhere (`status.md`: hosts/keys are owner-blocked) |
| LiveKit | LiveKit Cloud; add `<site>/api/livekit/webhook` in its dashboard | dashboard configuration |
| Migrations | 45 files. Applied by pasting into the Supabase SQL Editor or `supabase db push`. **Pushing code does not change the database.** | **Production level.** Last evidence (2026-10-30): 0005–0027 applied; nothing records 0034–0044; 0045 is recorded as NOT applied |
| CI | `.github/workflows/ci.yml`: lint, types, unit + integration tests, build, a database job that applies all migrations to a scratch Postgres and runs the RLS check and worker tests. **No deploy step** | |
| Email | Sent by Supabase Auth via the SMTP set in the Supabase dashboard (`docs/email.md`) | SMTP configured? |

Before applying any migration to production, run the audit SQL in `docs/database-migrations.md` to learn the real level.

---

## 8. Procedures for people (step lists)

**Create the first super admin** (`docs/ops/production-runbook.md` §2; `supabase/snippets/grant_super_admin.sql`)
1. The person signs up at `/signup` with their own email and a password they choose.
2. In the Supabase dashboard open the SQL Editor, paste the snippet with their email, run it.
3. They sign out and back in and land on `/admin`.
4. Create **two** super admins (lessons need a second approver). To undo, run it with `'student'`.

**Add an independent mentor:** super admin → `/admin/users` → invite independent mentor → the mentor gets an email link and sets a password.
**Add an academy mentor:** academy admin → `/academy/mentors` → invite by email, add manually, or make a **shareable link** when email cannot be sent (one-time, about 1 hour).
**Add students:** academy admin → `/academy/students` (add one; existing students are attached, others invited) or import a CSV (`email,full_name`, up to 500 rows, with a preview step; see `docs/STUDENT_CSV_IMPORT.md`). Students under 18 pass through a guardian-consent step.
**Create an academy:** super admin → `/admin/academies`, then add the academy admin by email (or the person signs up as "I run an academy").
**Remove access:** super admin → `/admin/users/[id]` → suspend (blocked at the next request and sign-in banned; logged). Suspending an academy blocks all its members. Academy admin can remove a student from the academy (not delete). A pending mentor invite can be revoked. **There is no screen for permanently deleting an activated account** (UNVERIFIED): it is done in the Supabase Auth dashboard.

---

## 9. Gaps and risks, ranked

| # | Severity | Finding | What to decide or do |
|---|---|---|---|
| 1 | **HIGH** | **Sign-up is open to anyone.** `/signup` is public; the local config has `enable_signup = true`, email confirmation off, CAPTCHA off. Anyone can create a student account (reads "everyone" content, practice banks, published courses, and uses AI features, which cost money) or choose "I run an academy" and instantly get an empty academy-admin workspace. Isolated, but not "only people we choose". The **hosted** setting could not be checked | **Owner decision:** invite-only (turn off public sign-up) or approval/allow-list + email confirmation + CAPTCHA |
| 2 | MEDIUM | Super-admin power is all-or-nothing; no scoped content editors | Spec scoped editors if content staff are needed |
| 3 | MEDIUM | Suspended person's login token may still work against Supabase directly for up to ~1 hour (the app itself blocks them immediately). Partial; not every policy checked | Review; shorten token life if needed |
| 4 | LOW-MED | Password minimum in config is 6, no complexity rule; the app form requires 8 | Check the hosted setting |
| 5 | LOW | Practice-bank edits are **not audit-logged** (only `created_by`/`updated_by`) | Add logging (engineer) |
| 6 | LOW | No notifications when content or lessons publish | Optional product feature |
| 7 | LOW | `/dev-preview` exists in production code (guarded) | Ensure `DEV_PREVIEW_ENABLED` is never set on a hosted environment |
| 8 | LOW | Runbook says academy admins can suspend students; the code does not allow it | Fix the doc or the feature |
| 9 | INFO | No error tracking (Sentry etc.), no `/health` route | Add before launch |

---

## 10. Checklist: confirm it all works

Use a **test academy**, a test mentor and a test student, in separate browser profiles.

**A. Access (the "only people we choose" goal)**
1. Signed out, open `/admin`, `/student`, `/academy`: each sends you to login.
2. As a student, open `/admin` and `/mentor`: you land on `/forbidden`.
3. As an academy admin of academy A, try to reach a student of academy B (change an id in the address): refused.
4. Suspend the test student in `/admin/users/[id]`: their next page load signs them out; sign-in fails.
5. **Open sign-up test:** in a private window, create a brand-new account at `/signup`. If it works, finding #1 is real on the hosted site.
6. Run `supabase/snippets/audit_self_granted_roles.sql` in production: it must list only people you expect.

**B. Admin to student flows** (full click steps)
1. *Practice:* `/admin/practice` → WAT → add a distinctive word. Student `/student/practice/psychology`: WAT count goes 60 → 61 on reload; start the test and see the word. Hide it: the count drops back. Change the SRT timer: the student page shows the new time.
2. *Lesson:* `/admin/courses` → add module and lesson → send for review → a **second** super admin approves and publishes → course published → student `/student/learn` shows it.
3. *Library:* `/admin/content/new` → publish → assign to a batch → a student in the batch sees it in `/student/library`; a student outside does not.
4. *Content request:* mentor submits → admin quotes → mentor accepts → admin starts and delivers → it appears in the mentor's content as a **draft** → mentor publishes and assigns → student sees it.
5. *Notification:* mentor schedules a session for a batch → student bell shows it.
6. *User/academy:* create academy → invite mentor → add a student who has signed up → they land in `/student`; suspend the academy → they cannot sign in.
7. *Audit:* after a role change, `/admin/users/[id]` shows a history entry; a practice edit leaves none (known gap).

**C. Needs an engineer**
- Check response headers on the live site for CDN/browser caching of student pages.
- Learn the production migration level (audit SQL), then apply 0034–0045 in order.
- Run the RLS tests (`supabase/tests/run-workflow-check.sh`) and the Playwright end-to-end suite against a test project.
- Confirm hosted Supabase settings: sign-up, confirmations, CAPTCHA, SMTP, redirect allow-list, JWT expiry, password rules, backups.
- Confirm the worker is deployed, its key set, and `dead` jobs are watched.

---

## 11. What will confuse a newcomer (and the tidy-up)

1. **Which document wins:** `AGENTS.md` (how to build) → `specs.md` (what to build) → `task.md` (order) → `status.md` (report). `CLAUDE.md` only points to AGENTS.md. `status.md` is a 2,651-line **log with newest entries at the bottom** and out-of-date headers: read the end of it, not the top.
2. **Duplicate history/design files:** `status.md` and `docs/DEVELOPMENT_LOG.md`; `DESIGN.md` and `UI design.md`. AGENTS.md §7.0 (green, top tabs, no sidebar) overrides §7.1–7.14 (indigo glass, sidebar).
3. **Names:** the product is **EliteCadet**, but `package.json` says `ssb-academy`, page titles say "SSB Academy", the worker is `ssb-ai-worker`, and the README links point at the `gaurav-vv` repo. The "SSB Path" sidebar label noted in the demo script is not in the code.
4. **Migration docs have drifted** (`docs/RUNNING_GUIDE.md`, `docs/ops/production-runbook.md`, `docs/database-migrations.md` cite old numbers or file names; the repo's catch-up file covers 0005–0044). Trust the files in `supabase/migrations/`.
5. **`lib/api` is not the API.** AGENTS.md describes a single typed client; real data access is `lib/server/*` and `lib/actions/*`.
6. **`proxy.ts` replaced `middleware.ts`** in Next 16; some docs and tests still say "middleware".
7. **`lib/mock/day2-resources.ts`** is a hand-verified list of real external links despite its folder name.
8. Several design docs and the runbook describe a "delegated editors" idea that was never built.

**Suggested cleanup (nothing done yet):** add a one-page `docs/README.md` index pointing to this guide; mark old status headers as a log; fix the migration doc numbers; rename the visible "SSB Academy" strings; decide on sign-up (finding #1).

---

## 12. Decisions needed from the owner

1. **Who may sign up?** Invite-only, or open with approval/CAPTCHA/email confirmation. This is the biggest gap against "only those we want to share with".
2. **Do you need scoped content editors** (people who edit content but cannot manage users)? Currently impossible.
3. **Which Supabase project and Vercel project are live?** Needed to verify migrations and settings (section 7).
4. Keep `status.md` as a log, or start a short "current state" file?
