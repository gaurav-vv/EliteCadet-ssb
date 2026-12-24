# EliteCadet Codebase Map (folder by folder)

Companion to `docs/PLATFORM_GUIDE.md` (which explains *how it behaves*). This file explains *where everything is*.
Written 19 Dec 2026 from the actual file tree. File counts are exact at that date.

**Reading order for a new person:** 1) `README.md` → 2) `docs/PLATFORM_GUIDE.md` → 3) this file → 4) `AGENTS.md` (rules) → 5) the end of `status.md` (latest log).

**Rule of thumb for finding code:**
`app/<workspace>/...` = the **page** you see → `components/<area>/` = the **pieces** it is built from → `lib/actions/<feature>.ts` = what its **buttons call** → `lib/server/<feature>/` = the **rules and database access** → `supabase/migrations/` = the **database shape**.

---

## Top level

| Path | What it is |
|---|---|
| `AGENTS.md` | Engineering rules (highest authority for *how* to build) |
| `specs.md` | What the product must do |
| `task.md` | Work list with acceptance criteria |
| `status.md` | Running log of what happened (newest entries at the **bottom**; older headers are stale) |
| `CLAUDE.md` | One line pointing to AGENTS.md |
| `DESIGN.md`, `UI design.md` | Older design reference; AGENTS.md §7.0 overrides them |
| `README.md` | Intro (its repo links still point at gaurav-vv) |
| `proxy.ts` | **The gatekeeper**: runs on every request; checks login and role (Next 16's replacement for middleware) |
| `next.config.ts`, `vercel.json` | Build settings; `vercel.json` pins the server region to Mumbai (`bom1`) |
| `package.json` | Dependencies and scripts (`dev`, `build`, `lint`, `typecheck`, `test:unit`, `test:integration`, `test:e2e`) |
| `components.json` | shadcn/ui settings |
| `eslint.config.mjs`, `tsconfig.json`, `postcss.config.mjs`, `vitest.config.ts`, `playwright.config.ts` | Tooling settings |
| `session_ref.png`, `tsconfig.tsbuildinfo`, `test-results/` | Stray/generated files (candidates for cleanup or `.gitignore`) |
| `.env.local`, `.env.hosted.local` | Local secrets (git-ignored; never share or commit) |

---

## `app/` — pages and routes (167 files)

Next.js App Router: each folder is a URL; `page.tsx` is the screen, `layout.tsx` the frame around it, `loading.tsx`/`error.tsx` the waiting and failure states.

| Folder | URL | Who | Main screens |
|---|---|---|---|
| `(public)/` | `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/accept-invite`, `/request-demo`, `/privacy`, `/terms` | everyone | Sign-in, sign-up, invites, demo request, legal |
| `student/` | `/student/...` | student | `learn` (courses, lessons), `practice` (psychology, interview, GTO, lecturette, conference, day modules), `library`, `sessions` (+ live `room`), `assessments`, `diagnostic`, `progress`, `roadmap`, `resources`, `news`, `notifications`, `mentor` (AI Mentor), `me`, `profile` |
| `mentor/` | `/mentor/...` | mentor | `mentees` (+ their attempts, interviews, discussions), `evaluations`, `assessments`, `sessions` (+ briefing, availability, room), `content` (+ requests, templates), `library`, `questions`, `profile`, `notifications` |
| `academy/` | `/academy/...` | academy admin | `students`, `mentors`, `batches`, `sessions`, `assessments`, `documents`, `library`, `performance`, `reports`, `resources`, `settings`, `notifications` |
| `admin/` | `/admin/...` | super admin | `users`, `academies`, `content`, `content-requests`, `courses` (+ lessons), `practice` (banks), `analytics`, `notifications` |
| `onboarding/` | `/onboarding`, `/onboarding/consent` | new student | First-run questions; guardian consent for under-18s |
| `api/livekit/webhook/` | `POST /api/livekit/webhook` | LiveKit only | Records meeting joins/leaves |
| `auth/callback/` | `/auth/callback` | email links | Turns an email link into a login |
| `files/[contentId]/` | `/files/<id>` | signed-in readers | Redirects to a short-lived download link |
| `dev-preview/` | `/dev-preview/<role>` | developers only | Demo logins; disabled in production |
| `forbidden/`, `not-found.tsx`, `global-error.tsx` | | everyone | Access-denied, 404, crash screens |
| `layout.tsx`, `globals.css`, `icon.png`, `favicon.ico` | | | Site frame, all styling tokens, icons |

---

## `components/` — reusable screen pieces (219 files)

| Folder | Files | Used for |
|---|---|---|
| `ui/` | 29 | Base building blocks (buttons, cards, `PageSection`, inputs, dialogs, tags). Change a look here and it changes everywhere |
| `layout/` | 14 | The shared signed-in frame (`workspace/`): top tabs, header, mobile bottom bar, account menu, public header/footer |
| `student/` | 34 | Student Home, today's steps, journey/roadmap tiles, student-specific cards |
| `academy/` | 38 | Academy dashboards, student/mentor/batch tables, CSV import, invites, documents |
| `practice/` | 20 | Test runners: timed word/situation/picture tests, OIR tests, interview and GTO screens |
| `admin/` | 16 | Admin forms: user table, academy forms, practice bank editor, course/lesson editors |
| `mentor/` | 10 | Mentee views, evaluation forms, content forms |
| `meetings/` | 11 | Live video room (LiveKit): pre-join, controls, chat |
| `progress/` | 7 | Progress charts and readiness displays |
| `courses/`, `content/`, `assessments/`, `sessions/`, `roadmap/` | 5,4,2,2,2 | Lesson viewer, library items, assessments, session cards, roadmap |
| `auth/`, `consent/`, `public/` | 5,2,2 | Login/signup forms, guardian consent, landing-page sections |
| `ai-mentor/`, `interview/`, `discussion/`, `briefing/`, `diagnostic/` | 3,2,2,2,2 | AI Mentor chat, AI interview, group-discussion room, pre-session briefing, diagnostic test |
| `notifications/`, `dashboards/`, `shared/` | 2,1,2 | Bell and list, dashboard helpers, small shared bits |

---

## `lib/` — the logic (147 files)

| Folder | What it does |
|---|---|
| `lib/actions/` (23 files) | **Server actions**: one file per feature (`practice.ts`, `users.ts`, `academies.ts`, `courses.ts`, `content.ts`, `meetings.ts`, `sessions.ts`...). What a button calls. Thin wrappers; they hand off to `lib/server` |
| `lib/server/` (24 areas) | **The real rules and database access**, one folder per feature: `auth` (guards), `permissions` (role table), `users`, `academies`, `academy-people`, `content`, `courses`, `practice`, `assessments`, `sessions`, `meetings`, `ai`, `ai-mentor`, `briefing`, `diagnostic`, `progress`, `readiness`, `roadmap`, `dashboards`, `analytics`, `notifications`, `consent`, `demo-requests`, `student`. Every call re-checks who is asking |
| `lib/supabase/` | The four database connections: browser, server (as the signed-in user), service-role (master key, server-only), and token verification; plus the proxy's session refresh |
| `lib/auth/` | Login helpers, role-to-path redirects, sign-out, dev-preview account logic |
| `lib/practice/` | Practice configuration: `config.ts` (timings), `journey.ts` (which test uses which bank, **fixed in code**), `activities.ts`, `lecturette.ts`, `gto.ts`, `discussion.ts`, `piq-questions.ts`, `mock-questions.ts` |
| `lib/student/`, `lib/mentor/`, `lib/academy/`, `lib/admin/` | Per-workspace view logic: "today's steps" (`today.ts`), nav sections (`sections.ts`), dashboard shaping |
| `lib/navigation/workspace.ts` | The **top tabs for each role** (`VISIBLE_TABS`, max 5) |
| `lib/content/resources/` | Student reading articles (about 3,600 lines of text **in code**, not editable in admin) |
| `lib/api/` | Not a general API. Holds the browser sign-in calls, static resources, batch helper, and defence news (PIB) |
| `lib/i18n/messages.ts` | UI text strings |
| `lib/pdf/`, `lib/csv/`, `lib/resources/` | Generated resource PDFs, CSV student import parser, download responses |
| `lib/courses/`, `lib/meetings/`, `lib/day2/`, `lib/mock/` | Course helpers, meeting room logic, Day-2 resource list (`lib/mock/day2-resources.ts` is real curated links despite its name) |
| `lib/utils/` | Date formatting, `safe-action.ts` (error wrapper) |
| `lib/flash.ts` | One-time "success" messages |

---

## `types/` (29 files)
TypeScript shapes for each feature (`auth.ts`, `practice.ts`, `courses.ts`, `sessions.ts`, `ai.ts`...). The contract between database, services and screens. Change a shape here and the compiler shows everything affected.

## `hooks/` (2 files)
`use-countdown.ts` (timers in tests), `use-url-filters.ts` (filters kept in the web address).

---

## `supabase/` — the database (57 files)

| Path | What it is |
|---|---|
| `migrations/0001…0045` | **The database's history and the source of truth for its shape.** Apply in order. `0014` creates practice, `0034` courses, `0037` AI-Mentor memory, `0038` security hardening, `0040` file storage, `0045` the EliteCadet content |
| `catchup/production_catchup_0005_0044.sql` (+ `build.sh`) | One combined file for a database stuck at 0004 (stops at 0044) |
| `snippets/grant_super_admin.sql` | Make a person a super admin (run in the Supabase SQL Editor) |
| `snippets/audit_self_granted_roles.sql` | Lists staff/super-admin accounts that did not come from a trusted grant |
| `tests/` | `run-workflow-check.sh` + SQL that checks the row-level security rules |
| `config.toml` | **Local** Supabase settings only (sign-up, passwords, token life). Hosted settings live in the Supabase dashboard |

## `worker/` — the AI worker (36 files)
A separate small program that reads queued AI jobs, calls Claude, and saves feedback. `src/main.ts` (loop), `queue.ts` (claiming jobs), `process.ts` and `engine/` (building and checking the AI reply), `rubrics/` (what feedback must contain), `config.ts` (settings), `pricing.ts` (cost tracking). Has its own `package.json` and `README.md`. It must run on its own host; it is **not** part of the website deploy.

## `tests/` (151 files) and `scripts/` (4 files)
- `tests/unit/` fast checks of logic and components · `integration/` several parts together (sign-in callback, test runners, meeting join) · `e2e/` full browser flows (Playwright; most need a local Supabase) · `performance/` speed checks · `TEST_CASES.md` the written test plan.
- `scripts/dev-local.mjs` starts the local stack · `scripts/local-demo/` creates demo accounts and seed data · `scripts/livekit/` local video server config.

## `public/` (44 files)
Images and logos served as-is (`academy/` photos, `images/`, `brand file.svg`). Starter template files (`next.svg`, `vercel.svg`, `globe.svg`, `window.svg`) are unused leftovers.

## `docs/` (126 files)
| Doc | Use |
|---|---|
| `PLATFORM_GUIDE.md` | How it all behaves, access, admin sync, checklists |
| `CODEBASE_MAP.md` | This file |
| `RUNNING_GUIDE.md` | Run it locally and set up hosting (some migration numbers are stale) |
| `database-migrations.md`, `MIGRATION_READINESS.md` | Applying migrations; production audit as of 30 Oct |
| `ops/` | Production runbook (launch checklist, first super admin, backups) |
| `email.md`, `live-meetings.md`, `STUDENT_CSV_IMPORT.md` | One feature each |
| `PERFORMANCE*.md`, `STAGING_PERFORMANCE_PLAN.md` | Speed work |
| `day2-*.json/.md` | Day-2 resource research and curated catalogue |
| `content-sets/` | **New, uncommitted:** 20-set PDFs (WAT, SRT, TAT, PPDT) and 13 processed PPDT pictures with licence records |
| `ssb-library-stage1-research-report.md` | SSB source research (Stage 1) |
| `phase2-demo-scripts.md` | Demo video scripts (uncommitted) |
| `DEVELOPMENT_LOG.md` | Older parallel history (duplicates `status.md`) |
| `screenshots/` | Images used in docs |

---

## Where do I change...?

| I want to change... | Go to |
|---|---|
| A word on a screen | the page in `app/...`, or `lib/i18n/messages.ts` |
| The tabs a role sees | `lib/navigation/workspace.ts` |
| How a screen looks | `components/<area>/` or `components/ui/`; colours and tokens in `app/globals.css` |
| What a button does | `lib/actions/<feature>.ts`, then `lib/server/<feature>/` |
| Who is allowed to do something | `lib/server/permissions/rbac.ts` and the service's check; the database rule in a migration; the path gate in `lib/auth/redirect.ts` |
| Test word lists, questions, timers | Admin → Practice banks (data); timings in `lib/practice/config.ts` (code) |
| Which test uses which bank | `lib/practice/journey.ts` (code only, not admin) |
| The database shape | Add a **new** numbered file in `supabase/migrations/` (never edit an applied one) |
| AI behaviour | `worker/src/rubrics/` and `engine/` (separate deploy) |

---

## Housekeeping candidates (nothing done yet)
- Unused starter images in `public/`; stray `session_ref.png`, `test-results/`, `tsconfig.tsbuildinfo` (check `.gitignore`).
- Two history files (`status.md`, `docs/DEVELOPMENT_LOG.md`) and two design files (`DESIGN.md`, `UI design.md`).
- Visible names "SSB Academy" in `package.json`, page titles and the worker vs the brand "EliteCadet".
- Docs citing old migration numbers (`RUNNING_GUIDE.md`, runbook, `database-migrations.md`).
