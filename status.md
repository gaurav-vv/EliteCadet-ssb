# status.md — SSB Academy Web Platform State Snapshot

**Type:** Current project state. Reporting only — never a source of requirements.
**Question this file answers:** *If I open this project today, what is the exact state?*
**Last updated:** 2026-10-07 (T080 Phase 1: auth, users, roles, RBAC and the Super Admin workspace,
on `feat/admin-access-foundation`; see §13a)
**Last updated:** 2026-09-24 (test suite split into unit / integration / e2e layers, new tests
added, CI workflow added on `chore/test-structure-audit`; see §13a)
**Last updated:** 2026-09-23 (Day 2 Resources visual/text refinement, round 3; includes the latest `origin/main` changes merged into this branch)

---

## 0. Evidence Basis (read this first)

T001 (repository inspection) has run. The repository now exists: a Next.js/TypeScript/Tailwind
scaffold generated with `create-next-app`, installed, built and committed to git. Statements below
about the scaffold are `VERIFIED` by direct inspection (`npm install`, `npm run lint`, `npm run build`
all run clean). Everything under Phase 1 onward remains `UNVERIFIED` — no feature code has been
written yet.

Status vocabulary used throughout: `VERIFIED` · `UNVERIFIED` · `PARTIAL` · `BROKEN` · `BLOCKED` ·
`DEFERRED`.

---

## 1. Current State

| Field | Value |
|---|---|
| Stage | Foundation (T001–T005) + public shell/landing (T010/T011) + full Student (T020, T030–T038 except T034/T035, **+ T039 5-Day SSB Practice Journey**) + full Mentor (T021, T040–T045) + full Academy (T022, T050–T055) experiences + **real Supabase authentication and role-based access (T013/T014)** complete |
| Current focus | Web platform MVP — auth is real now, Practice now covers the full 5-day journey. Only AI feedback (T034/T035) and Phase 6 audits remain |
| Documentation | `VERIFIED` — all four files rewritten and reconciled 2026-09-16; re-sequenced 2026-09-18; `specs.md` un-deferred the 5-Day journey 2026-09-20 |
| Codebase | `VERIFIED` — Next.js scaffold + Glass Capsule tokens + capsule primitives + shadcn/ui base UI system + public site + full Student (incl. the 5-Day Practice Journey), Mentor and Academy experiences + Supabase auth, committed to git (`.env.local` holds real project credentials, gitignored, not committed) |
| Build | `VERIFIED` — `npm run build`, `npm run lint`, `npx tsc --noEmit` all succeed (Next.js 16.3.5, Turbopack). Middleware redirect behavior smoke-tested with curl (unauthenticated → `/login`, confirmed for `/student`, `/mentor`, `/academy`, `/onboarding`). T039's full journey walkthrough smoke-tested end-to-end via Playwright against a production build (see §13a, 2026-09-20) |
| Tests | `PARTIAL` — unit / integration / e2e layers, all passing locally (84 Vitest + 9 Playwright cases; see `tests/TEST_CASES.md`). CI workflow added but not yet run on GitHub — needs push + Supabase secrets (T066). Real signup/login has not been click-tested in a browser by a human this session; T039's full journey walkthrough was separately smoke-tested end-to-end via Playwright against a production build (see §13a, 2026-09-20) — neither substitutes for the user's own click-through |
| Next action | Resolve B3 (AI provider) to unblock T034/T035 — the only remaining MVP feature gap. Then finish Phase 6 quality/security audits (T060–T066 — T066's test suite is in progress: Vitest + Playwright installed and passing, not yet wired into CI), which must also close the mock-data gap under T014 (see Technical Debt) |

Core loop being built:

```text
Onboard → Practice → AI Feedback → Improve → Practice Again
```

---

## 2. Documentation State — `VERIFIED`

| File | State | Notes |
|---|---|---|
| `AGENTS.md` | Rewritten | Glass Capsule design system added as §7 (mandatory); regression-prevention rules added; `CLAUDE.md` retired |
| `specs.md` | Rewritten | Scope contradictions resolved; acceptance criteria added per feature; non-SSB (media player / rooms) requirements excluded |
| `task.md` | Rewritten | Every task now carries priority, dependencies, requirements, acceptance criteria and tests |
| `status.md` | Rewritten | This file; all implementation claims marked `UNVERIFIED` |
| `CLAUDE.md` | **Retired** | No longer authoritative. Reduce to a pointer to `AGENTS.md`, or delete |

---

## 3. Architecture State

| Area | State |
|---|---|
| Project structure | `VERIFIED` — App Router scaffold (`app/`, `public/`), no `src/` dir, matches `AGENTS.md` §5 target (subdirectories not yet created) |
| Installed versions | `VERIFIED` — Next.js 16.3.5, React 19.2.8, TypeScript 5.9.3, Tailwind CSS 4.3.3, ESLint 9.x, eslint-config-next 16.3.5 |
| Routing | `VERIFIED` — App Router default (`/`, `/_not-found`); no product routes yet |
| Design tokens | `VERIFIED` — `app/globals.css`: navy scale, bg/text, semantic status colors, glass opacity/blur/border, two shadow levels, capsule radii, motion duration/easing + reduced-motion override; spacing intentionally reuses Tailwind's default scale (no second system) |
| Capsule primitive components | `VERIFIED` — `components/ui/capsule.tsx`: `CapsulePrimary`/`CapsuleSecondary`/`CapsuleSmall`, all 8 states, keyboard focus, responsive at 320/768px (see Decisions Register for a cascade-layer bug found and fixed) |
| Base UI system | `VERIFIED` — shadcn/ui (Radix + Nova preset) installed: button, input, select, dialog, tabs, badge, table, alert, label, textarea, separator, skeleton; all remapped from shadcn's default neutral palette onto the navy design tokens (see Decisions Register). Custom `EmptyState`/`ErrorState`/`LoadingState` in `components/ui/` cover `AGENTS.md` §12. Typography scale uses Tailwind's default `text-*` scale (no second system, same precedent as spacing) |
| API client layer | `VERIFIED` — `lib/api/*` (read paths) + `lib/actions/*` (Server Action mutations) per domain; see §4/§5 below |
| Authentication | `VERIFIED` — real Supabase Auth: `lib/api/auth.ts` (signUp/logIn/password reset), `lib/auth/actions.ts` (logout), `lib/auth/session.ts` (server-side current-user helper). No email confirmation required (dashboard setting, by decision) |
| Authorization / academy isolation | `PARTIAL` — role-based route access is `VERIFIED` (middleware + RLS on `profiles`/`academies`); per-academy data isolation for students/mentees/batches is `UNVERIFIED` — that data is still mock, not real Postgres (Technical Debt) |
| AI feedback integration | `UNVERIFIED` + `BLOCKED` (provider undecided, B3) |
| Backend / database | `PARTIAL` — Supabase Postgres is live for auth (`profiles`, `academies` — migration `supabase/migrations/0001_init_auth.sql`, must be run in the Supabase SQL Editor); every other domain (students, batches, mentees, evaluations, sessions, resources, practice) is still mock/in-memory |
| Storage | `UNVERIFIED` + `BLOCKED` |
| Testing infrastructure | `PARTIAL` — Vitest + React Testing Library (unit/component) and Playwright (e2e) installed and passing (`npm test`, `npm run test:e2e`); not yet wired into CI. See `tests/TEST_CASES.md` |
| Lint | `VERIFIED` — `npm run lint` passes clean |
| Build | `VERIFIED` — `npm run build` (Turbopack) succeeds |
| Git | `VERIFIED` — repository initialized, ongoing commits |
| Environment variables | `VERIFIED` — `.env.local` (gitignored): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (service role used only server-side, for the real mentor-invite Server Action) |

**Note:** the rows above this line (project structure, routing, design tokens, etc.) reflect the
2026-09-16 T001–T005 snapshot and have not been re-audited since — `app/`, `components/`, `lib/` and
`types/` have grown substantially (see §4/§5 and the task.md roadmap for what actually exists now). A
full re-audit is due before Phase 6.

Intended architecture (target, not observed):

```text
Browser → Next.js App → Backend API → PostgreSQL / AI Provider / Storage
```

---

## 4. UI State

> **2026-09-19 — design system replaced.** Everything below this notice describing "Glass Capsule"
> (navy brand colour, `CapsulePrimary`/`Secondary`/`Small`) is **superseded** and kept only as a
> historical record of the T003–T005 build. The live design system is now **Apple-Inspired Glass UI
> v3** (`AGENTS.md` §7, full spec in `UI design.md`) — see the Decisions Register entry below for
> rationale and the summary immediately following this notice for current state.

### 4.0 Current design system — Apple-Inspired Glass UI v3 — `VERIFIED`

- **Tokens** (`app/globals.css`): ink/ink-secondary/surface-base/hairline, single brand-accent
  (indigo) + brand-accent-2, three status colours, three glass material tiers (thin/regular/thick),
  five-step radius scale, shadow-soft/elevated/glow-accent, motion duration/easing. `--brand-accent`
  deliberately not named bare `--accent`, to avoid colliding with shadcn's own `--accent` semantic
  slot (used internally for hover-highlight backgrounds).
- **Shell** (`components/layout/`): `AppShell` composes `Sidebar` (glass-thick, pill nav items, active
  = accent gradient + glow), `TopHeader` (glass-thick, search capsule + notifications + avatar menu),
  `MobileTabBar` (floating glass-thick bottom bar, <900px). One shell, parameterized by role — used
  identically by `app/student/layout.tsx`, `app/mentor/layout.tsx`, `app/academy/layout.tsx`.
- **Shared content patterns** (`components/ui/`): `StatCard`, `PageHeader`, `ListPanel`/`ListRow`,
  `EmptyState` (redesigned), `ErrorState`/`LoadingState` (redesigned), `StatusTag` (colour + text/dot,
  never colour-only), `FilterChip`, `DetailHeader`, `nav-icons.tsx` (icon registry, replaces the old
  `capsuleIcons`).
- **Retired:** `components/ui/capsule.tsx` and the per-role `*-header.tsx`/`*-nav.tsx` components
  (`components/{student,mentor,academy}/`) — deleted, replaced by the shared shell above.
- **Ambient background:** one persistent `.ambient-wash` div in `app/layout.tsx` (root layout, never
  remounted per route), indigo→cyan radial wash, `prefers-reduced-motion` freezes it via the existing
  global reduced-motion rule.
- **Migration scope:** every page under `app/`, every component under `components/{student,mentor,
  academy,auth,shared,practice}/`, and the public site were swept for the old token names
  (`glass-surface`, `text-text-primary/muted`, `brand-navy*`, `bg-bg-base/ambient`) and either
  mechanically renamed or structurally rewritten (Capsule usages) onto the new system. Verified via
  `npm run build` + `npm run lint` + `npx tsc --noEmit` (all clean) and rendered-HTML checks for `/`,
  `/login`, `/signup`.
- **Known remaining polish (not blocking):** dropdown menus (profile menu, select dropdowns) still use
  shadcn's default solid `bg-popover` chrome rather than being explicitly restyled as `glass-thick`;
  visually acceptable but not yet swept for full §7.13 screen-acceptance-test compliance page by page.
  Track under a future T070-equivalent consistency pass.

### 4.1 Historical (superseded 2026-09-19) — original Glass Capsule build record

- **Design system:** Glass Capsule (`AGENTS.md` §7) — `VERIFIED` implemented (tokens T003, primitives
  T004, base UI T005).
- **Design tokens:** `VERIFIED` — see §3 Architecture State.
- **Capsule primitives:** `VERIFIED` — see §3 Architecture State; extended with `dashboard`/`resources`/
  `profile` icon registry entries (`components/ui/capsule.tsx`) for the student nav.
- **Public site:** `VERIFIED` — `SiteHeader`/`SiteFooter` (`components/layout/`), landing page
  (`app/(public)/page.tsx`) covering role benefits and the core loop. `/login`, `/signup`,
  `/forgot-password`, `/reset-password` are real (T013), no longer placeholders. Verified visually at
  ~390px and desktop widths (pre-auth version; not re-screenshotted after the auth forms replaced the
  placeholders — Chrome extension not connected this session).
- **Student shell (T020):** `VERIFIED` — `app/student/layout.tsx` + `StudentHeader`/`StudentNav`
  (`components/student/`). Nav: Dashboard/Practice/Progress/Resources/Profile as `CapsuleSmall`,
  vertical rail on `md+`, horizontal-scroll row on mobile. Header has a notifications popover (empty
  state — no fake notifications) and a profile dropdown menu with a real logout item
  (`components/ui/popover.tsx`, `dropdown-menu.tsx`). **Now has a real server-side auth guard** —
  `middleware.ts` (T014) — see Decisions Register, 2026-09-19.
- **Student onboarding (T030):** `VERIFIED` — `app/onboarding/page.tsx` +
  `components/student/onboarding-form.tsx`. Single-page form (name, target exam, preparation stage,
  optional academy, goals), field validation, draft persisted to `localStorage` so a refresh mid-flow
  doesn't lose input, and a client-side "already completed" flag so it can't be trivially repeated.
  This flag is per-browser only until real auth exists (documented, not hidden).
- **Student dashboard (T031):** `VERIFIED` — `app/student/page.tsx`. Zero-activity and populated
  states both implemented and both rendered-checked (`/student` vs `/student?preview=active` — the
  query param is a dev-only preview switch, documented in code, not user-facing chrome). Sections:
  header greeting, overall readiness, activity metrics, Today's Mission (primary capsule), upcoming
  session, My Progress (compact trend), recent activity, recommendations. Achievements/Leaderboard
  correctly absent. `/student/practice`, `/student/progress`, `/student/resources`, `/student/profile`
  are explicit "coming soon" stubs (same pattern as the earlier `/login`/`/signup` placeholders), not
  silently broken links.
- **Verification method:** `npm run build`, `npm run lint`, `npx tsc --noEmit` all pass; rendered HTML
  fetched via `curl` for `/student`, `/student?preview=active`, `/onboarding` and all four stub routes
  confirmed expected content. Not yet verified in an actual browser (Claude in Chrome extension was
  not connected this session) — user should open `http://localhost:3000/student` and
  `/onboarding` to confirm visually.
- **Known migration risk:** earlier guidance specified rounded cards and a purple accent — resolved;
  no such UI exists in the repository.

---

## 5. Feature State

Nothing is `VERIFIED`. Everything below is `UNVERIFIED` unless marked `BLOCKED` or `DEFERRED`.

### Student
Authentication `VERIFIED` (real Supabase, T013/T014) · Onboarding `VERIFIED` (mock/local-only
persistence) · Dashboard `UNVERIFIED` live (real data since T088; unit-tested, needs 0004–0012 applied) · Practice Zone `VERIFIED` (Psychology TAT/WAT/SRT/SDT,
standard SSB timing per B4; Interview is an explicit stub — no activities are specced for it yet) ·
Practice submission `VERIFIED` (idempotency-keyed mock submission, retry-safe) · AI feedback `BLOCKED`
(B3 — AI provider not yet decided) · AI failure handling `BLOCKED` (same) · Progress `UNVERIFIED` live (real
data since T087 — reviewed scores, attendance, Library completion; unit-tested, needs 0012 applied) · Resources `VERIFIED` (mock content, list/detail/read-state) · Day 2
Resources `VERIFIED` — curated, human-verified external resource library (TAT/WAT/SRT/SDT/Full Day 2;
`lib/mock/day2-resources.ts`, sourced from `docs/day2-final-curated-resources.md`) restructured 2026-
09-22 into a hub-and-spoke IA: `/student/resources/day-2` is orientation-only (hero, TAT→WAT→SRT→SDT→
Full Day 2 journey, "New to Day 2?" guided flow, a 5-card category grid) and each test has its own page
at `/student/resources/day-2/[tat|wat|srt|sd-sdt|full-day]` showing only that test's resources, grouped
by Study Guides/Examples/Practice/Videos/Feedback (only non-empty groups render) with its own search +
group filter (`components/student/day2/`, `lib/day2/categories.ts`); real auth-gated like the rest of
`/student/*`, no dev bypass · Profile `VERIFIED` (edit form, localStorage-persisted) · **5-Day SSB Practice Journey (T039) `VERIFIED`**
(un-deferred 2026-09-20; full signup→Day1-5 walkthrough in a production build, zero console/page
errors; mock content, localStorage progress tracking, same pattern as Resources)

### Mentor
Authentication `VERIFIED` (real Supabase, T013/T014) · Dashboard `UNVERIFIED` live (real data since T088) · Mentees
`VERIFIED` (mock data, no real assignment scoping yet) · Mentee detail `VERIFIED` (404 on unknown id;
no real ownership check without auth) · Evaluations `VERIFIED` (Server Action, idempotent, draft
recoverable) · Basic sessions `VERIFIED` (create/cancel via Server Action) · Profile `VERIFIED`
(localStorage-persisted)

### Academy Admin
Authentication `VERIFIED` (real Supabase, T013/T014) · Dashboard `UNVERIFIED` live (real data since
T088: tasks, needs attention, trend, by area, batches, sessions) · Students `VERIFIED` (add, status, batch reassignment via Server Actions) · Batches
`VERIFIED` (create, member add/remove, mentor assignment) · Mentors `VERIFIED` (invite, invited vs.
active distinction) · Reports `UNVERIFIED` live (real data since T088: score bands, by area, mentor
workload) · Settings `VERIFIED` (Server Action, server-side mock persistence)

---

## 6. Known Bugs

| Found | Bug | State |
|---|---|---|
| 2026-10-18 | **P0 security (production):** production still runs the 0001 `handle_new_user` trigger and the 0001 `profiles_update_own` policy, which trust a browser-sent role. Any visitor can sign up — or update their own profile — as `mentor`/`academy_admin`/`super_admin` (0004 already added that enum value). Fixed by 0005 (+0007). | `BROKEN` in production until 0005 is applied (T090) |
| 2026-10-18 | Login/signup → `/forbidden`: profile query fails on missing 0005/0006 columns and was treated as "no role". | Code fixed locally (T090); production needs migrations |
| 2026-10-18 | `/dev-preview/*` HTTP 500 "supabaseKey is required"; preview password was committed to the repo. | Fixed locally (T090) |

---

## 7. Blockers

### B1 — Backend API contract — `PARTIALLY RESOLVED` (2026-09-18)
Supabase (Postgres) selected as the backend/DB via the B2 decision. Auth, users, students, mentors,
academies and batches can now be modeled as real Postgres tables with Row Level Security enforcing
academy isolation (`AGENTS.md` §10) — auth-adjacent data no longer needs a frontend-only interim
contract. Practice, submissions, evaluations, AI feedback and progress still need their schemas
defined; each still needs request/response/error shapes and authorization rules worked out per
feature as those tasks are reached.
**Interim rule (still applies to non-auth domains):** define types frontend-side in `types/` and
treat them as the working contract until their Supabase schema is designed.
**Blocks:** Phases 3–5 integration for domains beyond auth/users/academies/batches.

### B2 — Authentication provider — `RESOLVED` (2026-09-18), `IMPLEMENTED` (2026-09-19)
**Decision:** Supabase Auth. See Decisions Register. T013/T014 were deliberately sequenced later
(2026-09-18 decision) so the Student/Mentor/Academy UIs could be reviewed on mock data first, then
built for real on 2026-09-19 once all three existed to wire it into.

### B3 — AI provider — `BLOCKED`
The frontend must consume an application-level AI feedback API. Provider credentials never reach the
browser.
**Blocks:** T034, T035 — i.e. the core value loop.

### B4 — Practice timing rules — `RESOLVED` (2026-09-18)
**Decision (standard SSB timing):**
- TAT: 30s stimulus display per picture, then a 4-minute writing window. 12 pictures + 1 blank slide.
- WAT: 15s per word, 60 words, one word shown at a time in rapid sequence.
- SRT: 30 minutes total to respond to 60 situations.
- SDT: 15 minutes total across 5 self-description prompts.
**Unblocks:** T032 (Practice Zone — Psychology tests).

### B5 — Storage — `BLOCKED`
Finalise when document / audio / resource workflows are implemented. Not blocking the MVP loop.

### B6 — Payments — `DEFERRED`
Not required to validate the MVP. Pricing page shows information and CTAs only.

### B7 — Legal review of the privacy notice and terms — `BLOCKED` (owner)
`/privacy` and `/terms` are written but contain `[placeholders]` (legal entity, address, Grievance
Officer, providers, retention after closure, jurisdiction) and need a DPDP-aware legal review.
**Blocks:** the pilot launch.

### B8 — Production accounts and keys — `BLOCKED` (owner)
Supabase staging/production, Anthropic, web and worker hosts, SMTP. Steps in
`docs/ops/production-runbook.md`. **Blocks:** T100 and the pilot.

---

## 8. Decisions Register

| Date | Decision | Rationale |
|---|---|---|
| 2026-09-16 | Glass Capsule design system is mandatory project-wide (`AGENTS.md` §7) | Supplied as a project-wide requirement, not a suggestion |
| 2026-09-16 | Navy is the primary brand colour; purple is no longer a brand accent | Resolves conflict with the earlier colour-semantics rule |
| 2026-09-16 | Capsule-first replaces card-first layout | Resolves conflict with earlier "rounded cards" guidance |
| 2026-09-16 | `CLAUDE.md` retired; `AGENTS.md` authoritative | Three files pointed at a file that is not maintained |
| 2026-09-16 | Achievements and Leaderboard removed from MVP dashboard (P2) | They were specified and simultaneously listed as not started |
| 2026-09-16 | "Today's Mission" (MVP) split from the "5-Day SSB Mission" programme (P1) | Design brief and scope list conflicted on the word "Mission" |
| 2026-09-16 | Media-player / watch-room / playback-sync requirements excluded | Belong to a different project; no such feature exists here |
| 2026-09-16 | Frontend-defined types serve as the interim API contract | Unblocks UI work without scattering backend assumptions |
| 2026-09-16 | Project scaffolded with `create-next-app` (App Router, TS strict, Tailwind, ESLint), package name `ssb-academy` | Standard, supported tooling for the mandated stack (`AGENTS.md` §3); confirmed with user that "from scratch" meant no pre-existing code, not hand-authoring config |
| 2026-09-16 | Capsule icons are passed as string names (`icon="mission"`) resolved against a registry in `components/ui/capsule.tsx`, never as a component reference or JSX element prop | Next.js 16 / React 19 cannot serialize a Lucide icon (forwardRef component) across the Server→Client Component boundary as a custom prop; confirmed by reproducing both failure modes during T004. All capsule call sites (mostly Server Components) must use this pattern |
| 2026-09-16 | `.glass-surface`/`.glass-surface--*` state modifiers (selected/success/error/focus-visible) are written as plain CSS in `app/globals.css`, never as Tailwind utility classes on a component | `.glass-surface` sets `background`/`border`/`box-shadow` outside any Tailwind `@layer`, so those unlayered declarations always beat layered Tailwind utilities for the same properties regardless of class order — found via visual QA in T004 (selected/success/error/focus states were invisible until fixed). Any new glass-surface-based component must add state styling next to `.glass-surface` in CSS, not via `border-*`/`bg-*`/`shadow-*`/`ring-*` utility classes |
| 2026-09-16 | shadcn/ui installed with `-b radix -p nova` (Radix primitives, "Nova - Lucide/Geist" preset); its default neutral-gray tokens (`--primary`, `--border`, `--ring`, etc.) were remapped in `app/globals.css` to reference the existing navy/status tokens instead of being left as-is | shadcn init writes its own generic palette into `:root`, which would have silently produced black/gray buttons and inputs instead of the mandated navy branding (`AGENTS.md` §7.5) — a second, competing design system rather than one. `.dark`/chart/sidebar tokens were dropped as unused (no dark mode requirement; no chart or shadcn-sidebar component built yet) |
| 2026-09-16 | Project standardized on the official `cn` npm package (`shadcn-ui/cn`) for className merging everywhere, not a hand-rolled `clsx`+`tailwind-merge` wrapper | Every file shadcn's CLI generates hardcodes `import { cn } from "cn"` regardless of the `utils` alias in `components.json` — fighting that on every future `shadcn add` would be constant, losing maintenance work. `lib/utils/cn.ts` and the `clsx`/`tailwind-merge` deps from T004 were removed; `components/ui/capsule.tsx` now imports from `"cn"` directly, matching every shadcn-generated component |
| 2026-09-18 | Supabase (Auth + Postgres) selected to resolve B2 (auth provider) and partially resolve B1 (backend contract) | User chose it explicitly over NextAuth.js, Clerk, and a fully custom backend, specifically because it also supplies a real Postgres database with Row Level Security, letting academy isolation (`AGENTS.md` §10) be enforced at the data layer rather than only in application code. Unblocks T013/T014 |
| 2026-09-18 | T013/T014 (real authentication + server-side authorization) intentionally **deferred**; screens/features build next on mock data, without a login wall, so the product's look and behaviour can be reviewed end-to-end sooner | User's explicit instruction: build out the rest of the site first and "add login for each" once the whole project is more complete, rather than gating every screen behind auth immediately. This does **not** change the auth model decided above (still Supabase) and does not permit mock/fake data to silently ship — `AGENTS.md` §8's mock-data rules (isolated, clearly named, shaped like the eventual API response) still apply, and no page may claim to be authorization-checked until T013/T014 are actually done |
| 2026-09-18 | B4 resolved: standard SSB timing — TAT 30s/picture + 4min writing (12 pictures + 1 blank), WAT 15s/word for 60 words, SRT 30min for 60 situations, SDT 15min across 5 prompts | User chose the standard, widely-used SSB convention over an untimed practice mode, so reps build real exam-pressure habits and stay comparable across students. Unblocks T032 |
| 2026-09-19 | T013/T014 built for real: Supabase Auth (`@supabase/supabase-js` + `@supabase/ssr`), `middleware.ts` enforcing role-based route access, RLS on `profiles`/`academies`, real login/signup/logout/forgot-password/reset-password pages | Sequencing decision from 2026-09-18 reached its trigger condition — all three role UIs existed to wire auth into. User provided a live Supabase project's URL + anon key + service role key this session |
| 2026-09-19 | No email confirmation required on signup (Supabase dashboard setting, not code) | User's explicit choice, to keep local testing fast; can be turned on later without any code change |
| 2026-09-19 | Public signup offers **Student** and **Academy Admin** only. **Mentor accounts are invite-only** — an academy admin invites a mentor from `/academy/mentors`, which now creates a **real** Supabase account via `admin.inviteUserByEmail` (service-role key, server-side only) | Matches `specs.md` §8.5 exactly (mentors are invited, not self-signup). User explicitly asked for this to be real rather than mocked, unlike the rest of the academy domain — see Technical Debt for the mock/real bridge this required |
| 2026-09-19 | Each role's Settings-equivalent page (Academy → Settings, Mentor → Profile, Student → Profile) gained "Load demo data" / "Clear demo data" controls | User's request: once real auth exists, every new account starts genuinely empty, losing the rich populated mock view built during T031/T040/T050. For Mentor/Academy this resets the shared in-memory mock arrays to their original snapshot (Server Actions in `lib/actions/{mentor,academy}.ts`, snapshotted at module load in `lib/mock/{mentor,academy}.ts`); for Student (no shared mutable mock state) it clears the relevant `localStorage` keys instead |
| 2026-09-19 | Design system replaced app-wide: "Glass Capsule" (`AGENTS.md` §7, navy accent, `CapsulePrimary/Secondary/Small`) → **Apple-Inspired Glass UI v3** (indigo `--brand-accent`, three glass material tiers, sidebar+header app shell, stat cards/list-tables instead of capsule hierarchy). Full spec: `UI design.md` (repo root, descriptive reference, not a governing file). `AGENTS.md` §7 rewritten in full to be the binding summary | User provided a complete, detailed design doc and explicitly confirmed: (1) applies to the whole app, not just Academy Admin (even though the doc's own nav list — Dashboard/Students/Batches/Mentors/Reports/Settings — matches Academy's nav exactly), and (2) `AGENTS.md` should be updated to reflect it as the new mandatory system, the same way Glass Capsule itself superseded an earlier rounded-cards/purple direction |
| 2026-09-22 | Day 2 Resources gets five **per-category accent colours** (`--day2-tat`/`wat`/`srt`/`sdt`/`full`, `app/globals.css`) — a deliberate, scoped exception to `AGENTS.md` §7.1's "no section-specific accent colour" rule, for the Day 2 test identity only. Restrained (a thin card-top line, icon tint, ~7% background wash, hover border, that test's own CTA — never a full-card/full-icon fill); every other section of the product stays governed by the single `--brand-accent` system | User's explicit redesign brief (2026-09-22) asked for a distinct, tasteful accent per TAT/WAT/SRT/SD-SDT/Full Day 2 ("images should have visual identity... introduce tasteful colour... NOT giant neon blocks... still professional"), directly and knowingly in tension with §7.1. Per `AGENTS.md` §0's conflict-resolution order, a direct, explicit, current user instruction on product/visual scope for one named section outranks the standing rule for that section; recorded here rather than silently applied |
| 2026-09-20 | The 5-Day SSB Mission programme, deferred (P1) since 2026-09-16, is **un-deferred and built as T039 "5-Day SSB Practice Journey"** | Explicit user direction, referencing Target SSB (targetssb.in) as functional/structural inspiration (content and information architecture only — the existing Apple-Inspired Glass UI v3 design system governs the actual UI, per user instruction to fix visual consistency later). `specs.md` §3/§6.4a/§13 updated to record the reversal rather than silently ignoring the prior deferred status |
| 2026-09-20 | T039's practice-mode banks track per-item completion under `(dayId, moduleId, itemId)` in a new `ssb-journey-progress` localStorage key; test-mode banks (single timed submission) are deliberately excluded from that tracking and from all progress totals | A test is pass/fail-once, not incrementally completable — including its items in a "done" count would permanently dilute the percentage with items that can never individually be marked done. Found and fixed during manual verification: an earlier version wrongly used "has an `href`" as the exclusion signal instead of "is test-mode", which incorrectly excluded Personal Interview (a practice-mode bank that happens to link to an existing route) from Day 4's progress entirely |
| 2026-09-20 | Client components deriving from `ssb-journey-progress` (the progress ring, module badges, the final summary, the self-assessment checklist, the bank practice runner) all initialize state to the SSR-safe default and populate the real value in a post-mount `useEffect`, with a targeted `eslint-disable-next-line react-hooks/set-state-in-effect` on each — not a `useState` lazy initializer | A lazy initializer still re-runs during the client's hydration render, which happens *before* React finishes reconciling against the server HTML — so it reads real localStorage data at exactly the moment hydration is comparing text content, producing React error #418 the first time any progress exists. Confirmed via a full Playwright-driven signup-to-final-progress walkthrough in a production build; the bug reproduced consistently and was fixed by moving each read into `useEffect`, matching the pattern eslint's own rule description recommends ("subscribe for updates from external system, calling setState in a callback") |
| 2026-09-21 | Merged `origin/main` (PR #1, T066 critical test suite) into `feat/5-day-ssb-practice-journey`. `status.md` conflicted in two places — the §1 state-summary table (`Tests`/`Next action` rows) and the §13a dated log (both branches appended an entry under the same `Date: 2026-09-20` line). Resolved by **union, not override**: both branches' facts are true simultaneously (T039 shipped *and* a real test suite now exists), so nothing was discarded. The log's two same-day entries were split into separate `Date:` blocks and ordered T039 → T066 → T039 follow-up (2026-09-21) to keep it chronological. `task.md` merged automatically with no conflict | Per `AGENTS.md` §0/§20: status.md is a reporting file, never a source of requirements, and must reflect exact current state — picking one branch's version would have silently deleted verified facts from the other. Recorded here per §0's instruction to log conflict resolutions in the Decisions Register |
| 2026-09-21 | Landing page's role "Preview" links, removed 2026-09-19 when real auth shipped, were **restored in a different form**: `/dev-preview/[role]` (`app/dev-preview/[role]/route.ts`, `lib/auth/dev-preview.ts`) signs in as a seeded demo account per role via real Supabase auth, rather than bypassing auth. Hard-gated on `NODE_ENV !== "production"` (route 404s and the landing-page links don't render otherwise) | Real auth + middleware (T013/T014) turned the old no-login preview links into dead links (they'd just bounce to `/login`), which made repeated manual role-testing slow. A real seeded session (not a bypass) means every downstream authorization/RLS check still runs exactly as it does for a real user, so this cannot mask an authorization bug the way a client-side bypass would |
| 2026-09-21 | Fixed `app/auth/callback/route.ts` to also handle Supabase's `token_hash`+`type` email-link format, not only the PKCE `code` format | Server-initiated email links (mentor invites, password resets) have no browser-held PKCE verifier to exchange, so Supabase issues them as `token_hash`+`type` instead of `code` — the callback only handled `code`, so every invite/reset link landed on "link invalid or expired" (first surfaced as bug S49, 2026-09-19). `redirectTo` was also pointed at the final destination directly, to match the `token_hash` email template variable. Affects `lib/actions/academy.ts` (mentor invite) and `lib/api/auth.ts` (password reset) |
| 2026-09-22 | Merged `origin/main` (PR #2, `feat/5-day-ssb-practice-journey` — T039 content-depth follow-up, already covered above) into local `main`, alongside the two local-only commits above (dev-preview restore, auth-callback token_hash fix). No file overlap between the two sides, so `git merge` produced a clean merge with zero conflicts; `npm run build` verified clean afterward | Routine sync — local `main` and `origin/main` had diverged (2 local commits, 4 remote commits) since the previous merge on 2026-09-21 |
| 2026-09-24 | **Academy section gets its own design language** (dark navy sidebar, white cards, indigo primary, restrained gold brand accent), scoped to a `.academy-app` wrapper in `app/globals.css`. Explicit, user-approved scoped deviation from the Glass UI v3 *material* in `AGENTS.md` §7 — `AGENTS.md` itself is unchanged. Student/Mentor keep Glass UI v3 and `components/layout/*`. Inside `.academy-app`, `.glass-*` classes resolve to solid white hairline-bordered cards (no backdrop blur), so existing shared components render consistently | Product still in early design phase; reference dashboard supplied as the primary visual direction. Scoping avoids a half-migrated app and leaves a single place to promote the tokens to `:root` when Student/Mentor adopt them |
| 2026-09-24 | Academy dashboard keeps its existing data contract (`getDashboardData`/`getStudents`/`getMentors` in `lib/api/academy.ts`, backed by in-memory `lib/mock/academy.ts`). **Correction to the brief:** this data is the isolated pre-backend mock, not Supabase — only auth/profile/academy name come from Supabase. Widgets with no data source (performance trend line, assessment radar, upcoming sessions, KPI month-over-month deltas) were deliberately **not built** rather than fabricated (`AGENTS.md` §8) | The existing contract has no time series, assessment-category or session-schedule data. Adding them is an API-contract change that needs approval (§19) |
| 2026-10-03 | Supersedes the 2026-09-24 "not built" note: at user request the dashboard now matches the reference layout, and the trend line, assessment radar and upcoming sessions **are built**, fed by `getAnalytics()` → isolated `lib/mock/academy-analytics.ts` with `source: "demo"`. Each such panel shows a visible "Demo data" badge. The reference's "Activity Completion" KPI is shown as the real "Active Students" share; "Avg. Performance" is the real average readiness % | `AGENTS.md` §8 allows isolated, clearly-labelled mock data shaped like the API response while the backend is missing. `source` lets the UI drop the badge automatically once real tables exist |
| 2026-10-04 | **Batches are the first Academy domain on real Supabase.** New migration `supabase/migrations/0003_batches.sql` (table `batches`: academy_id, name, mentor_id → profiles, status enum active/archived, start_date, created_at; unique name per academy; RLS for the academy admin; `current_admin_academy_id()` / `mentor_in_academy()` helpers; a new `profiles_select_academy_admin` policy so admins can read their academy's mentors). Reads/writes use the admin's own session (anon key + RLS), never the service-role key. **No delete policy:** batches are archived, so future student→batch links can't be orphaned. The Batches page no longer shares data with the dashboard/Students/batch-detail pages, which still read the in-memory batches (`lib/mock/academy.ts`) until students move to Postgres | User chose "write the migration, then build on it". Student counts are intentionally not shown: there is no `students` table, and the in-memory students reference in-memory batch ids, so any count would be fake |
| 2026-10-07 | **Platform re-architected around four roles** from the user's brief (`specs.md` §8a): `super_admin` added to `user_role` (migration `0004_super_admin_role.sql`, run alone because a new enum value can't be used in the same transaction); `profiles` extended into the central users table (email, phone, status, last_login_at, updated_at) with 1:1 `student/mentor/academy_admin/super_admin_profiles` and an append-only `audit_log` (`0005_users_rbac.sql`). User Management is kept separate from Content Management. Backend modules live in this app under `lib/server/<module>/`, with Postgres RLS as the second line of defence. Delivered as ten phases (T080–T089), one branch and PR each. The short-lived "per-area grants" design (an `admin_grants` table, never applied to any database) was dropped before merge | The user's brief makes Super Admin a real role: mentors own their content in `/mentor`, academies manage their own data in `/academy`, and `/admin` is the platform workspace. The user chose to extend `profiles` rather than rename it, keep backend modules in the Next.js app on Supabase, and ship one PR per phase |
| 2026-10-07 | **Two security holes on `main` closed in Phase 1.** (1) The `profiles_update_own` RLS policy let any user rewrite every column of their own row, including `role` and `academy_id`. A `before update` trigger now rejects privileged-column changes from anyone except an active super admin (never on their own role/status) and trusted server contexts. (2) The signup trigger trusted `role`/`academy_id` from browser-supplied user metadata, so anyone could self-register as a mentor of any academy. Now: self-signup creates only student or academy_admin; mentor only with `auth.users.invited_at` set (a real invite); any role only from service-role-only `app_metadata`; `super_admin` never from signup | `AGENTS.md` §10: never trust a role supplied by the browser. Fixed before `super_admin` exists, because with that role, hole (1) would have been a one-request path to platform takeover |
| 2026-10-07 | **One navy workspace shell for every role** (T076). The Academy shell (2026-09-24) was generalised into `components/layout/workspace/` and is now used by Student, Mentor and Academy, with Super Admin to follow in PR #8. The scoped CSS classes were renamed `.academy-*` → `.workspace-*`; the `--academy-*` colour tokens keep their names. `AGENTS.md` §7.3 records the decision | The user approved applying their reference image's dark navy sidebar to every workspace. One shell keeps the roles visually identical apart from their navigation and role label (`specs.md` §8a.1), instead of the glass shell for Student/Mentor next to a navy shell for Academy |
| 2026-10-08 | **Academies become a managed domain** (T081, migration `0006_academies.sql`). Academy profile fields + `active/suspended` status. Super admins create, edit, suspend and manage members; academy admins edit only their own academy's details, never its status (RLS + guard trigger). Membership stays only in `profiles.academy_id`. A suspended academy signs out all its non-super-admin members (middleware + login, via the shared pure `lib/auth/blocked.ts`). Mentors/academy admins can't be removed from an academy without a role change first. Academy settings no longer write the in-memory `SETTINGS` mock: `getSettings`, `updateSettingsAction` and the client-side `updateAcademyName` were removed in favour of the server-side `updateMyAcademyAction` | Brief Phase 2 (`specs.md` §8a.3b). One membership column avoids two sources of truth. Server-side scoping (the academy id comes from the session, never the request) is the academy-isolation boundary (`AGENTS.md` §10) |
| 2026-10-08 | **Batch membership is first-class** (T082, `0007_batch_membership.sql`). `batch_students` (unique per student) and `batch_mentors` (many per batch) replace `batches.mentor_id`, which is dropped after copying. A trigger enforces role + same academy. Mentors read only their batches, those students and co-mentors (`is_batch_mentor` / `is_batch_peer`). Academy admins add or remove academy students only through SECURITY DEFINER functions that set a transaction-local `app.trusted_change` flag, the one sanctioned bypass of the 0005 profile guard; `set_config` isn't reachable through the API. New students can be invited (service role used only to send the email). The Academy Students, student detail, batch detail and Mentors pages, and the Mentor's Mentees, now read Postgres. Their mock components, actions and the `student-list` helper were removed | Brief Phase 3 (`specs.md` §8a.3c): "Academy → Batch → Students → Assigned Mentors". Membership in one place per relation avoids two sources of truth. Session-derived scope plus RLS closes the IDOR class for students and mentees (ISO-01–05) |
| 2026-10-08 | **Global learning content** (T083, `0008_contents.sql`). `contents` carries every field in the brief plus body/link. Status moves draft → published → archived, never deleted. `owner_type`/`owner_id` already leave room for mentor content (Phase 5) in the same table. `content_assignments` targets one academy or one batch. Readers are governed only by `can_read_content()` in RLS (published, for their role, visible to everyone or assigned to their academy/batch); the service doesn't re-implement it. Bodies render as plain text, never HTML. Moving the existing practice/journey/resource mocks onto it is a separate task (T083b) because their runners need a structured item model | Brief Phase 4 (`specs.md` §8a.4). One reading rule in the database means the Library can't leak by a UI bug. Deferring T083b avoids breaking working practice flows with an unspecified item format |
| 2026-10-08 | **Mentor content, starter templates and paid content requests** (T084, `0009_mentor_content.sql`), per the user's 2026-10-08 direction. Mentor content shares the `contents` table (`owner_type = 'mentor'`); a trigger pins it to assigned-only/students, and RLS limits sharing to batches the mentor teaches. Mentors never modify platform content. Starter templates: platform content flagged `is_template`, copied into the mentor's own draft (`template_source_id`). Content requests: `requested → quoted → accepted → in_progress → delivered` (+ declined/cancelled). Mentor transitions go through SECURITY DEFINER functions; staff transitions are super-admin-only. Delivery copies a platform item into the mentor's My Content. The accepted fee is recorded as owed and settled outside the app, then marked settled; there's no automated billing (AGENTS.md, B6) | User chose: templates are copied then edited; fees are tracked and settled manually; only mentors can request. One content table keeps a single reader rule (`can_read_content`) for platform and mentor content alike |
| 2026-10-08 | **Session scheduling** (T085, `0010_sessions.sql`). One batch and one mentor (who must teach it) per session; whole batch or selected students of that batch; online needs an https link, offline a location; cancel needs a reason. **No double-booking** via a btree_gist exclusion constraint on `(mentor_id, tstzrange)` for scheduled sessions, mapped to a clear message. `can_see_session()` is the single visibility rule. Times are stored in UTC and entered and shown in **IST** ("IST"-labelled) | Brief Phase 6 (`specs.md` §8a.4b). The audience is Indian SSB candidates, so IST avoids hydration-unsafe client time-zone formatting; per-user time zones can come later. A DB constraint, not just an app check, means two concurrent requests can't double-book |
| 2026-10-08 | **Assessments, attempts and mentor feedback** (T086, `0011_assessments.sql`). Mentor-created per batch; questions are locked once opened. One attempt per student, submitted once then locked, accepted only while open and not overdue. One feedback per attempt (upsert on `attempt_id`, so a double submit is idempotent): `in_review` is a recoverable staff-only draft, `reviewed` is final, locked, needs score + strengths + improvement areas, and only then reaches the student with the evaluator and date. Triggers enforce the lifecycle in the database, not only in the app. Mentor feedback is never presented as an SSB outcome; AI feedback stays blocked (B3) | Brief Phase 7 + `specs.md` §7.5 (draft recoverable, idempotent submit, evaluator + timestamp on the student record) |
| 2026-10-08 | **Progress is derived, not stored** (T087, `0012_progress.sql`). Only two new source tables: `session_attendance` (mentor-marked, only after the session starts, only participants; excused counts neither way) and `content_progress` (student-marked Library completion). Scores come from mentor-reviewed feedback only; practice runners are not counted (they have no reviewed score). Summaries are security-invoker views (`student_scores`, `student_progress`), so every reader's RLS applies and there is one source of truth. No value is invented: with no data the UI says so. Needs-attention and recommendations are plain rules, each shown with its reason (average below 50%, no submission in 14 days while assessments are open, attendance below 50%) | Brief Phase 8 + `AGENTS.md` §8 (no fabricated data) + `specs.md` §8a.4d |
| 2026-10-08 | **Dashboards are read-only summaries over real data** (T088, no migration). One server function per role (`lib/server/dashboards`) reuses the progress, sessions, assessments and people services, so every figure matches the page it links to. **No readiness score**: "average reviewed score" replaces it until a readiness formula is defined. **Today's Mission and the practice streak are hidden** until practice is stored (T083b). The sample-data dashboards, the `getAnalytics` "Demo data" panels and the "Load/Clear demo data" controls are removed; this supersedes the 2026-09-19 demo-data and 2026-10-03 analytics decisions above | User-approved 2026-10-08 (both recommendations) + `AGENTS.md` §8 (no fabricated data) |
| 2026-10-08 | **Notifications come from database triggers; analytics from one guarded SQL function** (T089, `0013_notifications_analytics.sql`). Events write `notifications` rows inside the same transaction as the change: sessions scheduled or cancelled, assessments opened, submissions, reviews, batch membership, content requests. No code path can forget one, and there is no insert policy, so clients can't forge one. Recipients can only set `read_at` (column grant). Each event notifies a person once (`ref_id` de-duplication), except content-request status changes. Hrefs are same-site paths, checked in the DB and the service. Platform analytics is a SECURITY DEFINER function that refuses everyone but a super admin, so aggregates don't widen any table's RLS. The bell's badge is rendered by the layout and its list is fetched when it opens. There is no realtime push yet | Brief Phase 10 + `AGENTS.md` §10 (server-side authorization) + §15 (no infrastructure without measured need: realtime deferred) |
| 2026-10-08 | **Practice banks and saved practice move to Postgres** (T083b, `0014_practice.sql`). The 11 question banks (209 items) are seeded with the exact shipped content and edited only by the Super Admin; the journey's days/modules/copy stay in code and point at banks by slug. Students' self-paced answers, ticks and "done" are saved per question; timed tests and mock runs are saved once per run (idempotent on a browser-generated key) and MCQ is scored by the database, so a test never ships the correct options. The student and their batch's mentors can read answers; academy and super admins get counts only via `practice_stats()`. Items are hidden, never deleted, so answers keep their question. PIQ-based questions, the PIQ form and the self-assessment stay on the device | User decisions 2026-10-08 (scope: banks + saved practice; editors: Super Admin only; visibility: student + mentors) + `AGENTS.md` §8, §11 (never lose input) |
| 2026-10-19 | **The PRD v2.0 is the product source** (`specs.md` §0). Its hard rules — no official-score or selection language, non-diagnostic psychology, readiness as a multi-dimension profile never a single number, AI and mentor evaluations both preserved, versioned expert-reviewed content — override older sections. The AI Mentor and mentor briefing move from out-of-scope to MVP. Recordings (T095) move to P2 per the PRD. The PRD PDF stays with the product owner (not committed to this public repo) | User decision 2026-10-19 + `AGENTS.md` §0 (specs.md is authoritative for what to build) |
| 2026-10-19 | **AI runs only in a separate worker over a Postgres queue** (T101, `0017_ai_jobs.sql`, `worker/`). The app enqueues; the worker claims (`FOR UPDATE SKIP LOCKED`), calls Claude (`claude-opus-5-5`, effort medium, structured JSON output, `fallbacks: "default"` for refusals, cached rubric system prompt), validates with Zod and guardrails, then stores. An evaluation is discarded, never shown, if it predicts selection, claims an official score or a single readiness number, makes a clinical claim, mentions accent, or quotes words the student didn't write. Retries: SDK x2, then queue backoff x3, then `dead`. Cost and latency per call in `ai_usage` (super admin). The provider key lives only in the worker | PRD §11.7, §12.9–12.11; `specs.md` §0.1; `AGENTS.md` §3 (no provider SDK in the browser) and §11 |
| 2026-10-19 | **Readiness is a seven-dimension profile computed by fixed rules, never by AI** (T104, `0020_readiness_signals.sql`, `lib/server/readiness/compute.ts`). `readiness_signals()` returns counts and averages only (no answer or feedback text), access-checked for the student, their mentors, their academy admins and super admins. Rules: mentor review averages (≥70 strong, ≥45 developing) lead once there are two reviews, else AI practice ratings weighted by confidence; "improving" when the latest mentor average beats the previous three by 8+ points (or the recent AI average by 0.5); fewer than two pieces of evidence = "not enough evidence"; consistency from active days, revision from retaking tests after feedback and Library reads. Academy admins see states only | PRD §5.3 (deterministic progress math), §11.8, §12.12; `specs.md` §0.1 |
| 2026-10-19 | **The roadmap is computed by fixed rules from current evidence on every view, not stored and not AI-written** (T105). Inputs: preferences (onboarding, now in `student_profiles`), the diagnostic (first attempt = immutable baseline, enforced by a partial unique index and no update/delete grants; weekly re-assessments kept separately), the readiness profile, the mentor's open work and journey progress. So it "recalculates when new evidence is recorded" (FR-PLAN-01) without a background job. The suggested stage is shown next to the student's self-reported stage, never merged (PRD §5.4); the Daily Mission is at most three actions, each with its reason (FR-DASH-01) | PRD §5.3, §9.3, §13; FR-ONB-01/02, FR-PLAN-01, FR-DASH-01 |
| 2026-10-19 | **Lessons are versioned; only drafts can change, and a different super admin must approve** (T106). The rule lives in the database (`guard_lesson_version` trigger + `transition_lesson_version`), not the UI, so no client can bypass it. Publishing a new version retires the old one; a student's completion keeps the version they read and is shown as "updated" until they re-read. Lesson text is plain text with two conventions (`## `, `- `) rendered as React, so lessons cannot carry markup; video is embedded only from YouTube (nocookie) or Vimeo (dnt) | PRD §14.4, FR-CONT-01 |
| 2026-10-19 | **Mentor ratings use the readiness dimensions and lead over AI; briefings are facts first, AI second** (T107). A review rates the readiness areas it shows (dimension → evidence → rating → recommendation); ratings are stored on the review, shown to the student as the mentor's evaluation, and counted by readiness next to AI feedback, with the mentor leading once there are two mentor items (PRD §12.12). A briefing's facts are gathered by the database, are the AI's only input, and are always shown; the AI summary is labelled "AI-prepared briefing", ties every focus point to a fact, and when it fails the mentor still has the facts. Briefings are visible only to the session's mentor, and are reused for six hours | PRD §5.3, §12.12; FR-MENT-01/02 |
| 2026-10-19 | **The AI Mentor runs through the worker queue, answers only from retrieved lessons and the student's own records, and keeps memory to an explicit policy** (T108). Same architecture as the interview: the Claude key stays in the worker; the page polls every 2 s while a reply is pending. Retrieval is Postgres full-text search over live lesson versions (no embeddings yet: enough for a pilot's lesson count, no extra service). Memory: working = question + last 8 messages; session = the conversation, kept 180 days after the last message or until the student deletes it (with job copies); learner = gathered fresh per question, never stored as AI memory; knowledge = published lessons; job inputs emptied after 30 days. Mentors see only questions the student chooses to send them. 30 questions a day, one reply at a time | PRD §12.1, §12.7, §12.11–12.12; FR-AI-01/02; specs.md §0.5 |
| 2026-10-19 | **Guardian consent is collected by the academy and enforced by the database** (owner decision, T109). Every student gives a date of birth first; under-18s can sign in but every write to their preparation data is refused (trigger) until their Academy Admin records a signed parent/guardian form (who, relationship, paper or digital). Withdrawal pauses the student again; corrections are audited. Staff and the worker are never blocked | DPDP Act 2023 s.9; specs.md §0.5 |
| 2026-10-19 | **Files upload straight from the browser to Storage, then the server verifies them** (T093). Web hosts cap request bodies (Vercel: 4.5 MB) far below the 50 MB limit, so the app server can't sit in the upload path. Instead the server authorises the uploader, builds the path and issues a one-time signed upload URL for it; the bucket enforces size and declared type; then the server reads the first 4 KB back, checks the real type from the bytes and only then attaches the file, deleting mismatches. Readers only ever get 5-minute signed links | specs.md §8a.4h |
| 2026-10-19 | **Hindi-ready, not translated, for the pilot** (owner decision, T109). One typed dictionary (`lib/i18n/messages.ts`), no new library; English is the source, Hindi falls back key by key, and a page is marked `lang="hi"` only when every key is translated. Screens move their strings gradually | specs.md §0.5 |
| 2026-10-19 | **Suspension blocks sign-in at Supabase Auth; the database helpers also require an active account and academy** (security audit, T109). `current_user_role()` was deliberately NOT changed to return null for suspended users: many functions compare it with `<>`, and a null there would skip the check rather than refuse | AGENTS.md §10 |
| 2026-10-19 | **Touch targets: 44px on touch screens only** (`pointer-coarse:` in the button/input/select primitives), keeping desktop density; this applies §7.10 rather than changing the design system | AGENTS.md §7.10 |
| 2026-10-20 | **Simple step-by-step interface replaces the glass/sidebar look in workspaces** (owner decision, T113). At most 5 top tabs per role (bottom bar on mobile), Home = today's numbered steps, label → serif heading → one sentence sections, navy-on-white with a green action colour, after the owner's reference site. AGENTS.md §7.0 records the binding rules; the public site follows | Owner: "keep it step by step … understandable and simple" |
| 2026-10-20 | **Live meetings are sessions with a `meeting_kind`** (`one_to_one` / `batch`), not a second meetings table (T094, `0022_live_meetings.sql`). Media is LiveKit (SFU) over WebRTC. Rules are enforced in Postgres: the 120-minute daily cap per mentor (IST calendar day; scheduled, live and completed count their full scheduled length, cancelled don't; crossing midnight counts on both days; per-mentor advisory lock against concurrent bookings), 15–120 minute meetings, batch ≤ 100 students, and server-clock actual start/end. The room closes at the scheduled end (not +30 min as the spec said earlier). Batch students join listen-only and the mentor grants speaking or video. Attendance comes from signed LiveKit webhooks. No recording. Academy admins read only | User brief 2026-10-20 + `specs.md` §8a.4h (updated) + `AGENTS.md` §19 (no parallel implementation) |
| 2026-10-20 | **Academy admins schedule live meetings on behalf of a host mentor** (0023). `mentor_id` stays the host and the 120-minute day is the host mentor's, under the same lock, whoever books. Admins act only through SECURITY DEFINER functions that check "active admin of this session's academy" (`current_active_admin_academy_id()`). There is no direct write policy on `sessions` for admins. Admins co-host with the mentor's controls. They can't edit (they cancel and reschedule) and can't change a mentor's link or in-person sessions | User brief 2026-10-20 + `AGENTS.md` §10 (academy isolation is a security boundary) |
| 2026-10-20 | **Mentors may be independent** (no academy). Only a Super Admin invites them (`users.invite_mentor`). Academy admins stay inside their own academy. Moving anyone between academies drops their old batch memberships in the same transaction (0024). Independent mentors get Library, own content, content requests, profile and notifications; batch-based areas stay empty. Replaces "a mentor can't be left without an academy" | User requirement 2026-10-20 + `AGENTS.md` §10 |
| 2026-10-20 | **Meeting attendance = 75% of the scheduled duration in connected time** (0025). The union of LiveKit-webhook intervals, clipped to the scheduled window, finalized only after the end, stored in `session_attendance` (with seconds). A mentor's mark is kept. Replaces "present on join". Ended-early meetings are judged against the scheduled length (literal rule) | User requirement 2026-10-20 |
| 2026-10-20 | **Chat is stored and server-broadcast**; clients never publish LiveKit data. Reactions and raise hand go through server actions as well | Authorization + history after reconnects |
| 2026-10-20 | **Email: local = Mailpit only, hosted = custom SMTP required** (`docs/email.md`). An "invite sent" or "check your email" message means Auth handed the email to SMTP, not that it reached an inbox | Diagnosis 2026-10-20 |
| 2026-10-25 | Student news adds PIB's Ministry of Defence release listing, read through the same ASP.NET postback its ministry picker performs (two requests per hourly refresh) | PIB's RSS carries 0-1 Defence releases a day; the listing is public and official. If PIB changes the form, that source fails alone and is reported |
| 2026-10-25 | News images come only from photos embedded in the PIB release, loaded via next/image with one host+path remotePattern; no general image proxy | Real, relevant images without letting the server fetch arbitrary URLs |
| 2026-10-25 | Resources category tags use soft per-category tints (the text label is always present), as in resources_ref.png | User asked to reproduce the reference closely; status/category is never colour-only. Deviation from AGENTS.md §7.1 limited to these tags |
| 2026-10-25 | ~~Resource covers are illustrations (SVG)~~ — superseded the same day: each article has its own real photograph from Wikimedia Commons (public domain, CC0, CC BY-SA or GODL-India) showing objects or environments only — no people, faces, hands or human figures (user request, 2026-10-25), stored in public/images/resources/ with attribution in lib/content/resources/photos.ts, shown on the article page and in "Photo credits" on /student/resources. "Popular Resources" stays an editor's-picks list | User asked for genuine photographs instead of illustrations. Commons gives machine-verifiable licence and author data; Unsplash was unreachable from this network and Pexels blocks automated access. No readership data, so no popularity claims |
| 2026-10-25 | One appearance per resource per screen: Featured is excluded from the list below it, Popular picks never overlap Featured, Related skips previous/next, official-link blocks are not repeated across articles | User asked to remove duplicated entries and repeated information while keeping one canonical record and URL per resource |
| 2026-12-23 | **Problem set (T119): LeetCode-style OIR practice inside Practice, original questions only, opt-in platform leaderboard.** No new top tab (§7.0 keeps 5). Problem-set items are hidden from direct reads; students get them through `problem_*` functions that return the answer and solution only after a solve or a reveal. A solve after the solution never ranks. The leaderboard crosses academies but shows only first names of students who opted in, and the consent gate blocks under-18s without guardian consent | Owner request and choices 2026-12-23; owner declined copying other sites' sets ("Write original questions"); `docs/ssb-library-stage1-research-report.md` (no official question bank exists); AGENTS.md §10 (isolation: only opted-in first names cross academies) |
| 2026-11-14 | Students may publish mic + camera in every meeting; End meeting succeeds once the DB ends it, clients leave via a 10 s state check | Owner wants interactive batch sessions; End must not depend on the video service confirming the room delete |

| 2026-12-24 | **Redesign direction: A · Field Manual.** Owner compared three directions (A Field Manual, B Night Ops dark console, C Cadet Coach bright phone-first) on Home, Practice centre, the timed OIR test and the weekly contest, desktop and phone, and chose A. It refines the §7.0 look (warm paper ground, white cards, ruled rows, numbered steps); recorded in `AGENTS.md` §7.0. Next: every student page plus the public site, landing, sign-up, login and onboarding designed in A for approval before any build (T123) | The owner wants the best experience for aspirants and to approve the look before agents rebuild pages; A keeps the approved structure, so the build is a refinement, not a rewrite |
| 2026-12-24 | **Redesign goes page by page.** The bulk build of 62 pages in direction A (commits bc28eb2..24226f1: tests, lint and build passed) was rolled back at the owner's request. Each page now gets a fresh, improved design shown as images, desktop and phone; the owner approves it before that page is built. Starts with student Home. Earlier wording decisions stand: "Log in", "Get started", Assessments and Diagnostic under Practice | The owner wants to see and approve each page before any code changes |
| 2026-12-24 | **Student Home built in the approved Field Manual design.** New fields on the Home loader: saved SSB date and days to it, per-day journey progress, the first focus area. The Field Manual tokens (warm paper ground, step circles) apply only under a `.field-manual` page root, so other pages keep today's look until each is approved. The "Continue" button opens the set at its first unanswered question (existing behaviour); the countdown is hidden when no date is saved | Page-by-page approval means tokens cannot change app-wide yet |
| 2026-12-24 | **Student Practice built in the approved Field Manual design.** Page now also loads the open-assessment count and next due date, and the diagnostic date, from existing services. The resume button says "Continue at question N" because banks are not all word lists; the "15 seconds a word" hint from the mock was dropped | Only true, generic wording for every bank |
| 2026-12-24 | **Charts on Home and Practice.** Owner found the pages text-only and chose charts and visual progress. Added plain-SVG charts (no library): readiness radar (point position = state, never a score), progress rings, weeks-left bar, seven-day streak row (the last N days of the current streak, since only its length is stored), calendar leaf, donut, 5-week activity grid from the existing 84-day problem activity. Each is paired with the same number in words | Visuals must not invent data |
| 2026-12-24 | **Learn rebuilt with charts.** The page now shows overall lessons done, one next lesson (from the course whose area has the most to gain, else the started course), lessons done per area next to the readiness state, and every course with a ring and minutes left (from stated lesson lengths; hidden when none are stated). Areas with no course say "No course yet". Seen only with sample data | Hosted database still paused |
| 2026-12-24 | **Sessions rebuilt.** Attendance is present over present+absent from the student dashboard summary (hidden until a session is marked); the next session and seven-day strip come from the upcoming list; a failed attendance load never hides the sessions. Seen only with sample data | Hosted database still paused |
| 2026-12-24 | **Me rebuilt.** Each tile loads its own data (plan, readiness, assessments, diagnostic, notifications, preferences) and drops only its detail line when that fails. The radar gains a compact mode with no area names. Sign out reuses the existing logout action; the account menu keeps its own. Seen only with sample data | Hosted database still paused |
| 2026-12-24 | **Public landing page rebuilt in the approved design (v11).** New `components/landing/landing-examples.tsx` holds the example views (Home in miniature, five day rings, practice, feedback, progress); all are labelled "Example" and use no real or invented statistics, and the feedback example is marked AI-assisted. The page opts into the Field Manual tokens (`.site-public:has(.field-manual)` in `globals.css`). The hero side photo is a crop of the owner's reference image, saved as `public/images/landing/hero-students.jpg` (545px wide, may look soft on large screens; owner to supply a sharper one). Header and footer stay shared with the other public pages; the footer gained the line that AI feedback is not an SSB selection outcome. The e2e landing spec's headline and button names were updated; not run in this session | The owner approved v11 after eleven rounds of design images; the gold-and-navy reference style was set aside, so the design system is unchanged |
| 2026-12-24 | **Sign-up page rebuilt in the approved design.** New `components/auth/signup-aside.tsx` (left column) and `RoleCard` in `signup-form.tsx` replace the old account-type chips; the choice is a radio with a 2px border, tint and check, styled by `.role-card[data-active]` in `globals.css`. The h1 is now the aside's headline (the form's heading is an h2); on phones the form comes first. Validation, API call and messages are unchanged; the confirm-email screen is restyled. "No payment details" was left out of the copy because it cannot be verified here | The owner approved the design after viewing desktop, phone, the errors state and the confirm screen |
| 2026-12-24 | **Log-in page rebuilt in the approved design.** New `components/auth/login-aside.tsx`; the page uses the same two-column layout as sign-up (form first on phones). The form's heading is now an h2 (the aside holds the h1); redirect notices and sign-in errors are tinted alerts with an icon, field errors carry an icon. Redirects (`next`), messages, validation and the API call are unchanged. The aside's "Do this first" card is labelled as an example | The owner approved the design with the password-updated notice, wrong-password and empty-field states |
| 2026-12-24 | **Request-demo page rebuilt in the approved design.** New `components/public/demo-aside.tsx`; the page uses the two-column layout (form first on phones). Interest choices are `.role-card` labels around visually hidden radios, so keyboard and screen-reader behaviour is unchanged. Sent state is now a card with an h1. Validation, server action and messages unchanged. The "what a demo covers" copy is drafted wording for the owner to confirm | The owner approved the design with the academy, errors and sent states |
| 2026-12-24 | **Forgot-password page rebuilt in the approved design.** New `components/auth/forgot-password-aside.tsx`; two-column layout (form first on phones). The sent state keeps the neutral "If an account exists for…" message and the local-mailbox note. Logic and API call unchanged. The step texts are drafted wording | The owner approved the design with the expired-link, sent and error states |
| 2026-12-24 | **Reset-password page rebuilt in the approved design.** New `components/auth/reset-password-aside.tsx`; form gains a show/hide password button (aria-label, aria-pressed) and a "Use at least 8 characters" hint (matches `validatePassword`). Recovery-session check, update call and redirect unchanged. Known wrinkle: the aside's step 2 reads "Done: you are here." even when the link turns out expired | The owner approved the design with the expired and error states; the ready state was verified by unit tests only (no live recovery link locally) |
| 2026-12-24 | **Accept-invite page rebuilt in the approved design.** New `components/auth/accept-invite-aside.tsx`; the card (valid or incomplete) holds the page's only h1, the aside heading is a level-2 role heading. The button is still a plain `<a>` to `/auth/callback` (no prefetch of the one-time link). The unit test mocks the aside because jsdom cannot resolve its static photo import. Aside copy is drafted wording | The owner approved the design with the valid and incomplete states |
| 2026-12-24 | **Guardian consent (the 18+ step) removed.** App: deleted `/onboarding/consent`, `components/consent`, `lib/actions/consent.ts`, `lib/server/consent`, `types/consent.ts` and their tests; removed the student-layout and onboarding redirects, the consent panels on `/academy/students/[id]` and `/admin/users/[id]`, the meetings consent check, the contests `consent_required` code and the consent lines in sign-up, privacy and terms. DB: new `0051_remove_guardian_consent_gate.sql` replaces `consent_status_of`, `require_student_consent`, `require_my_consent` and `consent_notify_new_academy` with no-ops (table and data kept); catch-up SQL regenerated to 0051. `supabase/tests/workflow-check.sql` was rewritten for 0051 (T124) and passes: 557 checks on a throwaway Postgres 17 with all migrations applied (`VERIFIED`). 0051 also makes `set_my_date_of_birth` send no notification. Migrations 0045–0051 are still not applied to the hosted project | Owner instruction: "no guardian consent is required, remove that 18+ consent thing." Legal note (DPDP s.9) recorded in specs.md §8a.3d |
| 2026-12-24 | **Onboarding rebuilt in the approved design.** `/onboarding` now shows a two-step bar (About you / Quick check), one card and a one-line footer; `.flow-page:has(.field-manual)` gives standalone flow pages the paper ground. `PreferencesForm` (shared with `/student/profile`) gained an error banner, icons on field errors, full-width selects, and a full-width submit in onboarding mode only. Verified in the browser through a temporary preview route with sample data (deleted); the real route needs a signed-in student, which the paused hosted database prevents here | The owner approved design v2 (set-up step on desktop and phone, and field errors) |
| 2026-12-24 | **Privacy and terms rebuilt in the approved design.** `LegalPage` now takes `sections`, `intro` and `other` props and renders a sticky contents box with anchor links; both pages were converted with their wording unchanged, except the terms no longer ask for a date of birth. Checked in the browser on desktop and phone (6 sections, 7 contents links, no horizontal overflow). Bracketed placeholders and the legal review remain the owner's | Owner approved design v1 |
| 2026-12-24 | **Mentor Home rebuilt in the approved design.** `MentorHome` now uses the Field Manual look (numbered steps, warm first step, batches panel); `mentorSteps` and the data are unchanged, and the shared `NextSteps` (still used by Academy and Admin) was not touched. Checked on desktop, phone and the no-batch state through a temporary preview route with sample data (deleted); the real page needs a signed-in mentor, which the paused hosted database prevents here | Owner approved design v1 |
| 2026-12-24 | **Mentees rebuilt in the approved design.** New `components/mentor/mentee-list.tsx` (the academy `StudentTable` is untouched); `SectionLinks` gained an optional `badges` prop (used for the open-question count on Mentor's Questions tab); the shared toolbar and pagination are reused, with the search box given a 6px radius under `.field-manual`. Verified through a temporary preview with sample data on desktop and phone (deleted); the real page needs a signed-in mentor | Owner approved design v1 |
| 2026-12-24 | **Mentor Assessments tab rebuilt in the approved design.** New `components/mentor/assessments/assessment-lists.tsx` (`SetAssessmentsList`, `ReviewList`); the academy `DataTable` and shared tags are untouched. Verified on desktop and phone through a temporary preview with sample data (deleted); the real pages need a signed-in mentor. On a phone the Review list is one ruled panel rather than separate cards | Owner approved design v1 |
| 2026-12-24 | **Mentor Sessions rebuilt in the approved design.** New `components/mentor/sessions/mentor-session-list.tsx`; the shared `SessionAgenda` (Student and Academy) is untouched. The pill look for `SessionFilterTabs` is a CSS rule scoped to `.field-manual` so the Academy's tabs keep their style. Verified on desktop and phone through a temporary preview with sample data (deleted); the real page needs a signed-in mentor | Owner approved design v1 |
| 2026-12-24 | **Mentor Content tab rebuilt in the approved design.** New `components/mentor/content/content-lists.tsx` (`MyContentList`, `LibraryRows`) and a mentor-only `/mentor/library` page that fetches with the same `getLibrary` as before; the shared `LibraryList` (Student and Academy) is untouched. Category pills are a CSS rule scoped to `.field-manual`. Verified on desktop and phone through a temporary preview with sample data (deleted); the real pages need a signed-in mentor | Owner approved design v1 |
| 2026-12-24 | **Mentor mentee detail page rebuilt in the approved design.** New `components/mentor/mentee/mentee-sections.tsx` (Identity, JumpNav, Progress, Readiness, Practice, RuledRows); the page `/mentor/mentees/[id]` keeps its data calls and not-found handling. Reuses the shared score chart and `CategoryBars`; the shared progress and readiness views (Student, Academy) are untouched. Verified on desktop and phone through a temporary preview with sample data (deleted); the real page needs a signed-in mentor | Owner approved design v1 |
| 2026-12-24 | **Mentor assessment pages rebuilt in the approved design.** `/mentor/assessments/new`, `/mentor/assessments/[id]` and `/mentor/evaluations/[attemptId]` use white panels and the shared `Section`; `AssessmentForm`, `FeedbackForm` and `RatingFields` (mentor-only) are restyled with no change to behaviour; new `ReviewedFeedback` for a locked review (the student's `FeedbackView` is untouched). The "x of N students" line from the drawing was dropped (no data for it). Verified through a temporary preview of the forms (deleted); the real pages need a signed-in mentor | Owner approved design v1 |
| 2026-12-25 | **Mentor session pages rebuilt in the approved design.** `/mentor/sessions/new`, `[id]`, `availability` and `[id]/briefing/[studentId]` use white panels and the shared `Section`. `SessionForm` (mentor variant only; the academy variant keeps its old look), `AttendanceForm`, `AvailabilityEditor` and the briefing views are restyled with no change to behaviour; `MeetingPanel` takes the new look only when `role="mentor"` (student and academy unchanged). Live video room not redesigned. Verified through a temporary preview of the form, panel, attendance and summary (deleted); the full pages need a signed-in mentor | Owner approved design v1 |
| 2026-12-25 | **Mentor content form pages rebuilt in the approved design.** `/mentor/content/new`, `[id]`, `templates` and `requests` use white panels and the shared `Section`. `ContentForm` and `AssignmentPanel` (shared with admin) take the new look only when `mode="mentor"`; `FilePanel` gained an opt-in `bare` prop (admin and academy unchanged); `RequestForm` and `CopyTemplateButton` are mentor-only and restyled. Verified through a temporary preview of the forms (deleted); the full pages need a signed-in mentor | Owner approved design v1 |
| 2026-12-25 | **Mentor profile rebuilt in the approved design.** `/mentor/profile` and `MentorProfileForm` use white panels. Two forms now: the name saves to the account (`updateFullName`, unchanged); specialization and bio save to this browser only (`profile-storage`, unchanged) with a visible note, and no longer start with invented text. Moving them to the database remains a separate task. Verified through a temporary preview (deleted) | Owner approved design v1 |
| 2026-12-25 | **Mentor notifications rebuilt in the approved design.** `NotificationsPage` and `NotificationList` (shared by all four roles) take an opt-in `fieldManual` prop, passed only by `/mentor/notifications`; the other roles are unchanged. Behaviour (mark read, mark all, open link) is unchanged. "Mark all read" stays in the list's toolbar row rather than the page header. Verified through a temporary preview (deleted) | Owner approved design v1 |
| 2026-12-25 | **Mentor questions page rebuilt in the approved design.** `/mentor/questions` uses its own Mentees/Questions tabs (waiting count from the real list), white cards and a restyled `AnswerForm` (used only here). Behaviour unchanged. Not browser-checked with real data (needs a signed-in mentor); lint, unit tests, build and tsc pass | Owner approved design v1 |
| 2026-12-25 | **Mentor library item rebuilt in the approved design.** `LibraryItem` (shared with Student and Academy) takes an opt-in `fieldManual` prop, passed only by `/mentor/library/[id]`; content, file and link behaviour unchanged. Not browser-checked with real data; lint, unit tests, build and tsc pass | Owner approved design v1 |
| 2026-12-25 | **Academy Home rebuilt in the approved design.** `AcademyDashboard` (only used by `/academy`) now shows up to three attention steps, six numbers (adds sessions in the next 7 days) and the flagged list, all from the same real dashboard data. The This-week lists and score charts no longer appear on Home; their components (`upcoming-sessions`, `recent-activity`, `student-performance-chart`, `batch-performance`) are left in place, unused by Home. Not browser-checked with real data; lint, unit tests, build and tsc pass | Owner approved design v1 |
| 2026-12-25 | **Academy Students list rebuilt in the approved design.** `/academy/students` has its own tabs (Students/Batches/Mentors), a four-number panel and a new academy-only `StudentList` (table on desktop, cards on phones) with the unchanged row-actions menu; `AddStudentDialog` and `ImportStudentsDialog` take an opt-in `fieldManual` prop. `StudentTable`/`StudentStats` are untouched (other consumers). Search/filters and pagination keep their existing look inside the new page. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Academy Batches list rebuilt in the approved design.** `/academy/batches` mirrors Students: own tabs, a three-number panel and a new academy-only `BatchList` (table/cards) with the unchanged row-actions menu; `CreateBatchDialog` takes an opt-in `fieldManual` prop. `BatchTable`/`BatchStats` untouched (stats now unused by this page). Search/filters and pagination keep their existing look. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Academy Mentors page rebuilt in the approved design.** `/academy/mentors`: own tabs, restyled `AddMentorPanel` (pill choices; the filled button is the form's submit), ruled mentor list with dot+text status, outlined invite actions. `InviteMentorForm` (also used by Super Admin) changes only when `embedded`. The status wording "Added — not invited" is now "Added, not invited". Panel checked in the browser with sample data; the page itself needs a signed-in admin. The e2e spec `add-mentor-local` still matches its selectors but was not run | Owner approved design v1 |
| 2026-12-25 | **Academy batch detail rebuilt in the approved design.** `/academy/batches/[id]` uses the shared mentor `Section` panels (Mentors, Upcoming sessions, Students) with a simple ruled session list instead of the shared `SessionAgenda`. `BatchMemberPicker` takes an opt-in `emphasis` prop; `ConfirmActionDialog` (shared) takes an optional `triggerClassName` (dialog unchanged). Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Academy student detail rebuilt in the approved design.** `/academy/students/[id]` reuses the mentor mentee `Identity` and `ReadinessSection`; `Identity` gained optional `ariaLabel` and `extra` cells (mentor page unchanged). Shows batch, mentors, last login, account and the readiness profile; the Actions menu is the unchanged `StudentRowActions`. No new data added. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Academy Progress tab rebuilt in the approved design.** `/academy/performance`, `/assessments`, `/reports` share a new academy-only `progress-parts` (header with tabs, numbers panel, ruled rows) and the mentor `Section`; tables and stat/chart cards are no longer used by these pages (shared ones untouched). Reports keeps `CategoryBars`; the score-bucket bars are now drawn inline. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Academy Sessions pages rebuilt in the approved design.** List reuses the mentor `MentorSessionList` through new opt-in props `hrefBase` and `showMentor`; schedule page and session detail restyled (`SessionForm` academy variant unchanged); the live room page is untouched. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Academy Content tab rebuilt in the approved design.** Library mirrors the mentor library page with academy links; library item uses the existing `fieldManual` prop; Documents list/new and document detail use the mentor `Section` and `FilePanel bare`; `DocumentForm` gained opt-in `fieldManual`. Resources unchanged (already redone). Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Academy settings and notifications rebuilt in the approved design.** `SettingsForm` gained opt-in `fieldManual` (two panels, one Save, same actions); academy notifications now pass the existing `fieldManual` prop. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Super Admin Home rebuilt in the approved design.** `app/admin/page.tsx` now uses the Academy Home step pattern (`StepCircle`, `do-first`) and mentor `Section`; `NextSteps`, `ListPanel` no longer used here (shared components untouched). Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Super Admin People tab rebuilt in the approved design.** New `components/admin/people/people-parts.tsx`; the four pages use it with the mentor `Section`. The shared role/status/academy action dialogs, add-member form, toolbars and academy form dialog are unchanged (they inherit the Field Manual tokens), so the manage-account controls stay as buttons opening dialogs rather than the inline selects in the drawing. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Super Admin Content tab rebuilt in the approved design.** Nine pages restyled with `PageTitle`/`BackLink` (people-parts), mentor `Section` and academy `Rows`/`Row`; the shared editors and forms (`ContentForm`, `AssignmentPanel`, `CourseForm`, `AddItem`, `LessonEditor`, practice item form/list/timer, `RequestStaffActions`, toolbars and confirm dialogs) are unchanged and inherit the tokens, so they look close to, not identical to, the drawings. Page headings renamed: Library, Practice banks. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Super Admin Analytics and notifications rebuilt in the approved design.** `AnalyticsView` rewritten with `StatsPanel`, `Row`s and the mentor `Section` (its only consumer is the analytics page); notifications pass `fieldManual`. Not browser-checked with real data | Owner approved design v1 |
| 2026-12-25 | **Student notifications switched to the Field Manual look** via the existing `fieldManual` prop on `NotificationsPage` (same approved design as mentor, academy and super admin). Not browser-checked with real data | Owner request |
| 2026-12-25 | **Live video room restyled in the approved design** (`MeetingRoomPage`, `SessionInfoPanel`, lobby/waiting/ended panels in `MeetingRoom`, `MeetingSidePanel` container). Dark stage, toolbar, prejoin preview and all LiveKit/join logic untouched. Prettier reflowed the four edited files, so their diffs are larger than the real change. Not tried in a live call (no video service/db here) | Owner approved design v1 |
---

## 9. Technical Debt

| Introduced | Debt | Removed by |
|---|---|---|
| 2026-11-08 | Code comments in this side's files still cite the old migration numbers (0022–0033) for what are now 0034–0044 after the merge with gaurav-vv; file names, tests and status entries use the new numbers. `components/dashboards/dashboard-news.tsx` and `news-ticker.tsx` are kept but unused since the simple Home replaced the old dashboards | Comment sweep when those files are next touched |
| 2026-09-18 | ~~`/student`, `/mentor`, `/academy` (T020–T022 onward) had **no server-side auth guard**~~ — **CLOSED 2026-09-19** by `middleware.ts` (T013/T014). | T013 + T014 — done |
| 2026-09-18 | Screens built under this sequencing (T020–T052) read from isolated mock data modules, not a real backend, per `AGENTS.md` §8. **Still open** — auth (T013/T014) is real, but student/mentee/batch/evaluation/session/resource content is still mock, in-memory, and per-server-process rather than per-academy-isolated Postgres. | Full backend data migration — not scheduled as a task yet; needed before Phase 6's academy-isolation audit (T060) can pass |
| 2026-09-19 | ~~`/mentor/*` had the same no-auth-guard gap~~ — **CLOSED 2026-09-19**. The mentor→mentee *assignment* check (i.e. "is this actually your mentee") is still not real, since mentees are still mock data (see the row above). Evaluation/session mutations use Next.js Server Actions specifically so they mutate the real server-side mock state (not a client-only copy) — a real bug caught and fixed during T043/T044. | Auth guard: done. Real assignment scoping: same backend migration as above |
| 2026-09-19 | ~~`/academy/*` had the same no-auth-guard gap~~ — **CLOSED 2026-09-19**. Per-academy data isolation is still not real: there is exactly one academy in the mock dataset (`lib/mock/academy.ts`), so a second real academy_admin account would see the same mock students/batches/mentors as the first. All mutations (add student, assign batch/mentor, invite mentor, update settings) are Server Actions. | Auth guard: done. Per-academy isolation: same backend migration as above (`AGENTS.md` §10) |
| 2026-09-19 | Mentor invites are a hybrid: `inviteMentorAction` creates a **real** Supabase auth user (service-role `admin.inviteUserByEmail`, real email sent) so the person can actually log in as a mentor, but also pushes a matching row into the **mock** `lib/mock/academy.ts` `MENTORS` array purely so the existing mock-backed mentor list/dashboard/batch-assignment UI shows them immediately. `app/mentor/layout.tsx` flips that mock row from "invited" to "active" the first time the real mentor loads their own dashboard. This bridge is deliberate, not an oversight — documented in code comments in both files. | Same backend migration as the rows above; once academy data is real Postgres, drop the mock-array half of this function entirely |
| 2026-09-19 | Landing page's temporary "Preview (no login yet)" buttons on all three role cards were removed now that `/login`/`/signup` are real. | Done — removed in the same change that shipped T013/T014 |
| 2026-09-19 | Design system migration covered every page/component for the *material* system (glass tiers, colour, radius, shadow, shell) and the primary reference screens (all three dashboards, mentee detail, practice list pages) got the full new content-pattern treatment (`StatCard`/`ListPanel`/`PageHeader`). Secondary pages (batches, students, mentors, reports, settings, evaluations, sessions, resources detail, progress) were swept for token correctness and typography-scale consistency but still use ad-hoc `glass-regular` divs in places `StatCard`/`ListPanel` would be a cleaner fit. Dropdown menus (profile menu, `<Select>`) still use shadcn's default solid chrome, not an explicit `glass-thick` treatment. | A future T070-equivalent consistency pass — visually acceptable now, not yet swept against every §7.13 acceptance-test item on every screen |
| 2026-09-20 | T039 (5-Day SSB Practice Journey) module/day grid cards are hand-built `glass-regular` cards (matching Target SSB's reference layout) rather than the shared `StatCard`/`ListPanel` components used elsewhere in Practice/Resources. Content banks (OIR verbal/non-verbal MCQs, PPDT, interview/conference questions) are small realistic placeholder sets, not a production-scale content bank, and use the same localStorage-only, per-browser progress tracking as `lib/student/resource-completion.ts` (not account-scoped — same root cause as the row above). No mentor/academy visibility into a student's journey progress exists. AI feedback on journey submissions is not wired up (blocked on B3, same as T034). | Same future T070 pass could fold the day/module cards into `StatCard`; same backend migration as the rows above would make progress account-scoped; mentor/academy visibility and AI feedback are new scope, not yet a task |



| 2026-09-22 | ~~`lib/auth/session.ts` and `lib/supabase/middleware.ts` carried a temporary dev-only bypass (`x-day2-dev-bypass` header) added so `/student/resources/day-2` could be previewed locally without a configured Supabase project. It only activated under `NODE_ENV=development` for that exact path, but shipped no real user/session and was explicitly marked `TEMPORARY — remove before committing`.~~ — **CLOSED 2026-09-22**, both files reverted to their committed, bypass-free state (`git checkout`); confirmed no other reference to `x-day2-dev-bypass`/`DEV_BYPASS_PATH` remains in the repo. | Removed 2026-09-22 |
| 2026-09-20 | T039 (5-Day SSB Practice Journey) module/day grid cards are hand-built `glass-regular` cards (matching Target SSB's reference layout) rather than the shared `StatCard`/`ListPanel` components used elsewhere in Practice/Resources. Content banks (OIR verbal/non-verbal MCQs, PPDT, interview/conference questions) are small realistic placeholder sets, not a production-scale content bank, and use the same localStorage-only, per-browser progress tracking as `lib/student/resource-completion.ts` (not account-scoped — same root cause as the row above). No mentor/academy visibility into a student's journey progress exists. AI feedback on journey submissions is not wired up (blocked on B3, same as T034). | Same future T070 pass could fold the day/module cards into `StatCard`; same backend migration as the rows above would make progress account-scoped; mentor/academy visibility and AI feedback are new scope, not yet a task |
---

## 10. Deferred (not blocking the MVP)

5-Day SSB Mission programme · Groups · Leaderboard · Achievements · Career Guide · advanced live
classes · advanced events · advanced attendance · advanced messaging · advanced analytics · advanced
reports · AI Mentor · Mentor AI Assistant · Earnings · complex scheduling · full ERP · complex finance ·
automated billing · voice and video practice workflows.

---

## 11. Priority Queue

**Re-sequenced 2026-09-18** — auth (T013/T014) moved to just before the quality/security audits
instead of right after the public shell. Rationale: user wants to see and review the built-out product
end to end first; every screen below is built on isolated mock data per `AGENTS.md` §8 until real auth
lands. No screen may be presented as authorization-checked before then.

```text
1.  Repository inspection (T001)                                          [x]
2.  Development standards (T002)                                          [x]
3.  Design tokens + capsule primitives (T003, T004)                       [x]
4.  Base UI system (T005)                                                 [x]
5.  Public shell + landing (T010, T011)                                   [x]
6.  Student layout, no auth guard yet (T020)                              [x]
7.  Student onboarding + dashboard, mock data (T030, T031)                [x]
8.  Practice zone + submission (T032, T033)                               [x]
9.  Student progress, resources, profile (T036–T038)                     [x]
10. Mentor layout, dashboard, mentees, evaluations, sessions, profile
    (T021, T040–T045)                                                    [x]
11. Academy layout, dashboard, students, batches, mentors, reports,
    settings (T022, T050–T055)                                          [x]
12. Authentication (T013) + Role-based access (T014) — real Supabase auth + route guards        [x]
13. AI feedback + failure handling (T034, T035) ← blocked: B3            ← up next (needs decision)
14. Quality and security audits (T060–T066)
15. MVP polish (T070–T072)
```

---

## 12. MVP Ready Checklist

- [ ] Student completes the core practice loop
- [ ] AI feedback works, or fails safely without losing the response
- [ ] Mentor can review students and submit evaluations
- [ ] Academy can manage students, batches and mentors
- [ ] Role-based access enforced server-side
- [ ] Academy data isolation verified (IDOR tested)
- [ ] Critical error states work
- [ ] Responsive UI verified 320px → 1920px
- [ ] Accessibility basics verified with the glass effect applied
- [ ] Critical tests pass
- [ ] Production build succeeds
- [ ] No secrets exposed
- [ ] No mock data in production paths
- [ ] Every screen passes `AGENTS.md` §7.11

---

## 13. Update Format

Append an entry whenever meaningful development happens, and update the sections above in the same
commit:

```text
Date:
Task:
Status:
What changed:
What remains:
Blocker:
Next task:
```

Example:

```text
Date: 2026-09-20
Task: T032 — Practice Zone
Status: In Progress

What changed:
- Practice list and detail screens built on capsule primitives
- Response form implemented

What remains:
- Submission API integration
- Error handling
- Tests

Blocker:
- B4 (TAT/WAT/SRT/SDT timing rules undecided)

Next task:
- T033 — Practice Submission
```

---

## 13a. Update Log

```text
Date: 2026-10-25 (resources: stale TAT / Self Description thumbnails)
Task: T111 follow-up — user still saw the old photos of people on two cards
Status: VERIFIED — targeted tests (44), eslint on changed files, tsc; served URLs checked on the
        running dev server.

Cause: the people-free replacements had kept the old file names, so next/image's optimizer cache
and the browser cache (both keyed by URL) could keep serving the earlier photos.
Fix: understanding-tat.jpg → understanding-tat-story-notebook.jpg and
sdt-honest-self-description.jpg → sdt-self-description-journal.jpg (same people-free photos,
attribution unchanged); mappings updated in lib/content/resources/photos.ts; old files removed
(raw URLs now 404). New test asserts both cards render the new files and never the old ones.

Date: 2026-10-25 (resources: title in header, in-page search, sidebar alignment, thumbnail re-check)
Task: T111 follow-up — one search bar on Resources; every thumbnail people-free
Status: VERIFIED in tests/lint/typecheck/build (see below). NOT verified in a browser: the only
        running server (the user's `next dev` on port 3000) uses the hosted Supabase project and
        needs a real login; no scratch copies or config workarounds were used, per user request.

What changed:
- Workspace header: new optional `searchPageTitle` (WorkspaceLayout → WorkspaceHeader). On the
  search's own page (`pathname === searchAction`, i.e. exactly /student/resources) the header
  shows "Resources" as the page h1, level with the profile, instead of a second search field.
  Every other page (incl. other /student/resources/* routes) keeps the header search.
- /student/resources: its own heading row removed; the page opens with a full-width search bar
  (GET ?q=, keeps category + sort, back to page 1), then the tabs (All first), then Featured.
  Sidebar drops by the section-heading row at xl (`xl:mt-14`) so its first panel lines up with
  the cards; ResourcesSidebar gained an optional className (category pages unchanged).
- Thumbnails: all 24 re-checked at full size. officer-like-qualities.jpg (two Tejas jets) showed
  pilots in the canopies → replaced with vintage binoculars (Clem Onojeghuo, CC0, Commons
  File:Binoculars_(Unsplash).jpg); attribution updated in lib/content/resources/photos.ts. Now
  21 CC0, 1 public domain, 1 GODL-India, 1 CC BY-SA 4.0. No image shows a person.
- Tests: tests/unit/components/workspace-header.test.tsx (new), resources-pages tests updated
  for the new order and search form.

Date: 2026-10-25 (resources: tabs row + people-free thumbnails)
Task: T111 follow-up — full-width category tabs; replace all photos of people
Status: VERIFIED locally — 738 tests (1 opt-in live test skipped), lint, typecheck; production
        build of an identical copy of the working tree; browser check (production server,
        LOCAL Supabase) at 1536/900/390 px. The repo's own `next build` was not re-run because
        a separate `npm run dev` (hosted Supabase) was running on port 3000 and a concurrent
        build had broken a dev server earlier today.

What changed:
- /student/resources: "Resources" heading, then the category tabs in a full-width bar spanning
  both columns; the library and the right sidebar start below it, side by side (sidebar markup
  unchanged). Tabs scroll horizontally inside the bar on narrow screens.
- All 24 thumbnails replaced with object/environment photos (notebooks, pens, stopwatch,
  empty meeting rooms, ropes, maps, books, globe, INS Vikramaditya, Tejas): 20 CC0, 1 public
  domain, 2 GODL-India, 1 CC BY-SA 4.0; same file names; attribution regenerated in
  lib/content/resources/photos.ts. Each checked visually for people.

Not in scope, still contains a figure: the workspace sidebar's "Targeting Better Officers
Together" card image (public/academy/sidebar-card.jpg) shows a silhouette.

Date: 2026-10-25 (resources: header, photos, duplicates)
Task: T111 follow-up — simplify Resources header, real photographs, remove duplicates
Status: VERIFIED locally — 737 tests (1 opt-in live test skipped), lint, typecheck, next build;
        browser check on LOCAL Supabase (no console errors, no broken images, no mobile overflow).

What changed:
- /student/resources: banner + intro text removed; page opens with "Resources", the category
  tabs, then Featured. Featured items are not repeated in "All Resources" (count says
  "plus 4 featured above"); compact collapsed "Photo credits" list at the bottom.
- 24 real photos (one per article, no repeats) from Wikimedia Commons, licences verified via the
  Commons API: public/images/resources/*.jpg, lib/content/resources/photos.ts. SVG covers and
  components/student/resources/resource-cover.tsx removed; resource-photo.tsx added.
- Duplicates: audit found no duplicated article text (no shared sections or sentences). Removed
  repetition instead: Popular picks made disjoint from Featured; Related no longer repeats
  previous/next; official-link blocks trimmed to each article's own links (the full set stays in
  "Reading official notifications" and Recommended Reading); Recommended Reading no longer
  re-lists library articles; Current Affairs category page no longer repeats the Daily Current
  Affairs Quick Link; unused featured flag removed from interview-day-checklist.

Not changed (out of scope): /student/news and /student/resources/current-affairs remain two
views of the same shared feed (news integration untouched); article PDFs on the Downloads page.

Date: 2026-10-25 (resources + news images)
Task: T111 — Student Resources redesign (resources_ref.png) + dashboard news images/dates/sources
Status: VERIFIED locally — 729 unit/component tests (1 opt-in live test skipped by default),
        lint, tsc, next build; pages exercised in a browser against LOCAL Supabase (dev preview
        student). Hosted DB untouched; nothing committed.

What changed:
- Resources: lib/content/resources/* (24 articles in 6 categories, 6 printables, 17 videos,
  reading list) replaces lib/mock/resources.ts; lib/api/resources.ts (query/sort/paging, related,
  prev/next). New routes: /student/resources/{category/[category], downloads, downloads/[slug]
  (PDF), videos, reading, current-affairs}. Article page rebuilt. Illustrated SVG covers.
  lib/pdf/simple-pdf.ts: dependency-free PDF writer (Helvetica, A4, wrap, paging).
- Header search (WorkspaceHeader searchAction prop) submits to /student/resources?q= for students.
- News: PIB Ministry of Defence listing (allRel.aspx postback, ministry 33) gives ~88 Defence
  releases/month vs 0-1 in PIB RSS. Live check 2026-10-25: 90 items (87 PIB MoD, 3 UPSC), 24 with
  excerpts, 17 with their own photos, 0 failed sources. Photos only from
  static.pib.gov.in/WriteReadData/userfiles/image (next.config remotePatterns); topic fallback
  art (Navy/Army/Air Force/Exams/Defence) otherwise. Catalog cached 1 h in memory, last good copy
  kept on total outage. Fixed: release body is now #pibReleaseBody (excerpts were empty), unclosed
  date <span> in listing, &rsquo; etc. not decoded. /student/news and Daily Current Affairs share
  components/student/news-browser.tsx.

What remains / not verified:
- Indian Army, IAF and NDA sites fail TLS verification (UNABLE_TO_VERIFY_LEAF_SIGNATURE: their
  servers send an incomplete chain); Indian Navy, DRDO, Coast Guard, DD News, NewsOnAir timed
  out or reset. Not bypassed. Newspapers still excluded (licence terms, unchanged decision).
- The in-memory cache is per server instance (fine for one Node server; on serverless each
  instance refreshes hourly on its own).
- scripts/dev-local.mjs fails on Windows (execFileSync("npx") without a shell); worked around by
  setting the same env manually. tests/e2e/role-pages-local.spec.ts builds routes with
  path.relative, giving backslashes on Windows, so every page is reported as "redirected" there.
- One hydration warning seen once on a category page during first dev compile; not reproducible.

Date: 2026-10-25 (news feed)
Task: Latest Articles & News showed one article — root cause + All News page
Status: VERIFIED (687 tests; live fetch returns 4 real items today)

Root cause (supply, not display): PIB's RSS carries only its latest 20 releases across ~16
ministries (1 was Defence today); the Ministry of Defence site was rebuilt and its parser returns
0; and the 3 UPSC notices were all excluded from the card because the ticker used them.

What changed:
- lib/api/news.ts: one feed (buildFeed: canonical-URL + normalized-title dedupe, newest first,
  90-day stale cutoff); the card no longer excludes ticker items; English version of Hindi PIB
  Defence releases; PIB title parsing fixed (pages close <h2 id=Titleh2> with </h1>);
  queryFeed (category, search, Load more). New /student/news page; card "View all news (N)".
- Sources re-checked 2026-10-25 and NOT added (terms or robots): ThePrint, IDRW, Indian Defence
  Review, Hindustan Times, NDTV, NewsOnAIR, Times of India; unreachable: DD News, DRDO, Coast
  Guard, IAF careers, KSB. PIB's ministry-filtered listing needs a stateful ASP.NET form: not used.

What remains (needs a decision):
- 10+ items on most days needs either a small table + hourly job to keep PIB Defence releases
  as they pass through the 20-item feed (schema change → approval), or a licensed news feed (cost).

Date: 2026-10-25 (news)
Task: Student dashboard news — SSBcrack replaced by official sources, in-app reader
Status: VERIFIED (unit/component tests + live fetch of the real sources); not yet clicked
        through in a browser by a student account

What changed:
- lib/api/news.ts: SSBcrack feeds removed. PIB press releases added via PIB's own RSS, kept only
  when the release page names the Ministry of Defence; excerpt capped at 900 chars, no images.
  Stable ids + getNewsArticle (lookup only within our own cached catalog), failedSources.
- New /student/news/[id] reader (+ loading); panel and ticker now open it (no new tab).
- Not integrated (verified 2026-10-25): The Hindu / Indian Express (RSS terms: personal or
  non-commercial use only / syndication licence), Indian Army + IAF (broken TLS chain), Indian
  Navy (timeout), NTA (no feed), MoD (site rebuilt as a JS app with no public feed — the existing
  MoD parser now returns nothing; it degrades silently).
- PIB's feed ignores its Lang parameter and returned only Hindi items on 2026-10-25.

What remains:
- Decide whether to license a newspaper feed (syndication) if more volume is wanted.

Date: 2026-10-25 (final)
Task: Stabilize auth / reset / Add Mentor / migrations for end-to-end testing
Status: VERIFIED locally (unit + real local Supabase e2e). Hosted DB and SMTP NOT verified.

What changed:
- Found: Supabase stamps amr "otp" for reset and invite links (and "recovery" for PKCE), not
  "recovery"/"invite" as assumed earlier, so the callback's lost-next routing never fired.
  isPasswordSetupSession now matches real values; the callback honours an explicit next.
- /reset-password now requires an email-link session (reset/invite); a normal signed-in session
  is refused (e2e added).
- Invite path: a concurrent duplicate (Auth email_exists) is reported as an existing account,
  not "couldn't send".
- Verified locally: the cross-device token_hash Reset template works with PKCE (pkce_ token).
- docs/database-migrations.md (sequence, other-developer recovery, read-only hosted audit SQL);
  docs/email.md (no-domain limits, DNS steps, Secure password change).

What remains:
- Owner: hosted audit SQL, apply missing migrations by hand, SMTP with a verified domain.

Date: 2026-10-25 (night)
Task: Migration versions — duplicate 0022 resolved
Status: VERIFIED locally (history reconciled with the CLI; fresh-database apply + RLS check pass).
        Hosted database NOT changed.

What changed:
- 0022_fix_sessions_read_returning.sql → 0026_fix_sessions_read_returning.sql (re-runnable:
  create or replace function, drop policy if exists + identical policy). Matches the local
  history, which already recorded version 0026 = fix_sessions_read_returning (same SQL).
- 0026_mentor_onboarding.sql → 0027_mentor_onboarding.sql (re-runnable: add column if not exists,
  constraint and policy recreated identically). References updated (comments, log hint, docs).
- Local history: `supabase migration up --local` recorded 0027 (schema already present). No reset,
  no manual edits to supabase_migrations.

Decision:
- Version numbers are unique and follow the order history recorded on this machine:
  0022 = live_meetings, 0026 = the sessions_read fix, 0027 = mentor onboarding.

What remains:
- Hosted: read supabase_migrations.schema_migrations and check objects before applying anything.
  Never `db push` to a project with incomplete history.
- Other developers' local DBs that recorded 0022 = fix_sessions_read_returning (see below) need checking.

Next task:
- Owner: hosted migration audit (read-only queries in docs/status), then apply 0022–0027 as needed

Date: 2026-10-25 (evening)
Task: T110 — Add Mentor: manual profile + invite by email
Status: PARTIAL — VERIFIED locally (unit + real local Supabase e2e); hosted DB needs 0027; invites
        to real inboxes need custom SMTP (T106)

What changed:
- supabase/migrations/0027_mentor_onboarding.sql (renumbered from 0026): mentor_profiles.qualifications; academy admins
  may read their own mentors' mentor_profiles. Applied to the LOCAL database only.
- lib/server/academy-people/{service,repository,validation}.ts: addMentorManually (password-less
  account via service role, details, all-or-nothing), resendMentorInvite, revokeMentorInvite
  (deletes never-activated account), mentorAccess statuses, genuine invite-failure messages,
  audit via service role. findAccountByEmail: exact match instead of ilike ("_"/"%" wildcards).
- UI: AddMentorPanel (Invite by email | Add manually), MentorInviteActions, list statuses;
  Reports label "Not activated yet".
- Tests: add-mentor.test.ts (25), add-mentor-local.spec.ts (2, real local Auth + Mailpit);
  auth-flows-local.spec.ts selectors updated for the new panel (6 pass).

What remains:
- Owner: apply 0027 to hosted (after approval); custom SMTP; keep Email OTP Expiration = 3600 s.

Blocker:
- None for local use; hosted needs 0027.

Next task:
- Apply 0027 to hosted after approval

Date: 2026-10-25 (later)
Task: T106 — password reset email to real inboxes
Status: PARTIAL — code + tests VERIFIED; real delivery UNVERIFIED (needs owner SMTP + URL config)

What changed:
- Found: .env.local now points at the hosted project (ibdlhzdrchcggmtnwbyj.supabase.co), not the
  local stack, so Mailpit isn't involved. Its SMTP settings aren't visible without a dashboard
  login. Supabase's built-in mailer only sends to organization members, so other Gmail addresses
  won't receive resets until custom SMTP is enabled.
- app/auth/callback: reset/invite sessions (amr recovery|invite) go to /reset-password even when
  the link lost `next`. lib/supabase/middleware.ts: "/?code=…" or "/?token_hash=…&type=…"
  (Site URL fallback) is forwarded to /auth/callback. lib/auth/redirect.ts: isPasswordSetupSession.
- lib/api/auth.ts: console hint for email_address_not_authorized / SMTP failures / redirect
  errors. UI stays generic (doesn't reveal which emails have accounts).
- Reset page "link expired" copy now says only the newest link works.
- docs/email.md: provider values, dashboard steps, cross-device Reset template, real-inbox test.
- Tests: +8.

What remains:
- Owner: custom SMTP, Site URL + Redirect URLs, optional Reset template, then the real-inbox test
  in docs/email.md.

Blocker:
- Hosted Supabase SMTP configuration (owner action).

Next task:
- Owner real-inbox reset test

Date: 2026-10-25
Task: T094 — meeting experience pass + "create room failed: invalid token"
Status: PARTIAL — VERIFIED locally: unit/integration tests, build, and the real two-browser e2e
        (E2E_LIVEKIT=1) against a local livekit-server 1.13.10 incl. the new UI. LiveKit Cloud
        UNVERIFIED (blocked on a real API secret)

What changed:
- Root cause of "invalid token": LIVEKIT_API_SECRET in .env.local was the LiveKit Cloud dashboard's
  masked value (32 × "•"). Every JWT the server signed (createRoom, tokens) was rejected. Config,
  not code; no SDK or auth changes needed.
- lib/server/meetings/livekit.ts: invalidLiveKitConfig() (masked/placeholder/whitespace values,
  bad URL scheme) → treated as "not set up", logged by variable name only; describeProviderError()
  logs 401s as a key/secret mismatch. setHandRaised also stamps hand_at.
- lib/server/meetings/service.ts: viewer.name (profile) in MeetingView, startedAt in JoinGrant.
- UI: join-screen preview + mic level + device pickers + "You'll join as"; in-room device settings
  (incl. speaker where supported); speaker view with pinning; full screen; elapsed time and
  scheduled end; host raise-hand queue; "host muted your microphone" notice.
  New: components/meetings/{device-controls,prejoin-preview}.tsx.
- Docs: docs/live-meetings.md (UI, Troubleshooting).
- Tests: +16 Vitest (620 total, all pass): livekit-config 9, room-logic 3, service 1, prejoin
  integration 3. e2e extended (join preview + name, hand queue, host mute notice, speaker view +
  pin, device settings) and passing with two real Chromium browsers through the SFU.

What remains:
- Owner: real LiveKit key/secret in .env.local and the host env; then the two-browser e2e
  (E2E_LIVEKIT=1) against LiveKit Cloud, plus real-device checks (mobile Safari, Android Chrome).
- Post-session notes / private interview evaluation: needs a product decision + migration.

Blocker:
- LiveKit Cloud credentials (owner action).

Next task:
- T094 two-browser verification once credentials are fixed

Date: 2026-11-14 (later)
Task: Platform check-up + mentor profile to Postgres + workspace loading states
Status: VERIFIED by unit tests, an RLS check on the local DB, typecheck, lint, build
        (612 tests). Not click-tested in a browser.

Checked (read-only, against the project in .env.local = the HOSTED Supabase project):
- Hosted DB has the 0022–0025 meeting tables (live_meeting_messages/attendance/removals).
- LiveKit Cloud credentials in .env.local are real now and authenticate (listRooms OK).
- Hosted Auth: mailer_autoconfirm=true. Hosted SMTP settings could NOT be read from here
  (no Supabase access token), so real invite/reset delivery from hosted is UNVERIFIED.
- AI: no ANTHROPIC_API_KEY anywhere and the worker isn't deployed, so AI feedback/interview
  are not live (T101–T105 waiting on the owner).

What changed:
- Mentor profile: bio + expertise now save to mentor_profiles (0005) via
  lib/server/mentor/profile.ts + lib/actions/mentor.ts, not localStorage. Removed the invented
  default bio/specialization (AGENTS.md §2.5). lib/mentor/profile-storage.ts deleted.
  RLS verified on local DB: a mentor updates their own row, 0 rows for another mentor.
- app/student/loading.tsx, app/mentor/loading.tsx: skeleton on navigation (student had none).

What remains:
- Owner: confirm hosted Auth → SMTP settings + URL configuration + templates (docs/email.md),
  then send one real invite and one reset.
- Owner: Anthropic key + worker deploy (T101).
- Two-browser live meeting test against LiveKit Cloud (tests/e2e/live-meeting-local.spec.ts).
- Academy "Activities" nav item is still a "Soon" placeholder with no spec.
```

```text
Date: 2026-11-14
Task: Email templates + meeting start diagnosis
Status: Templates VERIFIED locally (reset + invite e2e); meetings BLOCKED on LiveKit secret

What changed:
- Branded invite/recovery/confirmation templates (supabase/templates), wired in config.toml.
- Mentor "can't start meeting": every LiveKit call fails "invalid token" because
  LIVEKIT_API_SECRET in .env.local is a masked "•••" value. missingLiveKitConfig now treats a
  masked/quoted value as unset, so the room says "Video meetings aren't set up" (test added).

What remains:
- Owner: real LiveKit secret in .env.local and in Vercel.
- Phone use = the Vercel deployment (https). Hosted Supabase is at 0004: needs 0005–0025,
  Auth SMTP + URL config + templates, Vercel env vars (see chat checklist).
```

```text
Date: 2026-11-14
Task: T106 email — links work from other devices; reset + invite verified end to end
Status: VERIFIED locally (browser test over the Wi-Fi address, real Gmail delivery)

What changed:
- Bug: app/auth/callback redirected to request.url's origin, which `next dev` reports as
  localhost. Opening a reset/invite link at another address (phone on Wi-Fi) landed on
  localhost → "site can't be reached" / "link expired". Now uses the Host header. Test added.
- supabase/config.toml: site_url, auth external_url and one redirect pattern come from
  supabase/.env (AUTH_SITE_URL / AUTH_EXTERNAL_URL / AUTH_REDIRECT_PATTERN; localhost defaults).
- next.config.ts: allowedDevOrigins = the LAN host in NEXT_PUBLIC_SUPABASE_URL (dev only).
- .env.local was missing SUPABASE_SERVICE_ROLE_KEY, so every invite failed ("Invites need the
  server's SUPABASE_SERVICE_ROLE_KEY"); set to the local stack's key.
- Verified (Playwright, http://<wifi-ip>:3000): reset → new password works, old refused;
  academy admin invites mentor → link → set password → /mentor.

What remains:
- Other people's devices off this Wi-Fi need the hosted project + its SMTP settings.
```

```text
Date: 2026-11-14
Task: T106 email — real delivery from the local stack via Gmail SMTP (owner request)
Status: PARTIAL — wiring done; real send UNVERIFIED until the owner adds a Gmail app password

What changed:
- supabase/config.toml [auth.email.smtp] reads SMTP_ENABLED/HOST/USER/PASS from supabase/.env
  (gitignored); supabase/.env.example committed, defaults to Mailpit (SMTP_ENABLED=false).
- NEXT_PUBLIC_LOCAL_EMAIL_DELIVERY=true hides the "sent to Mailpit" note (lib/supabase/env.ts).
- docs/email.md: Gmail walkthrough, limits, rollback.

What remains:
- Owner fills supabase/.env, restarts the stack, sends a reset to a real inbox.
- Email links point at 127.0.0.1/localhost, so they only work on the machine running the stack.

Blocker:
- Teammates must copy supabase/.env.example to supabase/.env, or `supabase start` refuses the
  config ("env(SMTP_ENABLED)" is not true or false).
```

```text
Date: 2026-11-14
Task: T094 meetings — student media + End meeting fixes (owner request)
Status: UNVERIFIED against real LiveKit (local .env.local secret is a masked placeholder);
        typecheck, lint, all unit tests pass

What changed:
- Students can use their own mic and camera in every meeting (batch too). Batch students join
  muted with camera on; the lobby shows camera/mic toggles to everyone. Hosts keep mute / turn
  off mic+camera / give back / remove. (lib/server/meetings/livekit.ts sourcesFor, meeting-room,
  room-stage, toolbar, side panel; specs.md updated.)
- End meeting: success once the database marks the meeting completed; deleting the LiveKit
  room is still tried 3x but a failure no longer traps the host in "Try again". Every client in
  the room polls the server every 10 s and leaves when the meeting is ended/cancelled.
- Found: LIVEKIT_API_SECRET in .env.local is 32 "•" characters (copied masked from the
  dashboard). Every server→LiveKit call returns 401 "invalid token" and joins can't work with it.
- Tests: new tests/unit/lib/livekit-grants.test.ts; end-meeting unit test and e2e expectation
  updated.

What remains:
- Owner: paste the real LiveKit API secret into .env.local, restart, re-run
  tests/e2e/live-meeting-local.spec.ts with two browsers.
- A student whose mic/camera the host turned off gets them back by rejoining (the restriction
  isn't stored). Track if it matters.

Blocker:
- None in code.
```

```text
Date: 2026-10-20 (evening)
Task: T094 meetings production pass + T106 invite fix
Status: Meetings verified locally with two real browsers; email local-only (real delivery needs owner SMTP)

What changed:
- End Meeting bug:
  - Root cause: the client chose "ended" vs "You left — rejoin" from LiveKit's disconnect reason
    alone, so ending (or the scheduled end, where every student's own timer disconnects them)
    could show "you left" for a meeting that was over.
  - endMeeting also reported success when the room couldn't be closed, and server→LiveKit calls
    had no timeout (the host could be stuck on "Working…").
  - Fix: the shell records "meeting over" before disconnecting (disconnectOutcome); ending reports
    failure with a retry; 6 s request timeout, 3 tries; overdue sweep in the webhook and worker.
- 0025_meeting_chat_attendance.sql (local only):
  - can_join_live_meeting; chat table + post_live_meeting_message (member/live/rate limited);
    provider-timestamped, order-independent events; live_meeting_connected_seconds (union,
    clipped).
  - finalize_live_attendance (75%), end_live_meeting (idempotent), finish_overdue_live_meetings,
    live_meeting_attendance_summary, live_meeting_audience_count, session_host_names.
- UI rebuilt per session_ref.png: info panel, paged grid, screen-share layout, dark toolbar
  (mic/cam/share/hand/chat/participants/reactions/more/leave/end), Participants+Chat panel, every
  state (connecting, reconnecting, host away, 5-min warning, device denied, errors).
  - Disabled controls state why.
  - Whiteboard, polls and breakout rooms are listed as "not available yet".
- Invite bug: re-inviting an existing address as a mentor returned "sent" while the account stayed
  a student / in another academy (Auth only re-sends). Now: re-send identical pending invites,
  refuse anything else with a clear message.
- Students now see host names (session_host_names), in lists and meeting pages.
- Tests:
  - SQL harness: 246 checks pass.
  - Vitest: 598/598.
  - Playwright: full suite 22 passed / 5 skipped (dev-preview/dev:local-only specs), including the
    two-browser meeting (media, chat both ways, reaction, hand, allow-to-speak, leave vs end,
    refusal after end, 75% → absent, outsider 404).
  - lint, typecheck and build pass.
  - The worker's typecheck can't run here (its deps aren't installed); only main.ts changed.

What remains:
- Owner: SMTP on the hosted project (docs/email.md); approve and apply 0022–0025 to hosted DBs.
- Whiteboard, polls, breakout rooms; admin editing of meetings; a test over a real network/TURN.

Blocker:
- Real email delivery needs provider credentials (owner).

Next task:
- Owner review of migrations 0024–0025, SMTP setup, then a real-network meeting test.
```

```text
Date: 2026-10-20 (later)
Task: T106 — "no emails are working anywhere"
Status: Local flows verified; real external delivery NOT verified (needs SMTP from the owner)

What changed:
- Diagnosis:
  - The app uses LOCAL Supabase.
  - Mailpit (supabase_inbucket) is running; the stopped services are unrelated to email.
  - Auth logs: 2 invites refused with email_exists, 2 accepted and sitting in Mailpit.
  - No reset request has reached Auth since 15:47.
  - A browser probe of forgot-password works (email in Mailpit).
- Root cause shared by both flows: local Supabase captures all auth email; no SMTP is configured.
  The UI's "Invite sent" / "Check your email" hid that.
- Fix: localMailboxUrl() + LocalMailboxNote. Local-only "not sent to a real inbox, open Mailpit"
  on the reset, mentor-invite and student-invite confirmations.
- docs/email.md: a one-minute diagnosis.
- Tests: e2e 15 passed / 1 skipped (incl. the LiveKit meeting), Vitest 568/568, SQL checks pass,
  lint, typecheck and build pass.

What remains:
- Owner: configure custom SMTP on the hosted project (or [auth.email.smtp] locally) to get real
  delivery, then verify a real invite and reset arrive.

Blocker:
- Real delivery needs provider credentials (owner).

Next task:
- Owner SMTP setup; then a real-inbox check.
```

```text
Date: 2026-10-20
Task: T106 — email delivery, independent mentors; T094 — real meeting test
Status: Done locally (verified); hosted SMTP is owner action

What changed:
- Root causes:
  - (1) The local stack has no SMTP: all invite and reset mail went to Mailpit
    (127.0.0.1:54324); 4 invites to Gmail addresses were sitting there.
  - (2) Mailpit loses mail on a container restart (today's 12:04 reset email was lost at 12:06).
  - (3) Code bug: a valid invite showed "This reset link has expired" (React StrictMode double
    effect raced establishRecoverySession). Fixed in lib/api/auth.ts.
  - (4) Isolation bug: academy moves left old batch_mentors/batch_students rows. Fixed by
    0024_independent_mentors.sql.
- Independent mentors:
  - Super admin invite form on /admin/users (inviteIndependentMentor, audited).
  - roleRequiresAcademy is now academy admins only.
  - Mentor dashboard notice.
  - specs.md §8a.1 updated.
- Shared requestOrigin() helper for invite links.
- docs/email.md (local Mailpit; exact hosted SMTP + URL settings), docs/live-meetings.md
  (attendance semantics), docs/DEVELOPMENT_LOG.md.
- Tests:
  - SQL harness §11 (200 checks pass).
  - Vitest 566/566 (new independent-mentor-invite tests; the recovery-race test; six tests updated
    for the new mentor rule).
  - e2e: academy invite, independent mentor, reset/expired/reused/tampered links — 6 passed ×3.
  - Real two-browser LiveKit meeting — passed.
  - lint, typecheck, build pass.
- Migration 0024 applied to the local Docker DB only.

What remains:
- Owner: configure custom SMTP + Site URL/Redirect URLs on the hosted project (docs/email.md),
  then confirm a real invite and reset arrive.
- Apply 0022–0024 to hosted databases (needs approval).
- Live meetings over a real network/TURN (LiveKit Cloud) not tested.
- Attendance has no minimum-time rule (only "joined").

Blocker:
- None locally. Real-inbox email needs provider credentials (owner).

Next task:
- Owner SMTP setup; then T094 tests over a real network.
```

```text
Date: 2026-10-20
Task: T094 — academy admins schedule and run live meetings
Status: In Progress (code + database rules verified; no real meeting verified yet)

What changed:
- supabase/migrations/0023_live_meetings_academy_admin.sql (forward-only, applied to the local
  Docker DB):
  - current_active_admin_academy_id().
  - admin_schedule_live_meeting(): batch or student must be in the admin's academy; the host must
    be an active mentor of that batch.
  - cancel_live_meeting(): host mentor or academy admin, not started, needs a reason.
  - start_live_meeting / end_live_meeting / record_live_meeting_event now also accept the
    academy's admins.
  - Removal policies for admins.
- Security fix found by the new SQL checks: the "may this caller act" test in
  cancel/start/end_live_meeting evaluated to NULL for non-admins (`not (x or NULL)`), which IF
  treats as "allowed". Mentor B could cancel academy A's meeting. Wrapped in coalesce(…, false);
  the check now passes. 0022's end_live_meeting had the same shape and is superseded by 0023.
- Server:
  - lib/server/meetings/service.ts: admin = co-host. Academy-scoped lookup, start/end/moderate,
    attendance with roles, room cap +1 host.
  - lib/server/sessions/service.ts: getAcademyScheduleFormData, scheduleAcademyMeeting,
    getAcademySession, cancelAcademyMeeting; actions in lib/actions/sessions.ts.
- UI:
  - /academy/sessions: "Schedule meeting", rows link to details.
  - /academy/sessions/new: the shared SessionForm with variant="academy" (host mentor picker,
    live room only).
  - /academy/sessions/[id]: meeting panel, End, Cancel (the shared dialog with an admin action),
    attendance.
  - /academy/sessions/[id]/room.
  - The room treats mentor and admin as hosts.
- Tests:
  - supabase/tests/workflow-check.sql §10 (+37 checks, all migrations 0001–0023, real RLS, run in
    a throwaway DB inside the local Supabase container): ALL CHECKS PASSED.
  - tests/unit/lib/live-meetings-access.test.ts: 13 new tests.
  - sessions-service.test.ts updated for the earlier no-RETURNING fix.
  - Unit 484/484 and integration 75/75 pass. npm run lint, npm run typecheck and npm run build
    pass.

What remains:
- A real two-browser meeting (needs LIVEKIT_* and a running LiveKit server).
- Admins can't edit a meeting (cancel and reschedule instead).
- Chat is not built.
- Apply 0022 and 0023 to hosted databases.

Blocker:
- None in code.

Next task:
- Manual two-browser test: mentor + student, then academy admin + student.
```

```text
Date: 2026-10-20
Task: T094 — Live meeting rooms (LiveKit / WebRTC): one-to-one and batch meetings
Status: In Progress (code complete and type-checked; no real meeting verified yet)

What changed:
- supabase/migrations/0022_live_meetings.sql (forward-only):
  - New sessions columns: meeting_kind, timezone, actual_started_at / actual_ended_at,
    ended_early, cancelled_at / cancelled_by.
  - guard_live_meeting trigger: server-owned columns, the 120-minute daily cap under an advisory
    lock, batch ≤ 100, the start window.
  - New tables: live_meeting_attendance and live_meeting_removals (RLS).
  - Functions: save_live_meeting (security invoker), start_live_meeting / end_live_meeting /
    record_live_meeting_event (security definer; the last is service role only).
  - Applied to the local Docker database. The cap (including midnight crossover), cancel freeing
    time, and rejection of client-set actual times and direct completion were verified with SQL in
    a rolled-back transaction.
- lib/server/meetings/{livekit,service,errors}.ts, lib/actions/meetings.ts:
  - 10-minute single-room tokens, identity = auth user id.
  - Moderation through RoomService.
  - Auto-finish after the scheduled end.
- app/api/livekit/webhook/route.ts: signature-verified attendance.
- Pages:
  - /mentor/sessions/[id]/room and /student/sessions/[id]/room.
  - New /student/sessions/[id].
  - Mentor session page: meeting panel, End meeting, who joined.
- components/meetings/*: lobby/waiting/outcome screens, host-led stage, participant list,
  reconnecting and device-denied states.
- Session form: "Live video room" mode (the default) and a one-student picker. The agenda shows
  "Live now". The dashboards link into meetings.
- Deps: livekit-server-sdk 2.19.1, livekit-client 2.22.3, @livekit/components-react 2.9.24 (exact).
- docs/live-meetings.md, scripts/livekit/livekit.dev.yaml, .env.example (LIVEKIT_*), README,
  specs.md §8a.4h, task.md T094.
- Fixed (pre-existing bug): scheduleSession used insert().select("id"). RLS's select policy
  (can_see_session) can't see a row its own INSERT … RETURNING creates, so scheduling failed with
  "new row violates row-level security policy". The id is now generated server-side with no
  RETURNING. Reproduced with SQL as a mentor on the local DB.

What remains:
- A real two-browser meeting against a running LiveKit server (needs LIVEKIT_* in .env.local).
- Webhook attendance needs SUPABASE_SERVICE_ROLE_KEY (local key) in .env.local.
- Chat (spec) is not built.
- Tests for token scope are not written (user asked for no tests this round).
- Apply 0022 to any hosted database.

Blocker:
- None in code. LiveKit credentials are needed to see video.

Next task:
- Manual two-browser verification, then T094 tests.
```

```text
Date: 2026-09-18
Task: T020, T030, T031 — Student layout, onboarding, dashboard
Status: Complete (verified)

What changed:
- app/student/layout.tsx, components/student/student-header.tsx, components/student/student-nav.tsx:
  Student shell with Dashboard/Practice/Progress/Resources/Profile nav (CapsuleSmall), notifications
  popover (empty state), profile dropdown menu. Installed shadcn dropdown-menu + popover.
- components/ui/capsule.tsx: added dashboard/resources/profile icons to the registry.
- app/onboarding/page.tsx, components/student/onboarding-form.tsx: onboarding form with validation,
  localStorage draft persistence, client-side completion flag.
- app/student/page.tsx: dashboard with zero-activity and populated (?preview=active) states.
- app/student/{practice,progress,resources,profile}/page.tsx: "coming soon" stubs.
- types/student.ts, lib/mock/student.ts, lib/api/student.ts: student domain contract + isolated mock
  data + API client per AGENTS.md §8/§9.

What remains:
- T032/T033 Practice Zone — blocked on B4 (timing rules).
- T021/T022 Mentor/Academy layouts not started.
- Real auth (T013/T014) — deferred by decision, not started.

Blocker:
- B4 (TAT/WAT/SRT/SDT timing rules undecided) blocks T032.

Next task:
- T032 — Practice Zone (needs B4 decided first).
```

```text
Date: 2026-09-18
Task: T032, T033, T036, T037, T038 — Practice Zone, submission, progress, resources, profile
Status: Complete (verified)

What changed:
- B4 resolved: standard SSB timing (TAT 30s/pic+4min write ×12+1, WAT 15s/word ×60, SRT 30min/60,
  SDT 15min/5). lib/practice/config.ts encodes it.
- types/practice.ts, lib/mock/practice.ts, lib/api/practice.ts: practice domain + mock content
  (12 TAT scenes as text descriptions — no image pipeline yet, B5 — + 60 WAT words + 60 SRT
  situations + 5 standard SDT prompts) + idempotency-keyed submission API.
- hooks/use-countdown.ts, components/practice/carousel-runner.tsx (TAT/WAT),
  components/practice/budget-runner.tsx (SRT/SDT), components/practice/practice-session.tsx:
  instructions → timed response → submit → confirmation flow, beforeunload guard while in progress,
  retry-safe error state that never loses responses.
- app/student/practice/page.tsx, .../psychology/page.tsx, .../psychology/[test]/page.tsx,
  .../interview/page.tsx: category → activity list → session pages.
- types/progress.ts, lib/mock/progress.ts, lib/api/progress.ts, app/student/progress/page.tsx:
  real Progress page (readiness, trend, skill areas, improvement areas, activity history).
- types/resources.ts, lib/mock/resources.ts, lib/api/resources.ts,
  components/student/resource-read-badge.tsx, resource-read-toggle.tsx,
  lib/student/resource-completion.ts, app/student/resources/page.tsx + [slug]/page.tsx: real
  Resources list/detail with a persisted (localStorage) read state.
- lib/student/profile-storage.ts, components/student/profile-form.tsx,
  app/student/profile/page.tsx: real editable Profile form, validated, localStorage-persisted.

What remains:
- T034/T035 AI feedback — blocked on B3 (AI provider decision, not yet raised with the user).
- T021/T022 Mentor/Academy layouts not started.
- Real auth (T013/T014) — deferred by decision, not started.
- Interview practice has no spec'd activities — left as an explicit stub, not fabricated content.

Blocker:
- B3 (AI provider undecided) blocks T034/T035 — the only remaining gap in the Student section.

Next task:
- Resolve B3, or move to Mentor (T021/T040+) / Academy (T022/T050+).
```

```text
Date: 2026-09-19
Task: T021, T040–T045 — Mentor layout, dashboard, mentees, evaluations, sessions, profile
Status: Complete (verified)

What changed:
- types/mentor.ts, lib/mock/mentor.ts (6 mentees, 3 evaluations, 2 sessions, mentor "Kavita Sharma"
  — same name as the student dashboard's mock upcoming session, for continuity), lib/api/mentor.ts
  (read-only client).
- lib/actions/mentor.ts: submitEvaluationAction, createSessionAction, cancelSessionAction as Next.js
  Server Actions with revalidatePath — NOT plain functions. A plain async function called from a
  Client Component would have mutated the client's own bundled copy of lib/mock/mentor.ts, invisible
  to every server-rendered mentor page. Caught this before shipping it; documented in both files.
- lib/mock/mentor.ts: menteeSummaries converted from a precomputed array to getMenteeSummaries(), for
  the same reason — a one-time .map() would have frozen stale evaluationStatus values.
- components/mentor/{mentor-header,mentor-nav}.tsx, app/mentor/layout.tsx: mirrors the student shell.
- app/mentor/page.tsx: dashboard (mentee count, sessions, pending evaluations, average score,
  attention list with stated reasons, today's schedule, progress overview, recent evaluations).
- app/mentor/mentees/page.tsx + [id]/page.tsx: list + detail (404 on unknown id; AI feedback section
  is an honest empty state, not fabricated, since T034 isn't built).
- app/mentor/evaluations/page.tsx + new/page.tsx, components/mentor/evaluation-form.tsx:
  idempotency-keyed submission, localStorage draft recovery per mentee.
- app/mentor/sessions/page.tsx, components/mentor/sessions-view.tsx: create/cancel, reflected
  immediately via router.refresh() + revalidatePath.
- lib/mentor/profile-storage.ts, components/mentor/profile-form.tsx, app/mentor/profile/page.tsx.

What remains:
- T034/T035 AI feedback — still blocked on B3.
- T022/T050+ Academy experience not started.
- Real auth (T013/T014) — deferred by decision, not started.

Blocker:
- B3 (AI provider undecided) — the only remaining Student-side gap; doesn't block Mentor or Academy.

Next task:
- Academy experience (T022, T050+), or resolve B3.
```

```text
Date: 2026-09-19
Task: T022, T050–T055 — Academy layout, dashboard, students, batches, mentors, reports, settings
Status: Complete (verified)

What changed:
- types/academy.ts, lib/mock/academy.ts (8 students, 3 batches, 2 mentors — one active, one
  invited-not-accepted — academy "Horizon SSB Academy", same name already used in the student/mentor
  mock data for continuity), lib/api/academy.ts (reads), lib/actions/academy.ts (Server Actions:
  addStudentAction, setStudentStatusAction, assignStudentBatchAction, createBatchAction,
  assignBatchMentorAction, removeStudentFromBatchAction, inviteMentorAction, updateSettingsAction —
  same Server Action pattern as lib/actions/mentor.ts, applied from the start this time).
- components/academy/{academy-header,academy-nav}.tsx, app/academy/layout.tsx: mirrors
  student/mentor shells.
- app/academy/page.tsx: dashboard (totals, alerts for unmentored batches / pending invites, students
  needing attention, batch performance, mentor overview, quick-action capsules).
- app/academy/students/page.tsx + [id]/page.tsx: list, add-student form, detail with batch
  reassignment and active/inactive toggle.
- app/academy/batches/page.tsx + [id]/page.tsx: list, create-batch form, detail with mentor
  assignment and member add/remove (removing preserves the student's own record, doesn't delete it).
- app/academy/mentors/page.tsx: list + invite form; invited mentors visibly distinguished from active.
- app/academy/reports/page.tsx: readiness distribution, batch performance, activity summary, mentor
  workload — each states insufficient data plainly rather than faking a chart.
- app/academy/settings/page.tsx: academy name / contact email / admin name, Server Action-backed.
- Added a third "Preview (no login yet)" button to the landing page's "For Academies" card, linking
  to /academy — matching the student and mentor ones already there.

What remains:
- T034/T035 AI feedback — still blocked on B3. This is now the only unbuilt MVP feature area.
- Real auth (T013/T014) — deferred by decision, not started.
- Phase 6 quality/security audits (T060–T066) — not started; the no-auth-guard gap across all three
  role areas is the main thing they'll need to close.

Blocker:
- B3 (AI provider undecided).

Next task:
- Resolve B3 (AI feedback), or move to T013/T014 (real auth) now that all three role UIs exist to
  wire it into.
```

```text
Date: 2026-09-19
Task: T013, T014 — Real authentication + role-based access control
Status: Complete (verified — build/lint/type-check + middleware smoke-tested; real signup/login not
yet click-tested in a browser by the agent this session, no Chrome extension connection)

What changed:
- Installed @supabase/supabase-js, @supabase/ssr.
- .env.local (gitignored): NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
  SUPABASE_SERVICE_ROLE_KEY — real project credentials, provided by the user.
- lib/supabase/{client,server,admin}.ts: browser/server/service-role Supabase clients.
- supabase/migrations/0001_init_auth.sql: user_role enum, academies + profiles tables, RLS
  (self-access + academy-member read), handle_new_user trigger (creates a profile, and an academy
  row for academy_admin signups, from auth signup metadata). User must run this in the Supabase SQL
  Editor — it is not applied automatically.
- types/auth.ts, lib/api/auth.ts: signUp/logIn/requestPasswordReset/updatePassword + validation.
- lib/auth/session.ts (getCurrentUserAndProfile), lib/auth/actions.ts (logoutAction Server Action),
  lib/auth/redirect.ts (dashboardPathForRole).
- lib/supabase/middleware.ts + middleware.ts (T014): maps /onboarding + /student → student,
  /mentor → mentor, /academy → academy_admin; unauthenticated → /login?reason=login_required;
  wrong role → /forbidden. Verified with curl (all four protected prefixes redirect correctly when
  logged out).
- app/forbidden/page.tsx, app/auth/callback/route.ts (exchanges the Supabase email-link code for a
  session, used by both password reset and mentor-invite acceptance).
- components/auth/{login-form,signup-form,forgot-password-form,reset-password-form}.tsx replacing
  the placeholder /login and /signup pages; added /forgot-password and /reset-password pages.
- Signup offers Student / Academy Admin only (Mentor is invite-only, per specs.md §8.5 — user
  decision, not inferred).
- Real mentor invites: lib/actions/academy.ts inviteMentorAction now calls
  admin.auth.admin.inviteUserByEmail (service-role client) to create an actual Supabase account and
  send a real invite email, in addition to the existing mock MENTORS entry (documented bridge — see
  Technical Debt). app/mentor/layout.tsx flips that mock entry from "invited" to "active" the first
  time the real mentor's own dashboard loads.
- Student/Mentor/Academy headers: real signed-in user's name (via getCurrentUserAndProfile) replaces
  the mock name constants; added a real "Log out" item to each profile dropdown (logoutAction).
- "Load demo data" / "Clear demo data": lib/mock/{mentor,academy}.ts snapshot their initial arrays
  at module load; Server Actions reset or empty the live arrays from that snapshot. Wired into
  Academy → Settings and Mentor → Profile. Student has no shared mutable mock state, so
  components/student/reset-local-data.tsx clears the relevant localStorage keys instead, on
  Student → Profile.
- Removed the three temporary "Preview (no login yet)" homepage buttons — real login/signup replace
  them as the entry path.

What remains:
- T034/T035 AI feedback — still blocked on B3. Only remaining MVP feature gap.
- Per-academy data isolation for students/mentees/batches/evaluations/sessions — still mock,
  in-memory, shared across every real account (Technical Debt). Needed before T060 can pass.
- User has not yet run the SQL migration or click-tested signup/login in a browser as of this
  entry — first attempt hit /forbidden because the migration hadn't been run yet (no profiles
  table), which is now understood and being retried with a fresh signup.

Blocker:
- B3 (AI provider undecided) — unrelated to auth, was already open.

Next task:
- Confirm real signup/login/logout work end-to-end in the browser (user testing in progress).
- Then resolve B3 (AI feedback), or scope the backend data migration needed to close the
  per-academy-isolation gap before Phase 6.
```

```text
Date: 2026-09-19
Task: App-wide design system replacement — "Glass Capsule" → "Apple-Inspired Glass UI v3"
Status: Complete (verified — build/lint/type-check clean; rendered-HTML checks on /, /login, /signup;
not yet visually confirmed in a live browser by the agent, no Chrome extension connection this
session — user should click through /student, /mentor, /academy to confirm)

What changed:
- User supplied a full design spec (`UI design.md`, repo root) and confirmed via direct questions:
  (1) applies app-wide, not just Academy Admin; (2) AGENTS.md §7 should be rewritten to make it the
  new binding system, superseding Glass Capsule in full.
- AGENTS.md §7 fully rewritten (tokens, app shell, page-header pattern, content patterns, typography,
  radius/shadow scale, responsive/accessibility/motion rules, screen acceptance test) plus two stray
  "capsule"/"navy" references elsewhere in the file corrected.
- app/globals.css rewritten: ink/surface/hairline tokens, --brand-accent (named to avoid colliding
  with shadcn's own --accent semantic slot), three glass tiers as plain CSS classes (glass-thin/
  regular/thick — stateful, so CSS not Tailwind utilities, same rule as before), radius scale wired
  into Tailwind's @theme (rounded-control/button/card/panel/pill), shadow-sm/md overridden to spec,
  shadow-glow-accent added, .nav-item / .filter-chip / .row-hover-tint state classes, .ambient-wash
  keyframe background. shadcn semantic tokens (--primary, --ring, etc.) remapped onto the new tokens.
- New shared layout: components/layout/{app-shell,sidebar,top-header,mobile-tab-bar}.tsx — one shell
  used identically by Student/Mentor/Academy layouts, replacing three separate per-role header/nav
  component sets (deleted).
- New shared content components: components/ui/{stat-card,page-header,list-panel,filter-chip,
  detail-header,status-tag,nav-icons}.tsx; empty-state/error-state/loading-state redesigned in place.
- Retired components/ui/capsule.tsx (CapsulePrimary/Secondary/Small) entirely — 9 call sites migrated
  to the new components (FilterChip for role/stage toggles, ListPanel/ListRow for lists, StatCard for
  metrics, a custom Link card for Today's Mission).
- Full-codebase sweep (56 files) for now-deleted token names (glass-surface, text-text-primary/muted,
  brand-navy*, bg-bg-base/ambient) — mechanical renames where safe, structural rewrites where the old
  Capsule API was in use. Verified zero remaining references by grep after each pass.
- Typography consistency pass: remaining old-scale headers (text-2xl page titles, text-sm section
  headers, text-xs stat labels) bumped to the new 28px/700 · 18px/600 · 11px/600 scale across the
  handful of secondary pages that hadn't already been rewritten with the new shared components.

What remains (see Technical Debt):
- Secondary pages (batches, students, mentors, reports, settings, evaluations, sessions, resources
  detail, progress) still use ad-hoc glass-regular divs in some spots rather than StatCard/ListPanel —
  visually consistent (same tokens) but not yet using the shared components throughout.
- Dropdown menus / <Select> still shadcn's default solid chrome, not explicit glass-thick.
- Live browser visual confirmation still pending (user to check).

Blocker:
- None for this task. B3 (AI provider) remains open and unrelated.

Next task:
- User to visually confirm the redesign in a browser.
- Then: AI feedback (B3), backend data migration for per-academy isolation, or a full T070-style
  consistency pass on the remaining secondary pages.
```

```text
Date: 2026-09-20
Task: T039 — 5-Day SSB Practice Journey (un-deferred, built)
Status: Complete (verified — build/lint/type-check clean; full signup-to-final-progress walkthrough
run against a production build via Playwright, zero client console/page errors; see Decisions
Register for two real bugs found and fixed during that verification)

What changed:
- Un-deferred by explicit user direction, referencing Target SSB (targetssb.in) for content/IA only
  (existing Apple-Inspired Glass UI v3 design system governs the actual UI — user said the visuals
  will be reconciled later). `specs.md` §3/§6.4a/§13 and this file's Decisions Register updated to
  record the reversal rather than silently building over the prior "deferred" status.
- `types/ssb-journey.ts`, `lib/mock/ssb-journey.ts` (day/module content — reuses `lib/mock/practice.ts`'s
  WAT/TAT/SRT/SDT item banks for Day 2's Practice modules instead of duplicating them), `lib/api/ssb-journey.ts`
  (typed read layer + a submission function for the new bank tests, kept separate from
  `lib/api/practice.ts`'s existing psychology-specific contract per AGENTS.md §19), `lib/student/ssb-journey-progress.ts`
  (localStorage completion store, same pattern as `resource-completion.ts`).
- `app/student/practice/page.tsx` rewritten as the 5-day overview (progress ring + Day 1–5 list),
  replacing the old flat Psychology/Interview category list.
- `app/student/practice/[day]/page.tsx` (module grid per day) and
  `app/student/practice/[day]/[module]/page.tsx` (generic module dispatcher: reading/info/practice
  bank/timed test/checklist/summary) — one dynamic route pair instead of ~30 near-duplicate pages.
- New components: `journey-progress-ring`, `module-progress-badge`, `bank-practice-runner` (untimed,
  self-paced, mcq or free-text), `mcq-test-runner` (new — timed MCQ test, mirrors `budget-runner.tsx`'s
  structure), `ssb-bank-test-session` (generic test-mode session wrapper, mirrors
  `practice-session.tsx`, reuses the *existing* `carousel-runner.tsx` for PPDT rather than duplicating
  it), `journey-final-summary`, `self-assessment-checklist`.
- `app/student/practice/interview/page.tsx` upgraded from a "coming soon" placeholder to a real
  practice bank (12 questions) — `components/student/coming-soon.tsx` deleted as now-unused.
- Day 2's Test cards and Day 4's Personal Interview card link to the *existing* Psychology/Interview
  routes (`href` override) instead of duplicating that flow; visiting the generic module URL for one
  of those directly now `redirect()`s to the real page instead of rendering empty content.
- `components/ui/nav-icons.tsx`: added `ssbDay`/`oir`/`ppdt`/`gto`/`obstacle`/`command`/`lecture`/
  `conference`/`checklist`/`finalProgress` to the icon registry (AGENTS.md §7.12 — string keys, not
  component references).
- `app/globals.css`: added `.mcq-option[data-selected/correct/incorrect]` modifier classes (plain CSS,
  not conditional Tailwind utilities on a `.glass-thin` base — AGENTS.md §7.12).
- Two real bugs found and fixed during manual verification (see Decisions Register for detail):
  (1) test-mode bank items were being included in progress totals via the wrong exclusion signal
  (`href` presence instead of `mode`), which also wrongly zeroed out Day 4's progress entirely; (2) a
  hydration mismatch (React error #418) in every localStorage-reading client component, fixed by
  moving the read into `useEffect` with an SSR-matching default instead of a `useState` lazy
  initializer.
- Verification method: production build + Playwright (not `npm run dev` — Turbopack's HMR websocket
  fails to complete its handshake in this sandboxed environment, which silently breaks all client-side
  hydration/interactivity in dev mode only; confirmed by reproducing the exact same broken-click
  symptom on the untouched, pre-existing signup form, then confirming it works correctly in a
  production build. Recorded here in case it resurfaces elsewhere in this environment). A disposable
  Supabase test account (`ssb-journey-check-<timestamp>@example.com`) was created during this
  verification and left in the project — no `SUPABASE_SERVICE_ROLE_KEY` was available this session to
  clean it up via the admin API; harmless, but the user may want to delete it from the Supabase
  dashboard.

What remains (see Technical Debt):
- Content banks are small realistic placeholder sets, not production-scale.
- Progress tracking is localStorage-only (per-browser, not account-scoped) — same root cause as the
  rest of Student's mock-data gap.
- No mentor/academy visibility into a student's journey progress.
- AI feedback on journey submissions: blocked on B3, same as T034.
- Day/module grid cards are hand-built rather than using the shared `StatCard` component.

Blocker:
- None for this task. B3 (AI provider) and the backend migration remain open and unrelated.

Next task:
- User to click through the journey in their own browser to confirm.
- Then: AI feedback (B3), backend data migration for per-academy isolation, or T070-style consistency
  pass (which could now also cover T039's day/module cards).
```

```text
Date: 2026-09-20
Task: T066 — Critical testing (started)
Status: In Progress

What changed:
- Installed Vitest 3 + @vitejs/plugin-react + jsdom + React Testing Library + user-event
  (unit/component tests), and @playwright/test + chromium binary (e2e). `vitest.config.ts`,
  `playwright.config.ts`, `tests/setup.ts` added. `npm test` / `npm run test:watch` /
  `npm run test:coverage` / `npm run test:e2e` scripts added to `package.json`.
- `tests/unit/lib/auth-validation.test.ts` (15 cases): validateEmail/validatePassword/
  validateSignupInput/validateLoginInput (`lib/api/auth.ts`).
- `tests/unit/lib/redirect.test.ts` (4 cases): `dashboardPathForRole`.
- `tests/unit/lib/middleware-role.test.ts` (6 cases): the route→role authorization mapping.
  Exported `roleForPath` from `lib/supabase/middleware.ts` (previously module-private) specifically
  so this P0 authorization surface has a direct unit test instead of only indirect coverage through
  `updateSession`. One case documents a **found-not-fixed latent gap**: `startsWith("/mentor")` /
  `startsWith("/student")` are unanchored, so a future top-level route like `/mentorship` would
  silently inherit that role's guard — logged here rather than silently patched, since changing
  matcher behavior wasn't in scope for a testing task.
- `tests/unit/lib/academy-isolation.test.ts`: documents (as passing assertions) that
  `STUDENTS`/`BATCHES`/`MENTORS` in `lib/mock/academy.ts` have no `academyId` field and are shared
  module-level arrays — direct evidence for the Technical Debt row below. `.todo` cases define the
  isolation behavior to enable once real per-academy data lands (T060).
- `tests/unit/components/login-form.test.tsx` (5 cases, RTL + mocked `lib/api/auth`/`next/navigation`):
  reason banners, submit → redirect (role default and explicit `redirectTo`), error display, and
  AGENTS.md §11's "student's input must survive any failure" for a network-error response.
- `tests/e2e/public-pages.spec.ts` + `tests/e2e/auth-guard.spec.ts` (9 cases): `/`, `/login`, `/signup`
  render logged-out; `/student`, `/mentor`, `/academy`, `/onboarding` (incl. nested paths) redirect to
  `/login?reason=login_required&next=<path>` when logged out; `/forbidden` itself is reachable. These
  run against the real middleware and a real (but unauthenticated) Supabase project via `.env.local`.
  Needed `baseURL: "http://127.0.0.1:3000"` (not `localhost`) and Chromium `--no-sandbox` in
  `playwright.config.ts` — `localhost` navigation hung/timed out for every route in this sandboxed
  dev environment even though the same routes responded in well under a second to direct HTTP
  requests; recorded here in case it resurfaces elsewhere.
- `tests/TEST_CASES.md`: full manual + automated test-case index across Auth & Authorization,
  Academy Isolation/IDOR, Student Practice Loop, and Mentor & Academy Workflows, each case tagged
  `VERIFIED`/`MANUAL`/`GAP`/`BLOCKED` with the reason stated, per AGENTS.md §20 ("never write a claim
  about implementation that has not been verified").
- `.gitignore`: added `/test-results`, `/playwright-report`, `/blob-report`, `/playwright/.cache`.
- Verified clean: `npm test` (32 passed, 5 todo), `npx playwright test` (9 passed), `npx tsc --noEmit`,
  `npx eslint .`, `npm run build`.

What remains:
- Not wired into CI yet — T066's acceptance criterion ("runs in CI and fails the build on
  regression") is not met until a pipeline exists to run `npm test` + `npm run test:e2e` on push/PR.
- Most P0/P1 cases in `tests/TEST_CASES.md` §§2, 4, 5 (real-account login/logout, role-mismatch
  `/forbidden` checks, onboarding, practice submission, mentor evaluation persistence, academy
  student/batch/mentor management) are still `MANUAL` — they need either a seeded second real account
  or are straightforward next unit-test targets (e.g. `isDuplicateName`/`assignStudentBatchAction` in
  `lib/actions/academy.ts`) not yet written.
- All of §3 (Academy Isolation/IDOR) is `GAP`, not testable until T060's backend migration.
- `STU-05`/`STU-06` (AI feedback + AI failure handling) blocked on B3, same as the feature itself.

Blocker:
- B3 (AI provider undecided) — blocks STU-05/STU-06 only, not the rest of this task.
- T060 backend migration (not yet scheduled) — blocks all of Academy Isolation/IDOR (§3) and MEN-02.

Next task:
- Wire `npm test` + `npm run test:e2e` into CI so T066's acceptance criterion is actually met.
- Pick off more `MANUAL` cases from `tests/TEST_CASES.md` as unit/component/e2e tests where they
  don't require a live second account or a blocked decision.
```

```text

Date: 2026-09-22
Task: Restore production auth + redesign Day 2 Resources UI
Status: Complete (verified)

What changed:
- lib/auth/session.ts, lib/supabase/middleware.ts: reverted to their committed, bypass-free state
  (`git checkout`) — removed a temporary dev-only auth bypass (`x-day2-dev-bypass` header) that had
  been added, out-of-process, purely to preview `/student/resources/day-2` without a configured
  Supabase project. Confirmed no other file referenced it. `/student/resources/day-2` now goes through
  the real Supabase session check + `roleForPath` student-role gate like every other `/student/*`
  route — no special-casing remains anywhere for this path.
- components/student/day2/day2-hero.tsx (new): hero section for `/student/resources/day-2` — title,
  plain-language explanation of Day 2, a TAT → WAT → SRT → SD/SDT flow visual (icons + arrows, CSS/SVG
  only, no stock imagery), Full Day 2 Practice shown as a separate combined option, and the real
  resource count (data-driven, not hardcoded).
- components/student/day2/day2-resource-explorer.tsx: added an "Explore the Day 2 Tests" category-card
  section (icon + short beginner-friendly definition + real per-category resource count + click-to-
  filter, overview-only so its counts never collide on-screen with the filtered-results counter) and a
  "New to Day 2?" recommended step flow (Learn → Examples → Practice → Timed → Feedback, mapped to the
  existing `purpose` taxonomy) inside the existing Start Here section. Renamed the type-browsing
  section from "Browse by Category" to "Browse by Type" now that "category" means TAT/WAT/SRT/SDT
  elsewhere on the page. Added a subtle staggered entrance animation (new `day2-rise-in` utility) to
  the category cards, Start Here grid and the filtered-results region (re-keyed per filter combination
  so it replays as a short transition on search/filter changes, not a full reload).
- components/student/day2/day2-resource-card.tsx: reduced badge density (verification status moved to
  a single top-right tag; access/login folded into one compact meta line, login badge shown only when
  actually required) and gave the external-link CTA a proper button-like glass affordance instead of a
  bare text link, per AGENTS.md §7.5's "avoid excessive badges" guidance. No resource data, URLs or
  descriptions changed.
- app/student/resources/day-2/page.tsx: now renders `Day2Hero` above `Day2ResourceExplorer`; kept the
  existing empty-state and back-link.
- app/globals.css: added `--motion-duration-entrance` token, `.day2-rise-in` (fade + 10px rise, one-
  time/re-triggerable entrance) and `.day2-flow-arrow` (2px-amplitude looping drift on the hero's flow
  arrows, within the §7.6 cap) — both neutralised by the existing global
  `prefers-reduced-motion: reduce` block, no separate reduced-motion handling needed.
- No changes to lib/mock/day2-resources.ts, lib/api/day2-resources.ts or types/day2-resources.ts — the
  curated dataset, its URLs and its descriptions are untouched (AGENTS.md §8/§13).
- Verified clean: `npx tsc --noEmit`, `npx eslint .`, `npx vitest run` (41 passed, 5 pre-existing
  todo), `npm run build`.

What remains:
- No `.env.local` exists in this environment (no Supabase project configured here), so the restored
  auth flow and the redesigned page could not be exercised in a real browser this session — only
  build/lint/type/unit-test verified. Needs a manual click-through against a real Supabase project
  before sign-off.
- This page (and this whole Day 2 feature) was built as an untracked side change — it has no T0xx
  entry in task.md. Not backfilled here; flagged so it gets a real task entry rather than staying
  permanently off-the-books.

Blocker:
- None for this change. Manual browser verification blocked only by missing local Supabase
  credentials, not by anything in the code.

Next task:
- Add a task.md entry for the Day 2 Resources feature (it predates this session and was never
  tracked) so future changes to it go through the normal task flow.
```

```text
Date: 2026-09-22
Task: T037a — Day 2 Resources information-architecture overhaul
Status: Complete (verified)

What changed:
- Rebuilt the IA from a single-page dump (57 resources on one screen) to a hub-and-spoke structure:
  `/student/resources/day-2` is now orientation-only (no individual resource is shown there), and each
  test gets its own page at `/student/resources/day-2/[category]` — `tat`, `wat`, `srt`, `sd-sdt`,
  `full-day` — showing only that test's resources. Invalid slugs 404 via `notFound()`.
- lib/day2/categories.ts (new): single source of truth for category labels, full names, one-line and
  beginner-explanation copy, the URL-slug↔`Day2TestCategory` mapping, and the category icon map — used
  by every Day 2 component instead of five separate ad-hoc `CATEGORY_LABELS` objects.
- components/student/day2/day2-visual.tsx (new): five small abstract line-art SVG compositions (one
  per category — a frame+story-line for TAT, stacked word-bars for WAT, a branching path for SRT,
  mirrored ellipses for SD/SDT, a connected-dot sequence for Full Day 2), built only from the existing
  ink/accent tokens — not stock imagery, not a reproduction of any copyrighted test material.
- components/student/day2/day2-hero.tsx (rewritten): lighter overview hero — title, "Understand ·
  Practice · Perform", a short plain-language paragraph, a real resource count. The detailed TAT/WAT/
  SRT/SD/Full Day 2 flow moved out into its own section (below) so the hero doesn't repeat it.
- components/student/day2/day2-journey.tsx (new): the TAT → WAT → SRT → SD/SDT → Full Day 2 flow —
  each node is icon + short name + full name + one-liner, linking straight to that category's page; a
  "+" connector (not an arrow) before Full Day 2 to signal "combination", not "sequence".
- components/student/day2/day2-beginner-path.tsx (new): the "New to Day 2?" 5-step guide (Learn → See
  Examples → Practice → Go Timed → Get Feedback) — informational now, not a filter control, since
  filtering moved to each category page; horizontal with arrows on desktop, vertical with down-arrows
  on mobile; ends in a CTA anchored to the category grid.
- components/student/day2/day2-category-grid.tsx (new): the 5-card "Explore the Day 2 Tests" grid on
  the overview page — visual + short/full name + explanation + a real, per-category resource count
  (computed from the live dataset) + "Explore Resources →", linking to that category's page.
- components/student/day2/day2-category-hero.tsx (new): per-category page header — breadcrumb
  (Resources / Day 2 / <test>), an explicit "← Back to Day 2" link, visual, title, one-paragraph "what
  is this test" explanation, and the real resource count for that category.
- components/student/day2/day2-category-explorer.tsx (new, replaces the deleted
  day2-resource-explorer.tsx): scoped to one category's resources only. Surfaces that category's
  curated `featured` resource as "Recommended starting point", groups the rest into Study
  Guides/Examples/Practice/Videos/Feedback by the existing `purpose`/`resourceType` fields (a group
  only renders if it actually has resources — SD/SDT has no Examples/Videos group, and that's shown
  honestly rather than padded), with its own search and group-filter chips.
- components/student/day2/day2-resource-card.tsx (redesigned): dropped the category badge (redundant —
  the page you're on already tells you the category), dropped the raw verification-status sentence and
  the separate login-required tag from the card face (kept as an underlying data field / folded into
  the "Verified"/"Needs verification" tag). Card is now: type icon + eyebrow, title, a 2-line-clamped
  description, one compact "Access · Platform · Purpose" metadata line, one CTA button. No resource
  data, URL, name, category, access, timing or verification value was changed — only what's printed on
  the card face.
- Deleted components/student/day2/day2-resource-explorer.tsx and its test file (superseded by the
  category explorer above) — confirmed nothing else referenced either file before removing.
- tests/unit/components/day2-category-explorer.test.tsx (new, replaces the deleted explorer test):
  featured/"Recommended starting point", group rendering (incl. a thin-category case with SD/SDT
  proving empty groups don't render), search + empty state, group-filter chip, and real-URL/new-tab
  link safety — all against the real curated dataset via `getDay2ResourcesByCategory`.
- No changes to lib/mock/day2-resources.ts, lib/api/day2-resources.ts or types/day2-resources.ts — the
  curated dataset, its URLs, names, categories, access info and verification status are untouched.
- Verified clean: `npx tsc --noEmit`, `npx eslint .`, `npx vitest run` (38 passed, 5 pre-existing todo),
  `npm run build` (all 6 Day 2 routes compile, including the new `/student/resources/day-2/[category]`
  dynamic segment).
- A real `.env.local` (Supabase project credentials) is now present in this environment (it wasn't
  earlier in the day) — confirmed via a local dev server that every `/student/resources/day-2*` route
  correctly 307-redirects to `/login` when unauthenticated, i.e. the real auth guard covers the new
  routes exactly like the rest of `/student/*`, including invalid category slugs (which redirect to
  login rather than leaking a 404 to an anonymous caller).

What remains:
- No Chrome browser automation was available this session (declined during setup), so the redesigned
  pages were not visually click-tested as an authenticated user — only build/lint/type/unit-test
  verified, plus the anonymous-redirect check above. A real logged-in walkthrough (navigation between
  pages, filters, external CTA buttons, mobile layout, console errors) is still needed before sign-off.
- Detail pages (`/student/resources/day-2/[category]/[slug]`) were deliberately not built — every
  curated resource is an external site/video/app with no useful additional EliteCadet-side context to
  show, so the card's CTA opens it directly, per the brief's own "don't create detail pages
  unnecessarily" instruction.

Blocker:
- None in the code. Only the lack of an in-session browser blocks the visual walkthrough.

Next task:
- A logged-in manual (or Chrome-automation) pass through all 6 routes once the user has reviewed this
  round of changes.
```

```text
Date: 2026-09-22
Task: T037a — Day 2 Resources, round 2: information-architecture + visual redesign
Status: Done

What changed:
- User visually inspected round 1 (previous entry above) and rejected it as "a database/resource dump
  rendered onto a page" — too much text on every card, verification/pricing badges dominating the
  visual hierarchy, all of a category's resources shown at once instead of true progressive
  disclosure. This entry is a full IA + visual overhaul, not a decoration pass, per the user's explicit
  brief (pasted in full in the requesting message).
- New third navigation level: a category page (`/student/resources/day-2/[category]`) no longer dumps
  every resource. It now shows "What do you want to do?" — a picker of only the sections that actually
  have a matching resource (Learn Basics/Examples/Practice/Videos/Feedback) — and only after the
  student picks one does `/student/resources/day-2/[category]?do=<section>` render that section's
  resources. Section choice is a real URL (`?do=`), so back/forward and deep-linking both work.
  New: `lib/day2/sections.ts` (single source of truth for the five sections + which resources match
  each, replacing the group logic that used to live inline in the old category explorer),
  `components/student/day2/day2-section-picker.tsx`, `components/student/day2/day2-resource-list.tsx`
  (search now scoped to one section, not the whole category).
- New generic flip card (`components/student/day2/day2-flip-card.tsx`), used for both the five Day 2
  test cards and every category's section cards — same fixed dimensions, same structure everywhere.
  Front: image/visual band + title + tiny subtitle + count + "Explore". Back (hover on desktop via
  plain CSS `:hover`; a dedicated "i" info-toggle button, independent of hover, for keyboard/touch):
  "What is X?" + one-sentence explanation + CTA. Flip mechanics in `app/globals.css`
  (`.day2-flip-card`/`.day2-flip-inner`/`.day2-flip-face*`), reduced-motion already covered by the
  existing global `prefers-reduced-motion` rule (transition duration zeroed for everyone).
- Five per-category accent colours introduced (`--day2-tat/wat/srt/sdt/full`, `DAY2_CATEGORY_ACCENT` in
  `lib/day2/categories.ts`) — a deliberate, scoped exception to `AGENTS.md` §7.1, recorded in the
  Decisions Register above. Applied only as a thin card-top line, icon tint, faint wash, hover border
  and that test's CTA (`.day2-cat-line`/`.day2-cat-icon`/`.day2-cat-wash`/`.day2-cat-hover` in
  `app/globals.css`) — never a full-card fill.
- `components/student/day2/day2-visual.tsx`: category marks now use `currentColor` for their primary
  strokes (previously hardcoded to `--brand-accent`) so the same five SVGs pick up each test's accent
  wherever they're placed, plus a `bare` variant for use inside a surface that already frames it (the
  flip card's visual band).
- `components/student/day2/day2-illustration.tsx` (new): the overview hero's one illustration — a
  notebook with a dotted ascent line to a summit marker, same line-art language as the category marks.
- `components/student/day2/day2-hero.tsx` (rewritten): shorter copy (title, three-word subtitle, one
  sentence), the new illustration, and a primary "Quick Start" CTA (Feature 3 below).
- `components/student/day2/day2-journey.tsx` (rewritten): shorter per-node text (`microLabel`, e.g.
  "Picture Stories" — new field on `DAY2_CATEGORY_META`), a connecting gradient line behind the nodes,
  each icon tinted with that test's accent.
- `components/student/day2/day2-beginner-path.tsx` (rewritten): the old 5-step numbered guide replaced
  with a single slim "Recommended for beginners" row (Learn → Examples → Practice) — Feature 1 from the
  brief's "up to 3 small premium features" — so the overview page stays short.
- `components/student/day2/day2-fullday-banner.tsx` (new): Full Day 2's own special treatment (brief
  §17) — the TAT→WAT→SRT→SD/SDT→Personal Interview chain and one "Start Full Day 2" CTA straight into
  its Practice section, shown above the normal section picker only on that one category page.
- `components/student/day2/day2-resource-card.tsx` (redesigned): dropped the "Verified"/"Needs
  verification" `StatusTag` and the Free/Freemium/Paid access badge from the card face entirely (brief
  §14–16 — that research/curation metadata still lives in `lib/mock/day2-resources.ts`, it's just not
  printed on the card). Card now shows: icon, a tiny purpose label (PRACTICE/LEARN/…), title, one
  clamped sentence, and a CTA — nothing else. The AI-feedback-confidence note (a genuine AGENTS.md §11
  safety disclosure, not research metadata) stays, shrunk to one line with the full statement in a
  native tooltip.
- `lib/day2/recently-viewed.ts` + `components/student/day2/day2-recently-viewed.tsx` (new) — Feature 2
  from the brief: a per-browser "recently viewed" strip on the overview page, backed by `localStorage`
  only (never sent to the server, never blocks navigation if storage is unavailable). Recorded on a
  resource card's CTA click.
- No changes to `lib/mock/day2-resources.ts`, `lib/api/day2-resources.ts` or `types/day2-resources.ts`
  — the curated dataset (URLs, names, categories, access info, verification status) is untouched, only
  which fields the UI prints changed, per the brief's own "DATA ≠ UI" rule.
- Deleted `components/student/day2/day2-category-explorer.tsx` and its test (split into
  `day2-section-picker.tsx` + `day2-resource-list.tsx` above); replaced its test with
  `tests/unit/components/day2-section-picker.test.tsx` (non-empty-only sections, thin-category case,
  links carry a `?do=` query) and `tests/unit/components/day2-resource-list.test.tsx` (section-scoped
  results, back link, search + empty state, no verification/pricing text on a card, real-URL/new-tab
  link safety).
- **Two real bugs found only by actually running the app in a browser** (not caught by `tsc`, ESLint,
  or Vitest) and fixed before sign-off:
  1. `[category]/page.tsx` (a Server Component) was passing the full section object — including its
     Lucide icon component reference and its `match` function — as a prop into the client
     `Day2ResourceList`, the exact Server→Client serialization violation `AGENTS.md` §7.12 warns about,
     just in the section hand-off rather than a nav icon. Threw at runtime ("Functions cannot be passed
     directly to Client Components…"). Fixed by passing only the section's `key` (a string) and having
     `Day2ResourceList` resolve the icon locally from `DAY2_SECTIONS`, matching the existing
     `lib/day2/categories.ts` pattern.
  2. `Day2RecentlyViewed` initially read `localStorage` via a `useState(() => …)` lazy initializer (the
     same pattern already used by `ResourceReadBadge`) — for a returning visitor with existing entries,
     this produces a real hydration mismatch (server necessarily renders nothing; client renders the
     strip), confirmed via a browser `pageerror` event. Fixed with `useSyncExternalStore`, whose
     `getServerSnapshot` always returns the same empty array so the initial client render matches the
     server exactly, with the real snapshot taking over immediately after hydration.
- Verified in a real, signed-up browser session (Playwright + system Chrome, no dev-only auth bypass):
  full `Day 2 → TAT → Practice → resource` and `Day 2 → Full Day 2 → Start Full Day 2 → Practice` flows,
  the SD/SDT thin-category case (only Learn Basics + Practice offered, matching its actual resource
  mix), section-scoped search + empty state, the "Recommended starting point" callout, hover-flip and
  its independent keyboard path (`Tab` to the info button, `Enter` toggles `aria-expanded`), the mobile
  tap-flip equivalent, the Recently Viewed strip appearing after opening a resource, and zero horizontal
  overflow at 1440/768/390px across all three hierarchy levels. Also `npx tsc --noEmit`, `npx eslint`
  (targeted paths), `npx vitest run` (45 passed, 5 pre-existing todo), `npm run build` (all Day 2 routes
  compile).

What remains:
- Nothing known-broken. The pre-existing technical debt entries above (mock backend data, per-academy
  isolation) are unrelated to this feature.



Date: 2026-09-21
Task: T039 follow-up — content depth + a "Continue where you left off" card
Status: Complete (verified — build/lint/type-check clean; Playwright walkthrough against a production
build covering the overview, a Day 1 practice module, Day 3's info cards, the self-assessment, and
the final progress page, zero console/page errors)

What changed:
- User feedback after reviewing T039: "make it more informative, take reference from Target SSB" plus
  a dev-mode load-time complaint. Load time was confirmed to be Turbopack's per-route first-compile
  cost in dev mode only (not a real bug — the production build already loads pages in ~100-200ms, per
  T039's own verification); switched the local server to production mode for review per user's choice.
- `SsbDaySummary.longDescription`: a 2-3 sentence paragraph per day (what actually happens, why it
  matters), rendered under the existing one-line description on each `[day]/page.tsx`.
- `SsbModuleDetail.context`: a short "why this matters" line for bank/checklist/summary modules
  (OIR/PPDT/WAT/TAT/SRT-practice, Personal Interview, Conference Questions, Final Self Assessment,
  Final Progress) — the equivalent of reading/info's existing `overview` for module kinds that
  otherwise jumped straight into the interactive UI with no context. Threaded through
  `BankPracticeRunner`/`SsbBankTestSession` as a new optional prop, rendered once above the item
  content.
- `SsbInfoContent.durationLabel` (e.g. "~10-15 min · Group of 8-10, no leader"): added to all 9 Day
  3/4 info-only modules (GD, Group Planning, PGT, HGT, Race, Lecturette, Individual Obstacles, Command
  Task, FGT) plus Mock Conference — shown on the day grid card and the module's own page. Card
  one-line descriptions for these same modules were also expanded to be more descriptive than a bare
  task name.
- `components/practice/continue-journey-card.tsx` (new): a "Continue where you left off" card on the
  Practice overview, visually mirroring the dashboard's existing "Today's Mission" card
  (`app/student/page.tsx`) rather than inventing a new style. Points at the first practice-mode bank
  module with incomplete progress (day/module order via a new `getContinueCandidates()` in
  `lib/api/ssb-journey.ts`), defaulting to the very first module (Day 1 OIR Practice) for a
  fresh/no-progress account, or a "every practice bank is done" state if all are complete. Follows the
  same SSR-safe-default-then-useEffect pattern as the rest of T039's progress components to avoid a
  hydration mismatch.

What remains:
- Same Technical Debt as T039 itself (mock content scale, localStorage-only progress, no mentor/
  academy visibility, AI feedback blocked on B3) — this was a content/informativeness pass, not a
  architecture change.
- Day/module grid cards are still hand-built rather than the shared `StatCard` component (unchanged
  from T039).

Blocker:
- None. B3 and the backend migration remain open and unrelated.

Next task:
- User to review the production-mode server in their own browser.
```

```text
Date: 2026-09-21
Task: Auth-callback fix + dev-preview restore (not tracked against a task.md ID — small fixes to
already-`[x]` T013/T014)
Status: Complete (verified — build/lint/type-check clean)

What changed:
- app/auth/callback/route.ts: now handles Supabase's token_hash+type email-link format (mentor
  invites, password resets) in addition to the PKCE code format it already handled. Fixes bug S49
  ("email authentication links not displaying properly, mentor login option missing").
- lib/actions/academy.ts, lib/api/auth.ts: redirectTo now points at the final destination directly,
  to match the token_hash email template variable.
- app/dev-preview/[role]/route.ts, lib/auth/dev-preview.ts, app/(public)/page.tsx: landing-page role
  "Preview" links restored as a dev-only real-auth sign-in (seeded demo account per role), gated on
  NODE_ENV !== "production". Not a bypass — creates a real session, so every downstream authorization
  check still runs.

What remains:
- Same as T013/T014's existing Technical Debt row — unrelated to this fix.


Blocker:
- None.

Next task:


- User review of this round; then, per the standing instruction for this task, no commit/push until
  they've inspected it.
```

```text
Date: 2026-09-23
Task: T037a — Day 2 Resources, round 3: visual/text refinement
Status: Done

What changed:
- User visually inspected round 2 and, while confirming the IA/UX direction was much better, asked for
  a further pass: aggressively less text everywhere, a genuinely new second-level taxonomy, slower/
  calmer animation, and — in their own words — more visual personality because the marks still read as
  "terrible and too boring." This is a refinement of round 2, not a re-architecture.
- **Text removed, by location:**
  - `/student/resources` Day 2 entry card: dropped its two-line description entirely — now icon +
    "Day 2" + "Explore Day 2 →", nothing else.
  - Day 2 overview hero: dropped the one-sentence description and the "57 curated resources…" line;
    "Understand. Practice. Improve." became "Understand → Practice → Improve" per the user's literal
    suggested hierarchy. `Day2Hero` no longer takes a `resourceCount` prop.
  - Day 2 overview footer: removed the closing "Not sure where to start? Start with TAT." paragraph —
    pure redundancy with the hero's own Quick Start button, which already goes to the same place.
  - Category hero (`Day2CategoryHero`): removed the full explanation paragraph and the resource-count
    line entirely — it's now just the visual + short label (e.g. "TAT") + a one-line full-name caption.
    The explanation still exists, just one level up, on the test card's flip-back. `Day2CategoryHero`
    no longer takes a `resourceCount` prop.
  - "Choose a Test" and "What do you want to do?" headings lost their subtitle lines (the heading
    already says what to do; the subtitle repeated it).
  - Full Day 2 banner: dropped the redundant "TAT → WAT → SRT → SD/SDT, back-to-back" sentence — the
    chain visual directly below it already shows exactly that.
  - "New to Day 2?" row: dropped its subtitle line, kept only the eyebrow + pills.
- **New second-level taxonomy** (`lib/day2/sections.ts`, fully rewritten): the previous
  Learn/Examples/Practice/Videos/Feedback split is now **Learn Basics / Practice / Tests / Videos /
  Articles / Feedback**, matching the user's explicit structure. "Examples" is gone as a section —
  verified against the real dataset that every resource tagged `purpose: "example"` also carries
  `learn`, `practice`, or `test-series`/`full-mock`, so nothing became unreachable; "Tests" now covers
  `resourceType: "test"` plus `test-series`/`full-mock` purposes, "Articles" covers
  `resourceType: "article"`. Recomputed real per-category counts confirm the new taxonomy stays
  non-empty and meaningful: TAT/SRT/full-day-2 get all 6 sections, WAT gets 5 (no Feedback), SD/SDT
  stays honestly thin at 3 (Learn Basics/Practice/Articles only — no Tests, Videos or Feedback,
  confirmed there's real data behind exactly those three and nothing invented for the rest).
- **Visual personality** (the "boring" complaint): replaced all five `Day2Visual` category marks
  (`components/student/day2/day2-visual.tsx`) with fuller illustrated scenes in the same line-art
  language rather than sparse geometric sketches — TAT gained a small landscape inside its picture
  frame, WAT gained a pen mid-stroke over its notebook, SRT gained a flag marking the chosen fork, SDT
  became an explicit silhouette-and-mirrored-reflection composition across a dashed axis, Full Day 2
  gained a finish-line flag at its last checkpoint. `.day2-cat-wash` (`app/globals.css`) changed from a
  flat 7% tint to a two-stop diagonal gradient (14%→4%) for more depth. The hero illustration's summit
  flag now has a slow (3.6s), ≤2px float (`.day2-illus-float`, respecting `prefers-reduced-motion` via
  the existing global rule).
- **Animation slowed and made more premium**, entirely scoped to Day 2's own CSS (`.day2-rise-in`
  entrance, `.day2-flip-*`, both already isolated from the rest of the app):
  `--motion-duration-entrance` 420ms → 520ms, `--motion-duration-flip` 480ms → 650ms, stagger
  increments 60ms → 90–100ms, and a new `--motion-easing-premium`
  (`cubic-bezier(0.22, 1, 0.36, 1)`) used for the flip transform instead of the standard, snappier
  `--motion-easing`. Flip cards also gained a small hover lift + shadow on the outer card (independent
  of the flip transform on the inner rotator, so the two don't fight) and the front visual now zooms
  ~1.08× on hover — the "reveal the accent, don't jump" interaction the brief asked for.
- Resource cards (`Day2ResourceCard`) gained `glass-hover-lift` alongside their existing accent-border
  hover, so they now lift + gain a stronger shadow on hover like the rest of the product's card pattern,
  not just a border tint.
- No changes to `lib/mock/day2-resources.ts`, `lib/api/day2-resources.ts` or `types/day2-resources.ts`,
  and no change to Supabase auth — confirmed both per the user's explicit constraints for this round.
- Updated `tests/unit/components/day2-section-picker.test.tsx` for the new taxonomy: TAT now asserts
  all six section labels present; the thin-category case now asserts SD/SDT shows Learn Basics/Practice/
  Articles and not Tests/Videos/Feedback (previously asserted against "Examples"/"Videos").
  `day2-resource-list.test.tsx` needed no changes — the "learn"/"practice" section keys it exercises
  were unchanged by the taxonomy rewrite.
- Verified in a real, signed-up browser session (Playwright + system Chrome, no auth bypass), across
  three separate accounts created this round: the trimmed Resources → Day 2 gateway, the trimmed
  overview hero/journey/beginner-row, all five flip cards' hover-flip after the slower transition
  settles, the TAT category page showing all six new sections, the SD/SDT thin-category case exactly as
  predicted from the real data, the WAT category page following the identical structure, the Full Day 2
  banner, and the two brand-new section types (Tests, Articles) rendering real, correctly-filtered
  resources for TAT. Zero console errors/warnings across the whole walkthrough. Confirmed zero
  horizontal overflow at 390px again after the layout changes. Also `npx tsc --noEmit`, `npx eslint`
  (targeted paths), `npx vitest run` (40 passed, 5 pre-existing todo), `npm run build` (all Day 2 routes
  compile).

What remains:
- Nothing known-broken.



- Merge with origin/main (this session) to pick up the T039 follow-up work built in parallel.
```

```text
Date: 2026-09-22
Task: Sync local main with origin/main
Status: Complete (verified)

What changed:
- git merge origin/main into local main: pulled in PR #2 (T039 content-depth follow-up, already
  logged above under 2026-09-21) alongside the two local-only commits logged directly above. No file
  overlap, clean merge, zero conflicts.
- npm install + npm run build verified clean post-merge (all 35 routes compile).
- This file (status.md) and task.md reviewed and reconciled against the merged code — see the two
  entries directly above, which were committed locally but never logged here or in task.md.

What remains:
- Two local commits from this merge (auth-callback fix, dev-preview restore) are not yet pushed to
  origin/main.




Blocker:
- None.

Next task:


- User review of this round; per the standing instruction for this task, no commit/push until they've
  inspected it.



- Push local main to origin so origin/main has the auth-callback fix and dev-preview restore too.
- Then resolve B3 (AI provider) — still the only remaining MVP feature gap.


```

Date: 2026-09-24
Task: T066 — test layer audit, missing tests, CI
Status: Partial (verified locally — 84/84 Vitest, 9/9 Playwright, lint and typecheck clean; CI not
yet run on GitHub)

What changed:
- Audit: unit (`tests/unit`) and e2e (`tests/e2e`) layers existed; there was no integration layer and
  no CI. Several client helpers and the logged-in half of the role guard had no tests at all.
- New unit tests: journey progress store, resource read state, `useCountdown`.
- New `tests/integration/`: `updateSession()` middleware with a faked Supabase client (wrong role /
  missing profile → `/forbidden`), practice and 5-Day Journey API clients against their real
  content, and `BankPracticeRunner` wired to the real progress store. New `test:unit` /
  `test:integration` / `typecheck` scripts.
- e2e: 6 of 9 specs timed out locally. Cause: parallel workers starving the dev server's per-route
  compile; the middleware itself was correct (`/student` → 307 to `/login` in 0.02s via curl). Fixed
  by using one local worker; CI serves the production build instead.
- `.github/workflows/ci.yml`: lint, typecheck, unit, integration, then build + e2e.

What remains:
- Push the branch, add `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` repo secrets,
  confirm the first CI run, and require the checks on `main` via branch protection.
- Logged-in e2e flows (student journey, wrong-role redirect in a real browser) still need seeded
  test accounts.

Blocker:
- None for this task. AI feedback tests remain blocked on B3.

Next task:
- Push and verify CI; then decide on seeded e2e accounts.

Date: 2026-09-24
Task: T073 — Academy shell + dashboard redesign
Status: Complete — awaiting user review (UNVERIFIED only for logged-in flow, see below)

What changed:
- New reusable Academy shell: `components/academy/layout/` (AcademyLayout, AcademyBrand, AcademyNavigation, AcademySidebarFooter, AcademyHeader, AcademyMobileNav); nav is config-driven (`lib/academy/navigation.ts`, unbuilt sections render disabled with a "Soon" tag). Desktop sidebar → icon rail on tablet → drawer on mobile
- Shared Academy components: `components/academy/shared/` (MetricCard, SectionHeader, StatusBadge, ProgressBar, ChartCard, DataTable, ActivityItem, QuickAction); EmptyState/LoadingState/ErrorState reused from `components/ui`
- Dashboard (`components/academy/dashboard/`) rebuilt over the existing data via `lib/academy/dashboard-view.ts`; Recharts added for the batch-readiness bar chart; `app/academy/loading.tsx` added
- Scoped `.academy-app` tokens in `app/globals.css`; 7 icon keys added to `components/ui/nav-icons.tsx`
- Verified: typecheck, eslint, 78 unit tests, `next build`; rendered in headless Chromium at 1440/820/390 px and 1440x640 — no horizontal overflow, no console errors, mobile drawer opens

What remains:
- Logged-in verification: `/dev-preview/academy_admin` needs `SUPABASE_SERVICE_ROLE_KEY` (not in `.env.local`), so the real `/academy` route was not exercised end to end; rendering was checked through a temporary harness route that was then deleted
- Existing Academy sub-pages (students, batches, mentors, reports, settings) pick up the new shell and white-card materials but were not visually reviewed
- Trend/radar/sessions widgets need data-contract approval first

Blocker:
- None

Next task:
- User review of the dashboard; no further Academy feature until approved

Date: 2026-10-03
Task: T073 — Academy dashboard rebuilt to match the reference layout
Status: Complete — awaiting user review

What changed:
- Layout now follows the reference: greeting + hero banner, 5 KPI cards, [performance line chart | assessment radar | today's tasks], [recent activity | batch performance | upcoming sessions], 5 quick actions
- Bar chart replaced by `StudentPerformanceChart` (Recharts line chart, 3 series with distinct dash patterns, 3/6-month range) and `AssessmentRadar` (academy average vs benchmark)
- New typed contract `AcademyAnalytics` (types/academy.ts) + `getAnalytics()` (lib/api/academy.ts), demo-backed by `lib/mock/academy-analytics.ts`; panels show "Demo data" while `source === "demo"`
- Today's Tasks now also derives "Sessions this week" and "Low performance alert" (<60% readiness) from existing data
- New shared pieces: IconTile, DemoBadge; ChartCard/SectionHeader gained `headerExtra`/`badge` slots

What remains:
- Backend tables for real analytics: monthly assessment scores by test type, per-skill rubric averages + benchmark, a sessions schedule
- Logged-in verification (still needs `SUPABASE_SERVICE_ROLE_KEY` for `/dev-preview`)

Blocker:
- None for the UI; real analytics blocked on the data model above

Next task:
- User review; no further Academy feature until approved

Date: 2026-10-04
Task: T074 — Academy Students management page
Status: Complete — awaiting user review

What changed:
- `/academy/students` rebuilt: KPI row (also quick filters), search + status/batch/mentor/performance filters + sort, responsive table (cards on phones), paginated (20/page), row actions menu, Add Student dialog with validation + toast
- Filtering is server-side and URL-driven (`?q=&status=&batch=&mentor=&performance=&sort=&page=`) via the pure `lib/academy/student-list.ts` (parse → join → filter → sort → paginate); the same params become WHERE/ORDER BY/range when students move to Postgres
- Row actions limited to what the backend supports: view, change batch (mentor follows batch), mark active/inactive. "Edit student" and "Assign mentor" deliberately not shown (no update-name action; mentor is derived from the batch)
- Removed the old inline `add-student-form.tsx` (replaced by the dialog)
- Tests: `tests/unit/lib/academy-student-list.test.ts` (10 tests); typecheck, lint, 90 unit tests pass; browser-verified search, combined filters, clear, add (validation, duplicate, success), change batch, mark inactive, empty and no-results states, no overflow at 390/820/1100/1440

What remains:
- Students are NOT in Supabase (schema has only `academies` and `profiles`); data is the in-memory layer in `lib/mock/academy.ts`. A `students` table (+ email/created_at) is needed for real persistence, "Recently added" (currently insertion order) and Add-by-email
- Logged-in verification of the real `/academy/students` route (needs `SUPABASE_SERVICE_ROLE_KEY` for `/dev-preview`); verified through a temporary harness page, since deleted

Blocker:
- None for the UI

Next task:
- User review; Batches MVP blocked on a data-model decision (see Decisions Register)

Date: 2026-10-04
Task: T075 — Academy Batches management (Supabase-backed)
Status: Complete in code and tests — NOT yet run against a live database (migration must be applied first)

What changed:
- Migration `supabase/migrations/0003_batches.sql` (see Decisions Register)
- `/academy/batches` rebuilt: summary cards (total / active / without mentor, from COUNT queries), search + mentor + status filters + sort, server-side pagination (20/page, range queries), responsive table → cards, row menu (edit, assign/change mentor, archive/restore with confirmation), Create Batch dialog (name, mentor, start date), loading skeleton, empty / no-results / error (with retry and "run the migration" guidance) states
- Data layer: `lib/api/batches.ts` (reads, boundary-validated rows), `lib/actions/batches.ts` (create/update/mentor/status; admin check + server validation + RLS; success only after Postgres confirms), pure helpers `lib/academy/batch-validation.ts` and `batch-list.ts`
- New shared pieces: `useUrlFilters` hook, SearchField, FilterSelect, Pagination, RetryErrorState (Students keeps its own copies; it can adopt these later)
- Removed the old inline `create-batch-form.tsx`
- Tests: 26 new unit tests (validation, URL params, and the server actions/queries against a mocked Supabase client asserting the exact filters, scoping and writes); UI verified in a browser through a temporary harness (no real session)

What remains:
- Apply 0003 in the Supabase SQL Editor, then test end to end as a real academy admin (see checklist in the hand-off)
- Student counts per batch and student-based summary cards need a `students` table with `batch_id`
- Batch detail page, delete (deliberately omitted), Students/Dashboard still on in-memory batches

Blocker:
- Needs the migration applied and a signed-in academy admin to verify against live data

Next task:
- User review

Date: 2026-10-07
Task: T080 — Phase 1: Authentication + Users + Roles + RBAC (platform brief, specs.md §8a)
Status: Complete in code and tests. NOT yet run against a live database (migrations must be applied first)

What changed:
- Migrations `0004_super_admin_role.sql` and `0005_users_rbac.sql` (see Decisions Register, including the two security fixes)
- `types/auth.ts`: `super_admin` role, `UserStatus`, `ROLE_LABELS`; `lib/auth/redirect.ts`: super admin → `/admin`
- `lib/supabase/middleware.ts`: anchored `/admin` → `super_admin`; a suspended account is signed out on its next protected request (`/login?reason=account_suspended`); `lib/api/auth.ts` refuses a suspended login
- Backend modules: `lib/server/permissions/rbac.ts` (role → permission rules, workspaces), `lib/server/auth/guard.ts` (`requireRole` for pages, `authorize` for actions), `lib/server/users/{validation,repository,service}.ts` (list/search/filter/paginate, detail, role change, suspend/reactivate, audit), `lib/actions/users.ts`
- UI (`/admin`, "Super Admin" role label in sidebar and header): Dashboard (real totals and newest accounts), User Management (search, role/status filters, sort, pagination, responsive table → cards), user detail (account info, change role and suspend/reactivate behind confirmation dialogs, account history); loading, empty and error states
- Dev preview gains a Super Admin account; its role is now passed via `app_metadata`
- Removed: the earlier per-area grant implementation (never merged, never applied)
- Verified: lint, typecheck, build clean; 221 Vitest tests pass (Node 22 semantics); running dev server — public pages 200, every workspace incl. `/admin` → `/login` when signed out, `/administration` not caught by the guard, suspended-login message renders; UI reviewed in a browser through a temporary sample-data harness (deleted, not committed), with no console errors from the new code

What remains:
- Run 0004, then 0005, in the Supabase SQL Editor; bootstrap the first super admin (SQL in the 0005 header)
- Live check with real accounts: role change, suspend → signed out → can't log in, reactivate, audit entries, non-super user refused by RLS when calling the API directly

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T076 (same day, below)

Date: 2026-10-07
Task: T076 — One workspace shell for every role
Status: Complete (verified locally)

What changed:
- `components/academy/layout/academy-{brand,navigation,mobile-nav,sidebar-footer,header}.tsx` moved to `components/layout/workspace/workspace-*.tsx` with generic props (workspace label, role label, display/context names, search and profile labels); new `WorkspaceLayout`; `lib/navigation/workspace.ts` holds the nav item type and active-link rule
- `AcademyLayout` is now a thin configuration of `WorkspaceLayout`; `app/student/layout.tsx` and `app/mentor/layout.tsx` switched from the glass `AppShell` to it
- PR #8 merged into this branch: `/admin` now uses `WorkspaceLayout` (Super Admin wordmark; Academies/Content/Analytics shown as "Soon"), and the old glass `AppShell`/`Sidebar`/`TopHeader`/`MobileTabBar` are deleted (no remaining users)
- `app/globals.css`: `.academy-app/.academy-sidebar/.academy-nav-item` → `.workspace-*`, comment updated; `AGENTS.md` §7.3 decision note
- Verified: lint, typecheck, tests (171) and build clean. The real Student, Mentor and Academy layouts and dashboards were rendered through a temporary harness (deleted): navy sidebar with the role in the wordmark, role label in the header, mobile drawer opens with the right links, no horizontal overflow at 375px, no server errors

What remains:
- Student/Mentor dashboards still greet with mock names ("Aditya", "Kavita") from `lib/mock/*`. Pre-existing; removed when those dashboards move to real data (T088)

Blocker:
- None

Next task:
- T081 — Phase 2: Academies + Academy Admin

Date: 2026-10-08
Task: T081 — Phase 2: Academies + Academy Admin
Status: Complete in code and tests. NOT yet run against a live database (migration 0006 must be applied)

What changed:
- Migration `0006_academies.sql` (see Decisions Register)
- `lib/server/academies/{validation,repository,service}.ts`, `lib/actions/academies.ts`; `checkAcademyChange` rule in `lib/server/users/validation.ts`; new permissions `academies.manage`, `academy.update_own`
- Super Admin: `/admin/academies` (search, status filter, sort, pagination, member counts, create dialog) and `/admin/academies/[id]` (details, edit, suspend/reactivate, add member by email with role, remove student, history); "Academies" nav item live; "Change academy" on user detail
- Academy Admin: `/academy/settings` reads and writes the real academy (name, description, contact email/phone, logo link) plus their own name
- Suspension: `lib/auth/blocked.ts` shared by middleware and login; `academy_suspended` login message
- Shared `ConfirmActionDialog` (takes a bound Server Action)
- Tests: 261 Vitest tests pass (new: academies validation/service, blocked reason, academy-change rule, middleware and login academy-suspension cases)
- UI reviewed locally with sample data through a temporary harness (deleted); screenshots in `docs/screenshots/phase-2/`

What remains:
- Apply 0006 after 0004/0005; live check: create academy → add an admin, mentor, student → academy admin edits settings → suspend → members signed out → reactivate
- Logo upload (needs storage, B5); academy-level dashboards move to real data in later phases

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T082 — Phase 3: Batches + Students + Mentor assignment

Date: 2026-10-08
Task: T082 — Phase 3: Batches + Students + Mentor assignment
Status: Complete in code and tests. NOT yet run against a live database (migration 0007 must be applied)

What changed:
- Migration `0007_batch_membership.sql` (see Decisions Register)
- Batches: multi-mentor model (`lib/api/batches.ts` reads `batch_overview`; `lib/actions/batches.ts`: add/remove mentor, set student batch); batch form no longer picks a single mentor; table shows mentors and student counts; real batch detail page
- New `lib/server/academy-people` (validation, repository, service) and `lib/actions/academy-people.ts`: academy students list/detail/add-by-email-or-invite/remove, academy mentors list/invite, mentor's own mentees
- Pages on real data: `/academy/students`, `/academy/students/[id]`, `/academy/batches/[id]`, `/academy/mentors`, `/mentor/mentees`, `/mentor/mentees/[id]`
- Removed mock paths: `components/academy/{batch-actions,add-existing-student-to-batch,student-actions}.tsx`, `lib/academy/student-list.ts` (+ test), mock student/batch/invite actions in `lib/actions/academy.ts`, mock mentee reads in `lib/api/mentor.ts`, the `markMentorActive` bridge
- Shared `ConfirmActionDialog` moved to `components/shared/`
- Tests: 275 Vitest tests pass; screenshots in `docs/screenshots/phase-3/`
- Docs note: this entry, the T082 task entry and the ISO test-case updates were added in a follow-up commit. The first Phase 3 commit's doc step didn't run because it was chained after a failing cleanup command

What remains:
- Apply 0007 after 0004–0006; live check: add/invite students, assign 2 mentors to a batch, move a student between batches, mentor sees only their batches' students (try another id → not found)
- Still sample data (by phase): Academy dashboard + Reports (T088), Mentor dashboard (T088), evaluations (T086), sessions (T085). Their mentee pickers use sample mentees until then

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T083 — Phase 4: Global content management

Date: 2026-10-08
Task: T083 — Phase 4: Global content management
Status: Complete in code and tests. NOT yet run against a live database (migration 0008 must be applied)

What changed:
- Migration `0008_contents.sql` (see Decisions Register)
- `lib/server/content/{validation,repository,service}.ts`, `lib/actions/content.ts`; permission `content.manage`
- Super Admin: `/admin/content` (category tabs with counts, search, type/difficulty/status filters, pagination), `/admin/content/new`, `/admin/content/[id]` (edit, publish/unpublish/archive/restore with confirmation, assignments); nav "Content Library" live
- Readers: `/student/library`, `/mentor/library`, `/academy/library` (+ item pages) via the shared `components/content/library-view.tsx`; nav items added
- Tests: 292 Vitest tests pass; screenshots in `docs/screenshots/phase-4/`

What remains:
- Apply 0008 after 0004–0007; live check: create → publish → appears in a student's Library; assigned-only content shows only for the assigned academy/batch; archive removes it
- T083b: move practice banks / journey modules / resources onto content (needs an item model)

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T084 — Phase 5: Mentor content management

Date: 2026-10-08
Task: T084 — Phase 5: Mentor content, starter templates and content requests
Status: Complete in code and tests. NOT yet run against a live database (migration 0009 must be applied)

What changed:
- Migration `0009_mentor_content.sql` (see Decisions Register)
- `lib/server/content/mentor-service.ts` (own content, share with own batches, templates, copy), `lib/server/content/requests.ts` (request lifecycle, quote/start/deliver/settle), `lib/actions/mentor-content.ts`, staff actions in `lib/actions/content.ts`; content repository generalised to an explicit owner (platform / mentor / RLS-only readers)
- Mentor: `/mentor/content` (My Content), `/mentor/content/new`, `/mentor/content/[id]` (edit, publish, share with batches), `/mentor/content/templates`, `/mentor/content/requests`; nav "My Content"
- Super Admin: "Offer as a starter template" on platform content (marked in the list), `/admin/content-requests` (filter, quote in INR, start, deliver, mark settled); nav "Content Requests"
- Tests: 313 Vitest tests pass; screenshots in `docs/screenshots/phase-5/`

What remains:
- Apply 0009 after 0004–0008; live check: mentor creates + shares with their batch → their student sees it, a student of another batch doesn't; template copy; request → quote → accept (fee owed) → deliver → settle
- Payouts/earnings themselves aren't in the app (settlement is manual by design)

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T085 — Phase 6: Session scheduling

Date: 2026-10-08
Task: T085 — Phase 6: Session scheduling
Status: Complete in code and tests. NOT yet run against a live database (migration 0010 must be applied)

What changed:
- Migration `0010_sessions.sql` (see Decisions Register)
- `lib/server/sessions/{validation,service}.ts`, `lib/actions/sessions.ts`
- Mentor: `/mentor/sessions` (agenda by IST day, filters), `/mentor/sessions/new`, `/mentor/sessions/[id]` (edit, cancel with reason, mark completed), `/mentor/sessions/availability`
- Student: `/student/sessions` (nav "Sessions"); Academy: `/academy/sessions` (nav item now live); batch detail shows upcoming sessions
- Removed the sample-data mentor sessions UI (`components/mentor/sessions-view.tsx`) and its mock actions (`createSessionAction`/`cancelSessionAction`) and read (`getSessions`)
- Tests: 330 Vitest tests pass; screenshots in `docs/screenshots/phase-6/`

What remains:
- Apply 0010 after 0004–0009 (it enables `btree_gist`); live check: schedule for a batch → its students see it, other batches don't; overlapping second session refused; cancel shows the reason to students
- Notifications for scheduled/cancelled sessions (Phase 10); attendance (Phase 7/8)
- The Mentor dashboard's "today's schedule" and the Student dashboard's "upcoming session" still read sample data until T088

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T086 — Phase 7: Assessments + Feedback

Date: 2026-10-08
Task: T086 — Phase 7: Assessments + Feedback
Status: Complete in code and tests. NOT yet run against a live database (migration 0011 must be applied)

What changed:
- Migration `0011_assessments.sql` (see Decisions Register)
- `lib/server/assessments/{validation,service}.ts`, `lib/actions/assessments.ts`
- Mentor: `/mentor/assessments` (+ new, detail with open/close/reopen and submissions), `/mentor/evaluations` (pending / in review / reviewed), `/mentor/evaluations/[attemptId]` (answers + save draft / submit review); mentee detail now lists the student's submissions and scores
- Student: `/student/assessments` (+ detail: answer with drafts, submit once, reviewed feedback); Academy: `/academy/assessments` (nav live)
- Removed the sample-data evaluations: `app/mentor/evaluations/new`, `components/mentor/evaluation-form.tsx`, `submitEvaluationAction`, `getEvaluations`/`getMenteeOptions`; `lib/actions/mentor.ts` keeps only the dashboard demo-data controls
- Tests: 345 Vitest tests pass; screenshots in `docs/screenshots/phase-7/`

What remains:
- Apply 0011 after 0004–0010; live check: mentor creates + opens → student drafts, submits (second submit refused) → mentor saves a draft review, leaves, comes back (recovered), submits → student sees score + feedback; another batch's mentor gets "not found"
- Session-level evaluations (feedback on a session rather than an assessment) are not built; add if needed
- Progress built on these scores is Phase 8 (T087)

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T087 — Phase 8: Progress tracking

Date: 2026-10-08
Task: T087 — Phase 8: Progress tracking
Status: Complete in code and tests. NOT yet run against a live database (migration 0012 must be applied)

What changed:
- Migration `0012_progress.sql` (see Decisions Register)
- `lib/server/progress/{compute,service}.ts`, `lib/actions/progress.ts`, `components/progress/*`
- Student: `/student/progress` on real data (stats, score trend chart + table view, averages by area, strength/weak area, recent feedback, next steps with reasons); "Mark as done" on `/student/library/[id]`
- Mentor: Avg Score and Attendance columns on `/mentor/mentees`, progress section on the mentee page, attendance marking on `/mentor/sessions/[id]` once a session has started
- Academy: `/academy/performance` (totals, needs attention with reasons, per batch); nav item now live
- Removed `lib/api/progress.ts` and `lib/mock/progress.ts`
- Tests: 362 Vitest tests pass; screenshots in `docs/screenshots/phase-8/`

What remains:
- Apply 0012 after 0004–0011; live check: mentor marks attendance after a session starts (refused before), reviews an assessment → student trend, mentee columns and academy Performance update; a student marks a Library item done
- Dashboards still show sample widgets until Phase 9 (T088)

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T088 — Phase 9: Role-specific dashboards

Date: 2026-10-08
Task: T088 — Phase 9: Role-specific dashboards
Status: Complete in code and tests. NOT yet run against a live database (needs 0004–0012 applied)

What changed:
- `lib/server/dashboards/{compute,service}.ts`, `types/dashboards.ts`
- Student dashboard: stats, Do next (with reasons), next session, recent submissions/feedback
- Mentor dashboard: stats, reviews waiting, today's sessions (IST), needs attention, mentees by score
- Academy dashboard: KPIs and tasks from real counts, average score by month, scores by area, recent submissions, batch averages, upcoming sessions; Reports: score bands, by area, mentor workload
- `getAcademyPerformance` now also returns its per-student rows and score points so the dashboard reuses them
- Removed: `lib/mock/{student,mentor,academy,academy-analytics}.ts`, `lib/api/{mentor,academy}.ts`, the student `getDashboardData`, `lib/actions/{mentor,academy}.ts`, `components/shared/demo-data-controls.tsx`, `components/academy/shared/demo-badge.tsx`, `components/academy/dashboard/assessment-radar.tsx`, `lib/academy/readiness.ts`, `types/mentor.ts`, the dead sample-data types in `types/{academy,student}.ts`, and `academy-isolation.test.ts` (its "known gap" is closed; isolation is covered by the service tests)
- Tests: 369 Vitest tests pass; screenshots in `docs/screenshots/phase-9/`

What remains:
- Apply 0004–0012; live check: each dashboard's figures match Performance, Evaluations, Sessions and Mentees for the same account; another role is refused
- Practice runners, Resources and the SSB journey still use local sample content (T083b)

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- T089 — Phase 10: Analytics + Notifications

Date: 2026-10-08
Task: T089 — Phase 10: Analytics + Notifications
Status: Complete in code and tests. NOT yet run against a live database (migration 0013 must be applied)

What changed:
- Migration `0013_notifications_analytics.sql` (see Decisions Register)
- `lib/server/notifications/service.ts`, `lib/server/analytics/service.ts`, `lib/actions/notifications.ts`, `types/{notifications,analytics}.ts`
- Header bell in every workspace (`components/layout/workspace/notification-bell.tsx`): unread badge, list fetched on open, mark one or all read; Notifications page per role (`/student|/mentor|/academy|/admin/notifications`). Academy nav Notifications now live
- Super Admin `/admin/analytics` (nav now live): platform totals, 30/90/365-day activity, per academy, by month, published content
- Tests: 380 Vitest tests pass; screenshots in `docs/screenshots/phase-10/`

What remains:
- Apply 0013 after 0004–0012; live check: schedule a session → batch students get one notification; cancel → students + academy admins; open an assessment → students; submit → mentor; review → student; another account cannot read or mark them; a non-super-admin calling `platform_analytics` gets an error
- Realtime push (the badge updates on navigation/refresh, not live) and email delivery are not built
- All ten brief phases are now in code; practice/resources moving onto content (T083b) is the remaining planned item

Blocker:
- Needs the migrations applied to verify against live data

Next task:
- Apply migrations 0004–0013 and run the live checks; then T083b

Date: 2026-10-08
Task: Live check of migrations 0001–0013 (T080–T089)
Status: Database layer VERIFIED on a local Postgres 17 (no Supabase project credentials available locally)

What changed:
- `supabase/tests/{supabase-stub.sql,workflow-check.sql,run-workflow-check.sh}`: a reusable check. It applies all 13 migrations in order, each as one transaction like the SQL Editor, to a throwaway database with a stand-in for Supabase's roles and `auth` schema. Then it runs the brief's whole workflow as each real user under RLS: super admin publishes → academy admin builds a batch → mentor schedules, marks attendance, opens an assessment → student submits → mentor reviews → progress, notifications and analytics
- Result: all 13 migrations apply cleanly; 60/60 checks pass. These cover cross-academy isolation (batches, sessions, assessments, scores, progress), signup role not trusted from the browser, double-booking, attendance rules, submit-once and locked reviews, draft reviews hidden from students, each notification to exactly the right people once, private notifications, and super-admin-only analytics
- Fix found by the check: 0013 announced a whole-batch session that had already started; it now notifies only for future sessions, like selected-student sessions

What remains:
- Running the app itself against a real Supabase project (GoTrue/PostgREST, invites, email) — needs the project credentials in `.env.local`
- Apply 0004–0013 to the real project (0004 on its own), then smoke-test each role in the browser

Next task:
- Real-project smoke test; then T083b

Date: 2026-10-08
Task: T083b — Practice banks and saved practice
Status: Complete in code and tests; database layer VERIFIED on a local Postgres 17. Not yet applied to the real project

What changed:
- Migration `0014_practice.sql` (see Decisions Register)
- `lib/server/practice/{validation,service,journey-progress}.ts`, `lib/actions/practice.ts`, `lib/practice/{journey,activities}.ts`
- Runners: self-paced answers autosave to the account with retry; Psychology/OIR/PPDT tests and mock interview/conference submit via server actions (OIR shows the server's score); progress ring, badges, continue card and Day 5 summary are server-rendered
- Super Admin `/admin/practice` (+ `[slug]`): add, edit, reorder, hide/show questions; nav item added
- Student dashboard: Today's Mission + practice streak; mentor mentee page: Practice section; Academy Performance: Practice Done column
- Removed `lib/mock/{practice,ssb-journey}.ts` (moved), `lib/api/{practice,ssb-journey}.ts`, `lib/student/{practice-answers,mock-attempts}.ts` and their tests
- Tests: Vitest 383 pass (335 unit + 48 integration); `supabase/tests/run-workflow-check.sh` 85/85 (25 new practice checks); screenshots in `docs/screenshots/t083b/`

What remains:
- Apply 0014 after 0004–0013 on the real project; live check: a student answers on one device and sees it on another; their mentor reads it; another academy's admin sees no counts
- Resources articles and the curated Day-2 library are still code (out of this task's scope); PIQ form/answers and the self-assessment stay on the device by design

Next task:
- Real-project smoke test across all roles

```text
Date: 2026-10-18
Task: T090 — Auth flow repair + production migration catch-up
Status: In Progress (local code verified; production NOT yet changed)

What changed:
- Root cause found by read-only PostgREST probes: production has 0001–0004 only. profiles lacks
  email/status/updated_at/last_login_at; academies lacks status/description; batch_students,
  batch_mentors, contents, sessions, … don't exist. public.academy_students is a TABLE left over from
  a superseded branch migration (6b2ee12 "0004_academy_students": id, academy_id, batch_id,
  full_name, status, created_at, updated_at) — it blocks 0007's view of the same name.
- lib/auth/account.ts (new): one profile-access read for proxy + login; failure ≠ missing profile.
- lib/supabase/middleware.ts, lib/server/auth/guard.ts, lib/auth/session.ts: query errors →
  /login?reason=account_unavailable (kept signed in, logged); missing profile → signed out,
  reason=profile_missing; only a real role mismatch → /forbidden.
- lib/api/auth.ts: logIn never defaults to "student"; signUp handles email confirmation;
  requestPasswordReset returns via /auth/callback and reports failures instead of always "sent";
  updatePassword maps expired session / same / weak password, signs out after success;
  establishRecoverySession for the reset page.
- lib/auth/redirect.ts: roleForPath moved here; safeNextPath + postLoginPath (no open redirect,
  no cross-role next, no auth-page loops). app/auth/callback: safe next; failed recovery →
  /forgot-password?reason=link_invalid.
- lib/supabase/admin.ts: AdminClientConfigError (names only), no fallback, browser guard.
  app/dev-preview: opt-in DEV_PREVIEW_ENABLED, DEV_PREVIEW_PASSWORD from env (the committed
  password is removed), 404/503/409 with actionable text, verifies the account's real role.
- middleware.ts → proxy.ts. .env.example added (.gitignore allows it).
- lib/supabase/env.ts: browser/server/proxy clients fail with the missing variable's NAME, not
  supabase-js's bare "supabaseUrl is required".
- supabase/snippets/audit_self_granted_roles.sql: read-only list of mentor/super_admin accounts with
  no trusted source (pre-0005 self-escalations are not rewritten by the catch-up).
- Verified locally (2026-10-18): catch-up applied to a simulated production DB (0001–0004 + legacy
  academy_students table + pre-0005 users) — legacy rows kept, view created; workflow-check passes
  on a clean DB; anon-key escalation probes (signup metadata, profile update, updateUser) all stay
  student; 461 Vitest, lint, typecheck, build, and all 20 Playwright cases (incl. local auth flows
  and every role page) pass. Production itself NOT touched or verified.

What remains:
- Apply supabase/catchup/production_catchup_0005_0015.sql to production (needs approval), then run
  the audit snippet.
- Supabase dashboard: Redirect URLs, custom SMTP, optional token_hash recovery template.
- Rotate/delete any existing preview.*@ssbacademy.dev accounts in production.

Blocker:
- Production migration approval; SMTP credentials.

Next task:
- T090 production steps, then live verification of login/signup/reset.
```

```text
Date: 2026-10-18
Task: T091 — EliteCadet landing page to the user's reference image
Status: Done locally (production DB untouched)

Decision: the public site (landing, site header/footer, /request-demo) follows the user's reference
image elitecadet-landing-reference.png instead of Glass UI v3 — user's explicit request, same
precedent as .workspace-app. Tokens are scoped to .site-public in app/globals.css.

What changed:
- app/(public)/page.tsx rebuilt in the reference's section order; photos in public/images/landing/
  are crops of the reference image (low resolution — replace with licensed high-res photos).
- Stats strip shows platform facts, not usage figures (no verified numbers exist).
- Header/footer restyled; mobile disclosure menu; How It Works + About anchors added.
- /request-demo: real form → Server Action → demo_requests (0016: anyone may insert, only super
  admin may read; no admin UI yet — read in Supabase Studio). No rate limiting beyond validation.
- /signup?as=academy preselects the academy option (role is still decided server-side).
- "Join as a Mentor" → /request-demo?interest=mentor (mentors are invited by academies).
- Verified: 470 Vitest, 24 Playwright (incl. tests/e2e/landing.spec.ts), lint, typecheck, build;
  screenshots at 390/768/1024/1280/1440 px, no horizontal overflow.

What remains:
- Production: run supabase/migrations/0016_demo_requests.sql after the 0005–0015 catch-up.
- Super-admin view of demo requests; rate limiting on the public form.
```

Date: 2026-10-19
Task: T101 — AI foundation (worker service + evaluation engine)
Status: Complete in code; VERIFIED offline (fake model client, local Postgres 17). Not yet run against the real Claude API (no key on this machine)

What changed:
- `supabase/migrations/0017_ai_jobs.sql`: `ai_jobs` queue, `ai_evaluations` (label fixed to "AI-generated practice evaluation"), `ai_usage`; RLS read-only for the student and their batch mentors (usage: super admin); queue functions not callable through the API
- `worker/` (separate deployable, Railway/Render): config, pricing, versioned rubrics (`general-response` v1), prompt, schema, guardrails, evaluate, queue, main loop with graceful shutdown; README with deploy steps
- Tests: worker 20/20 (engine 16, queue-on-Postgres 4 incl. two workers racing); `supabase/tests/workflow-check.sql` 97/97 (12 new AI checks); app lint, types and 470 Vitest tests unchanged and passing
- CI: new "Database checks & AI worker tests" job (Postgres service): all migrations + RLS workflow check + worker tests on every PR

What remains:
- Add an Anthropic API key to the worker host and run one real evaluation (smoke test); deploy the worker with staging (T100)
- T102 (psychology feedback) adds the psychology rubrics and the enqueue trigger on submissions, and shows feedback in the app

Next task:
- T102

Date: 2026-10-19
Task: T102 — AI feedback on psychology practice
Status: Complete in code; VERIFIED offline (fake model, local Postgres 17). Real Claude call deferred to the end (owner decision)

What changed:
- `0018_psychology_feedback.sql`: trigger on `practice_attempts` queues `psychology-<test>` v1 evaluations for timed TAT/WAT/SRT/SD tests (question + answer snapshot; blank tests not queued); `ai_feedback_ready` notification with a link to the results page; `practice_banks.timing` + super-admin-only `set_practice_bank_timing`
- Worker: four psychology rubrics whose dimensions describe the responses, never the person; dimension names stored with each evaluation
- App: `lib/server/ai/feedback.ts`; `components/practice/{ai-feedback,attempt-answers,pending-refresh}.tsx`; student results page + "Your recent tests"; submit screen links to feedback; mentor attempt view linked from the mentee's Practice section; Super Admin timer form; configured timers used in the tests and shown on the Psychology page
- Tests: app 483 (13 new), worker 28 (rubric safety + end-to-end), database 106 checks (9 new); screenshots in `docs/screenshots/t102/`

What remains:
- Real Claude evaluation once the API key is added (deferred)

Next task:
- T103 — AI interview with dynamic follow-ups

Date: 2026-10-19
Task: T103 — AI interview with dynamic follow-ups
Status: Complete in code; VERIFIED offline (fake model, local Postgres 17). Real Claude call deferred to the end (owner decision)

What changed:
- `0019_ai_interview.sql`: `interview_topics` (7 seeded), `interview_sessions`, `interview_turns`; `start_interview_session` / `answer_interview_turn` / `skip_interview_wait` (ownership and turn order checked in the database); `ai_jobs.kind` (`evaluation` | `interview_question`); the next question is written by the worker, or taken from the interview bank when the AI job gives up or the student skips — a late AI follow-up after a skip is dropped; after the last answer an `interview` v1 evaluation is queued; feedback-ready notification; `pg_notify('ai_jobs')` wake-up
- Worker: `engine/question.ts` (interviewer: one short question, follow-up type clarification/evidence/depth/consistency/reflection or new topic; guardrails reject multiple questions, banned claims and repeats), `rubrics/interview.ts`, job-kind dispatch, separate model settings for questions (effort low), LISTEN-based wake-up
- App: `lib/server/ai/interview.ts`, `lib/actions/interview.ts`, `components/interview/{interview-start,interview-room}.tsx`, `/student/practice/interview/ai` + `[sessionId]`, mentor `/mentor/mentees/[id]/interviews/[sessionId]` + "AI interviews" on the mentee page, "AI interview" entry on the Interview page
- Tests: app 495 (12 new), worker 39 (11 new incl. the end-to-end interview), database 119 (13 new); screenshots in `docs/screenshots/t103/`

What remains:
- Real Claude calls once the API key is added (deferred)

Next task:
- T104 — Readiness profile

Date: 2026-10-19
Task: T104 — Readiness profile
Status: Complete in code; VERIFIED offline (local Postgres 17)

What changed:
- `0020_readiness_signals.sql`; `types/readiness.ts`; `lib/server/readiness/{compute,service}.ts`; `components/progress/readiness-profile.tsx` (full profile + dashboard strip)
- Shown on `/student/progress`, the student dashboard, `/mentor/mentees/[id]` (with evidence) and `/academy/students/[id]` (states only — replaces the "arrives in a later phase" placeholder)
- Tests: app 516 (16 new), database 129 (10 new); screenshots in `docs/screenshots/t104/`

What remains:
- The GTO dimension stays "not enough evidence" until GTO practice exists (PRD Phase 2) or mentors review GTO assessments

Next task:
- T105 — Diagnostic assessment + personalised roadmap

Date: 2026-10-19
Task: T105 — Diagnostic assessment + personalised roadmap
Status: Complete in code; VERIFIED offline (local Postgres 17). Real Claude call for the diagnostic's written part deferred to the end

What changed:
- `0021_diagnostic_roadmap.sql`: preferences columns + `save_student_preferences`; mentor/academy-admin read of preferences; diagnostic banks (editable in Practice Banks); `diagnostic_attempts` with immutable baseline; `submit_diagnostic` (scores MCQ by section, once a week, queues AI feedback on the written part); diagnostic notifications
- Worker: `diagnostic` v1 rubric; readiness maps its dimensions (communication, situational reasoning → psychology, self-awareness)
- App: `lib/server/{student/preferences,diagnostic/service,roadmap/compute,roadmap/service}.ts`; `components/{student/preferences-form,diagnostic/*,roadmap/*}`; onboarding (step 1 of 2 → diagnostic), profile, diagnostic + result, roadmap pages; Roadmap nav item; dashboard Today's Mission from the roadmap
- Removed: `components/student/{onboarding-form,profile-form}.tsx`, `lib/api/student.ts`, `lib/student/profile-storage.ts`
- Tests: app 534 (23 new), worker 40, database 147 (18 new); screenshots in `docs/screenshots/t105/`

What remains:
- Hindi UI (the preference is stored; English is shown for now)
- Real Claude feedback on the written diagnostic (deferred)

Next task:
- T106 — Courses + content versioning + review workflow

Date: 2026-10-19
Task: T106 — Courses + content versioning + review workflow
Status: Complete in code; VERIFIED offline (local Postgres 17). Lesson content and SME reviewers come from the owner

What changed:
- `0022_courses.sql`: `courses`, `course_modules`, `lessons`, `lesson_versions` (Draft → Review → Approved → Published → Deprecated/Archived), `lesson_progress`; super-admin-only authoring functions with audit log entries; `readiness_signals` now counts lesson completions
- App: `types/courses.ts`; `lib/courses/content.ts`; `lib/server/courses/{admin,learn}.ts`; `lib/actions/courses.ts`; `components/courses/*`; Super Admin Courses pages; student Learn pages; "Courses" and "Learn" nav items
- Tests: app 557 (23 new), database 177 (30 new); screenshots in `docs/screenshots/t106/`

What remains:
- Attaching uploaded files to lessons (needs T093 storage)
- Writing the lessons and naming SME reviewers (owner)

Next task:
- T107 — Structured mentor feedback + AI-prepared briefing

Date: 2026-10-19
Task: T107 — Structured mentor feedback + AI-prepared briefing
Status: Complete in code; VERIFIED offline (local Postgres 17, fake model). Real Claude call for the briefing summary deferred to the end with the other AI smoke tests

What changed:
- `0023_mentor_feedback_briefing.sql`: structured ratings on `feedback` (trigger-validated; one needed to submit); `readiness_signals` gains `mentor_dims`; `session_briefings` + `request_briefing` / `session_briefing_roster` / `briefing_facts` (internal) / `ai_complete_briefing` (worker); dead briefing jobs leave the facts and mark the briefing "facts only"
- Worker: `session_briefing` job kind, `engine/briefing.ts`, `completeBriefing`
- App: `types/briefing.ts`; `lib/server/briefing/service.ts`; `lib/actions/briefing.ts`; `components/briefing/*`; `components/mentor/assessments/rating-fields.tsx`; rating section in the evaluation form; ratings in the student's feedback view; readiness merges mentor ratings; session page lists student briefings; briefing page
- Tests: app 572 (15 new), worker 49 (9 new), database 205 (28 new); screenshots in `docs/screenshots/t107/`

What remains:
- Real Claude briefing summary (deferred with the API key)
- Mentors' existing reviews made before 0023 carry no ratings; they still count through their score

Next task:
- T108 — AI Mentor (grounded chat)

Date: 2026-10-19
Task: T108 — AI Mentor (grounded chat)
Status: Complete in code; VERIFIED offline (local Postgres 17, fake model). Real Claude replies deferred to the end with the API key

What changed:
- `0024_ai_mentor.sql`: `ai_mentor_conversations`, `ai_mentor_messages`, `ai_mentor_escalations`; `lesson_versions.search` (tsvector) + internal `mentor_sources`; `send_mentor_message`, `retry_mentor_reply`, `rate_mentor_reply`, `escalate_mentor_reply`, `delete_mentor_conversation`, `answer_mentor_escalation`; worker-side `ai_complete_mentor_reply`; dead jobs mark the reply failed; `purge_ai_mentor_memory()`; notification kinds `ai_mentor_question`, `ai_mentor_answer`
- Worker: `mentor_reply` kind, `engine/mentor.ts`, `chat` route (`AI_CHAT_*`)
- App: `types/ai-mentor.ts`; `lib/server/ai-mentor/service.ts`; `lib/actions/ai-mentor.ts`; `components/ai-mentor/*`; `/student/mentor`; `/mentor/questions`; nav items
- Tests: app 585 (13 new), worker 60 (11 new), database 241 (36 new); screenshots in `docs/screenshots/t108/`

What remains:
- Schedule `purge_ai_mentor_memory()` daily in the hosted database (T109)
- Real Claude replies (deferred with the API key); helpfulness ratings are stored for the PRD metric but not yet reported

Next task:
- T109 — MVP hardening + pilot launch

Date: 2026-10-19
Task: T109 — MVP hardening + pilot launch (code side)
Status: Code side complete; VERIFIED offline (local Postgres 17, fake model, Chrome at 320px). Launch steps are the owner's (docs/ops/production-runbook.md)

What changed:
- Audits T060/T061/T062/T063/T065 (static review by three parallel read-only audits, then fixes and checks)
- `0025_guardian_consent.sql`: `student_consents`, `consent_status`, a consent gate trigger on every student-written table, `set_my_date_of_birth`, `record_guardian_consent`, `withdraw_guardian_consent`, `correct_date_of_birth`, notifications; pg_cron schedule for the AI Mentor purge
- `0026_security_hardening.sql`: membership cleanup on role/academy moves; active-account and same-academy checks in the membership helpers; briefings need current batch membership; invite metadata trusted only for brand-new accounts; daily AI caps; DB length limits; generic add-student refusal; helper functions no longer anonymous
- App: consent screens (`/onboarding/consent`, Academy student page panel); `/privacy`, `/terms`; error boundaries, 404, loading shells; `safeAction` on every flagged form; focus ring, text-grade status colours, touch targets, dialog scroll, skip link, 320px fixes; security headers; suspension blocks sign-in; `NEXT_PUBLIC_SITE_URL` for invites; `lib/i18n/messages.ts`
- Tests: app 593 (8 new), worker 60, database 285 (44 new); screenshots in `docs/screenshots/t109/`

What remains:
- Owner: fill the legal placeholders and get them reviewed (blocks the pilot); keys and hosts (T100); backups, monitoring, SMTP, CAPTCHA, pg_cron (runbook)
- Tracked follow-ups in task.md T109 (full CSP, header search, remaining i18n, server-only guards, co-mentor edits, academy-suspension sign-in, T064)

Next task:
- T100 — Staging environment live (needs the owner's Supabase and Anthropic keys), then the pilot

Date: 2026-10-19
Task: T109 follow-ups (no keys needed)
Status: VERIFIED offline

What changed:
- Header search now works: a GET form to each role's main list with `?q=` (student library, mentees, academy students, users)
- Academy navigation labels moved into `lib/i18n/messages.ts`
- Suspending an academy blocks its members' sign-in; reactivating unblocks those not suspended individually (audited with counts)
- Tests: app 594 (1 new)

What remains:
- Keys for T100 (none in `.env.local` / `worker/.env` yet); legal placeholders (B7)
- Decision: may co-mentors in one batch edit each other's assessments and feedback?

Next task:
- T100 when keys arrive; meanwhile Phase 2 (T093 file materials, T094 video rooms) can be built offline

Date: 2026-10-19
Task: T093 — File materials in Supabase Storage
Status: Complete in code; VERIFIED offline (database + Storage RLS on a stand-in schema, app with mocked Storage). Real upload round trip waits for a Supabase project

What changed:
- `0027_content_owner_academy.sql` (alone), `0028_file_materials.sql`; `supabase/tests/supabase-stub.sql` gains a minimal `storage` schema for the checks
- App: `lib/server/content/{files,file-service,academy-service}.ts`; `lib/actions/{content-files,academy-documents}.ts`; `app/files/[contentId]/route.ts`; `components/content/file-panel.tsx`; `components/academy/documents/document-form.tsx`; `/academy/documents` (+ `[id]`); Library shows files; drafts may be empty
- Tests: app 608 (14 new), database 315 (30 new); screenshots in `docs/screenshots/t093/`

What remains:
- Real Storage round trip on staging (signed upload, range read, signed download)
- Files inside course lessons (T106) can now reuse this; not wired yet

Next task:
- T094 — Live meeting rooms with LiveKit

Date: 2026-10-19
Task: T094 — Live meeting rooms with LiveKit
Status: Complete in code; VERIFIED offline (database checks; real LiveKit SDK token signing and webhook signature checks with a test secret). A real call needs a LiveKit project

What changed:
- Dependencies (pinned, each released ≥2 weeks ago): `livekit-server-sdk@2.19.1`, `livekit-client@2.22.3`, `@livekit/components-react@2.9.24`, `@livekit/components-styles@1.2.0`
- `0029_live_rooms.sql` (rooms, access, presence → attendance, and two fixes: online sessions with no link, and session creation through the API)
- App: `lib/server/rooms/{config,service}.ts`, `lib/actions/rooms.ts`, `app/api/livekit/webhook/route.ts`, `components/rooms/{live-room,room-page}.tsx`, room pages for student and mentor, "Join room" links, room/link choice in the session form; Permissions-Policy now allows camera/mic/screen share for this site
- Tests: app 620 (12 new), database 335 (20 new); screenshots in `docs/screenshots/t094/`

What remains:
- LiveKit Cloud project + keys + webhook URL (runbook); two-browser smoke test on staging
- T095 recordings (needs a paid LiveKit plan and consent wording for under-18s)

Next task:
- T100 when keys arrive; then T095 or the remaining Phase 2 items, by owner priority

Date: 2026-10-19
Task: T110 — Mentor review of AI evaluations
Status: Complete in code; VERIFIED offline

What changed:
- `0030_ai_evaluation_reviews.sql`; `lib/server/ai/reviews.ts`; `lib/actions/ai-reviews.ts`; `components/practice/ai-review-form.tsx`; `components/practice/ai-feedback.tsx` (mentor view + corrected ratings); evaluation reads include the review; notification kind `ai_feedback_reviewed`
- Tests: app 624 (4 new), database 350 (15 new); screenshots in `docs/screenshots/ai-review/`

Next task:
- T100 when keys arrive; otherwise the next Phase 2 item by owner priority

Date: 2026-10-20
Task: T114 — GTO Group Discussion with simulated participants
Status: Complete in code; VERIFIED offline (database checks, worker end-to-end against Postgres with a fake model) and in the browser on local Supabase (start, a point, replies written by hand in place of the worker, mentor view). Not yet run against the real model: needs the Anthropic key

What changed:
- `0033_group_discussion.sql`; `worker/src/engine/discussion.ts`; `gto-gd` rubric; `lib/server/ai/discussion.ts`; `lib/actions/discussion.ts`; `components/discussion/`; student GD pages; mentor mentee discussion page; GTO hub links to it
- Fixed: a mentor's review of Lecturette or planning feedback notified the student with a link to the psychology results page
- Tests: app 661 (13 new), worker 74 (12 new), database 387 (26 new)

Next task:
- T100 when keys arrive; otherwise the next Phase 2 item by owner priority

Date: 2026-10-19
Task: T111 — Lecturette practice
Status: Complete in code; VERIFIED offline

What changed:
- `0031_lecturette.sql`; `worker/src/rubrics/lecturette.ts`; `lib/practice/lecturette.ts`; `lib/server/practice/lecturette.ts`; `components/practice/lecturette-runner.tsx`; Lecturette practice and results pages; evaluated-test types include Lecturette; readiness maps it to Communication; the Day 3 module links to it
- Fixed a regression caught by the worker's end-to-end test: interview and diagnostic "feedback ready" notifications had been dropped by 0031's first draft; a database check now guards every kind
- Tests: app 630 (6 new), worker 61 (1 new), database 356 (7 new); screenshots in `docs/screenshots/lecturette/`

Next task:
- T100 when keys arrive; otherwise GTO digital practice or the next Phase 2 item

Date: 2026-10-19
Task: T112 — GTO digital practice: Group Planning Exercise
Status: Complete in code; VERIFIED offline

What changed:
- `0032_gto_planning.sql`; `worker/src/rubrics/gto.ts`; `lib/practice/gto.ts`; `lib/server/practice/gto.ts`; `components/practice/gpe-runner.tsx`; GTO hub, GPE and results pages; Practice page "Timed practice" list; Day 3 Group Planning module links to the exercise; readiness maps `gto-gpe` to GTO
- Lecturette runner refactored onto the existing `useCountdown` hook instead of a second timer
- Tests: app 635 (5 new), worker 62 (1 new), database 361 (5 new); screenshots in `docs/screenshots/gto/`

Next task:
- T100 when keys arrive; otherwise FR-GTO-03 (simulated group discussion) or the next Phase 2 item

Date: 2026-10-20
Task: T113 — Simple step-by-step interface (Student first)
Status: PARTIAL — shell and main Student pages done; VERIFIED in the browser on local Supabase (desktop and 375px)

What changed:
- Shell: `top-nav.tsx`, `bottom-tabs.tsx`, rewritten header, brand and layout; removed the sidebar, mobile drawer, sidebar footer and their CSS
- `.workspace-app` tokens and fonts (Merriweather, Inter, IBM Plex Mono); `components/ui/page-section.tsx`
- Student: 5 tabs (Home, Learn, Practice, Sessions, Me); Home shows today's steps (`lib/student/today.ts`); new Me page; Learn, Practice, Sessions, Resources restyled; the old dashboard view removed, its defence news moved to Resources
- LiveKit room height fix (LiveKit's own CSS had overridden the height)
- Local demo: `scripts/local-demo/` (local-only accounts and seed data), `ssb-local` in `.claude/launch.json`
- Tests: app 643 (8 new)

Next task:
- Rest of the Student pages and "Step N of M", then Mentor, Academy Admin, Super Admin, public site

Date: 2026-10-20
Task: T113 — Student pages finished
Status: PARTIAL — Student done; VERIFIED in the browser

What changed:
- `PageHeader` gains an `eyebrow`; every Student page labels where it sits; `components/ui/step-indicator.tsx` shows "Step N of M" in Lecturette (4 steps) and the GPE (3 steps)
- Tests: app 643 (runner tests assert the step labels)

Next task:
- Mentor: 5 tabs, Home "Needs you today"

Date: 2026-10-20
Task: T113 — Mentor workspace
Status: PARTIAL — Student and Mentor done; VERIFIED in the browser (desktop and 375px) with seeded data

What changed:
- Mentor nav 9 → 5 tabs; Questions, Review submissions and Library reached from their tab's `SectionLinks` row (`components/ui/section-links.tsx`, groups in `lib/mentor/sections.ts`)
- Mentor Home: `components/mentor/mentor-home.tsx` with `lib/mentor/today.ts`; the shared `components/ui/next-steps.tsx` (was the student-only `today-steps`); old `MentorDashboardView` removed
- Tests: app 647 (4 new)

Next task:
- Academy Admin: about 5 tabs, Home "Needs attention"; then Super Admin

Date: 2026-10-20
Task: T113 — Academy Admin workspace
Status: PARTIAL — Student, Mentor, Academy Admin done; VERIFIED in the browser with seeded data

What changed:
- `lib/academy/navigation.ts` 13 → 5 tabs; `lib/academy/sections.ts` groups; every academy page labelled with its tab and given its SectionLinks row
- Academy Home rebuilt from `NextSteps` + `PageSection`; removed the hero, greeting, KPI grid, quick actions, today-tasks and scores-by-area parts (the category chart is still on Reports); task and metric labels in sentence case; the unused navy/gold sidebar tokens removed
- Tests: app 647

Next task:
- Super Admin: 5 tabs

Date: 2026-10-20
Task: T113 — Super Admin workspace
Status: PARTIAL — all four signed-in workspaces done; public site and auth pages remain. VERIFIED in the browser with seeded data

What changed:
- Super Admin nav 8 → 4 tabs; `lib/admin/sections.ts`; every admin page labelled with its tab
- Super Admin Home: `lib/admin/today.ts` (requests to quote/start, lessons in review), platform numbers, newest accounts
- Tests: app 649 (2 new); lint clean; production build compiles

Next task:
- Public site and auth pages in the same look

Date: 2026-10-20
Task: T113 — Public site, auth and onboarding
Status: Complete in code; VERIFIED in the browser (landing, login, signup, desktop and 375px; onboarding not opened, needs a not-yet-onboarded student)

What changed:
- `app/globals.css`: the shared look now also applies to `.site-public` and the new `.flow-page`; site tokens re-pointed (green actions, one accent, mono labels); base `--radius` 6px; green tints replace the indigo ones for selected rows and chips
- Auth forms: serif headings with labels; `app/onboarding/layout.tsx`; forbidden and not-found pages wrapped
- Tests: app 649; lint clean

Next task:
- T100 when keys arrive; otherwise the next Phase 2 item by owner priority

Date: 2026-12-23
Task: T119 — Problem set (competitive OIR practice)
Status: Built. Database checks and unit tests pass; pages checked in the browser with sample data (desktop and mobile, no overflow, no console errors). NOT yet run against a real Supabase project (no local Docker; 0046 is not applied to the hosted database)

What changed:
- `supabase/migrations/0046_problem_set.sql`: `practice_items.difficulty` and `tags`; `practice_banks.problem_set`; bank `oir-problems` with 117 original OIR questions (45 easy, 52 medium, 20 hard; 12 topics) and worked solutions; `problem_submissions`, `problem_reveals`, `problem_leaderboard_optins`; functions `problem_list`, `problem_get`, `problem_submit`, `problem_reveal`, `problem_stats`, `problem_leaderboard`; consent gate on the new tables
- `scripts/content/generate_oir_problems.py`: writes the seed and checks every computed answer (series, codes, clocks, dates, directions, arithmetic)
- Pages: `/student/practice/problems` (list with filters, today's problem, stats, 12-week activity), `/student/practice/problems/[key]` (answer, retry, solution), `/student/practice/problems/leaderboard` (opt-in, this week / all time); a "Problem set" section at the end of Practice
- `supabase/tests/workflow-check.sql`: 40 problem-set checks; also fixed four seed-count checks that 0045 had left stale (11 original banks 311, lecturette 40, GPE 8, GD 20)
- `supabase/catchup/production_catchup_0005_0046.sql` regenerated (was stale at 0044)
- Tests: DB workflow check 506 passed (Postgres 17); app 1,074 passed; typecheck, lint and build clean

Next task:
- Apply 0045 and 0046 to the hosted database and click through as a real student; mentor review of the questions; Super Admin fields for difficulty and tags

Date: 2026-12-23
Task: T120 — Practice centre page
Status: Built. Unit tests, typecheck, lint and build pass; checked in the browser with sample data (desktop, 375px mobile, new student, problem-set failure). NOT yet seen by a real signed-in student against Supabase

What changed:
- `/student/practice` is now the practice centre: an "Up next" card (warm highlight, the one filled button) beside journey %, practice streak and problems solved; the five SSB days as cards with a state and per-day progress (the "Up next" day is outlined in the warm colour); timed practice tiles with icons; problem set block with today's problem, "Next to try" (tried-but-unsolved first) and solved by level
- `components/practice/practice-centre.tsx`, `lib/practice/centre.ts`, `tests/unit/lib/practice-centre.test.ts` (new); `app/student/practice/page.tsx` loads four sources in parallel and each block shows its own error
- `app/globals.css`: `.practice-tile` hover (border + small shadow, arrow nudge off under reduced motion) and `.eyebrow[data-tone]` (warm / muted), as modifier classes per §7.12
- Tests: app 1,078 passed; typecheck, lint and build clean

Next task:
- Apply 0045 and 0046 to the hosted database, then check the practice centre as a real student

Date: 2026-12-24
Task: T121 — Weekly contest
Status: Built. Database checks, unit tests, typecheck, lint and build pass; pages checked in the browser with sample data (contest page, attempt with timer and question map, review). NOT yet run against a real Supabase project (hosted project paused; 0045–0047 not applied)

What changed:
- `supabase/migrations/0047_weekly_contest.sql`: hidden `oir-contest` bank (`practice_banks.contest`) with 60 original OIR questions (3 contests of 7 easy / 9 medium / 4 hard); `contests`, `contest_items`, `contest_entries`, `contest_answers` with RLS and the consent gate; each week's contest is created on first visit (Saturday 00:00 to Monday 00:00 IST, next 20 unused questions; none when fewer than 20 remain); functions `contest_current`, `contest_list`, `contest_sheet`, `contest_start`, `contest_answer`, `contest_finish`, `contest_ranking`. One attempt, 30-minute deadline enforced in the database, answers and solutions hidden until the contest closes, ranked by score then time; names shown only for students on the problem-set leaderboard ("Cadet" otherwise)
- `scripts/content/generate_oir_contest.py`: writes the seed, checks every computed answer and refuses questions already in the problem set
- Pages: `/student/practice/contests` (start / resume / results, ranking, past contests) and `/student/practice/contests/[id]` (attempt with timer, question map and saved answers; review with worked solutions after close); weekly-contest card in the practice centre
- `lib/server/contests/service.ts`, `lib/actions/contests.ts`, `lib/contests/format.ts`, `types/contests.ts`, `components/contests/*`; `app/globals.css`: `.contest-timer` and `.contest-map-btn` modifier classes per §7.12
- `supabase/tests/workflow-check.sql`: 41 contest checks; `supabase/catchup/production_catchup_0005_0047.sql` replaces the 0046 file
- Tests: DB workflow check 547 passed (Postgres 17); app 1,087 passed; typecheck, lint and build clean

Next task:
- Restore the hosted project, apply 0045–0047 in the SQL Editor, then take a contest as a real student

Date: 2026-12-24
Task: T121 follow-up — contest answer leak (audit item 2, P0)
Status: Fixed and verified against Postgres 17 (DB workflow check 550 passed; upgrade from the earlier 0047 and a second run both clean). 0047 was committed but never applied to a hosted database, so it was edited in place

What changed:
- The student experience audit (`docs/audits/2026-12-24-student-ux-audit.md`, item 2) found that `contest_answers` stored a `correct` flag that students could read through the database API during an open contest, then change their wrong picks
- `supabase/migrations/0047_weekly_contest.sql`: answers store only the chosen option (`correct` dropped, also on databases that ran the earlier draft); correctness is worked out on read in `contest_results` and `contest_sheet`, so fixing an answer key rescores (the contest half of audit item 75); no policies and no grants on `contest_answers` for students or mentors — only the security-definer functions read and write it
- `supabase/tests/workflow-check.sql`: checks that a student and a mentor can't read `contest_answers`, that no stored flag exists, that a direct insert is refused, and that a corrected key rescores the ranking; `supabase/catchup/production_catchup_0005_0047.sql` regenerated
- Tests: DB workflow check 550 passed; app 1,087 passed

Next task:
- Owner decisions in the audit report (consent for minors with no academy first), then the approved fix groups

Date: 2026-12-24
Task: T122 — Audit fixes: P0 and P1 (owner approval 2026-12-24)
Status: Built and VERIFIED offline (Postgres 17 DB workflow check, unit tests, typecheck, lint,
        production build; public pages and the sample practice/contest page checked in the browser at
        1280px and 375px). UNVERIFIED as a real signed-in user: the hosted Supabase project is paused,
        so every signed-in page redirects to login; 0045–0050 are not applied to the hosted database

Decisions (owner, 2026-12-24):
- Consent for an under-18 with no academy: the platform is for every aspirant, academy or not ("it is
  for all"). Such students stay in the product; every active Super Admin is notified and a Super
  Admin records the guardian's consent with the existing ConsentPanel on `/admin/users/[id]`. The
  consent gate is unchanged. Recorded in `specs.md` §8a.3d
- Timed tests after a reload: Resume with the time still running, never a fresh timer
- AI feedback retries: at most 3 per attempt
- Students with no academy keep the Sessions tab, with an honest empty state
- Contest names keep reusing the problem-set leaderboard opt-in, with clearer wording (no new table)

What changed:
- Consent and safety: `0048_consent_no_academy.sql` (Super Admins notified for no-academy minors; a
  new academy's admins notified when a waiting student joins; the student told who recorded it);
  `0049_consent_gate_live_and_turns.sql` (consent checked for live-meeting join, meeting chat, GD and
  AI interview turns; `contest_questions_left()`); the server checks consent before minting a
  LiveKit token; consent page says who was told, with Check again, "Wrong date of birth?" and Sign out
- `mapDbError` (`lib/server/users/service.ts`): never shows SQL file names; consent refusals become
  one plain sentence linking to `/onboarding/consent`; `getMyStreak` returns `null` when it can't load
- Weekly contest: 240 original questions (12 weeks) in 0047 (rows 1–60 unchanged; no repeated coded
  word); "Contest questions left: N weeks" on `/admin/practice`; per-question answer saving with
  retry, finish confirm that takes focus, question scroll and focus after a jump, spoken time warnings;
  Start shows "Starting…"; only consent refusals show the consent message; ranking stacked below
  `sm`; opt-in wording says contest score and rank are shown too
- Home and Practice: Today steps start with set-up and the starting-point check, then a session today,
  then the contest; no duplicate session step; failed numbers show "—" with a retry, never 0 or "all
  done"; problems solved instead of mentor numbers for students with no academy; a live contest gets a
  warm card under Up next (the only filled button); `primary` button size
- Practice tasks: right/wrong options marked in words; drafts kept on the device with Resume (time
  keeps running) and a leave-page guard; bank answers saved per question so newer text wins; bank
  heading, resume at the first unanswered item and an end card with the next step; screen readers hear
  time only at 5 min, 1 min, 10 s and time's up; SDT/SRT answer box labelled
- AI feedback: `0050_ai_feedback_retry.sql` (`retry_my_ai_feedback`, 3 per attempt, failure
  notification); Try again on failed psychology, Lecturette and GPE feedback; "Still preparing" with
  Check again when polling stops
- Students with no academy: honest Sessions and Assessments empty states; Progress shows a retry when
  readiness fails to load
- Selected chips: border, tint, weight and a check icon, 44px, control radius
- `supabase/tests/workflow-check.sql`: sections 30–33; `supabase/catchup/production_catchup_0005_0050.sql`
  replaces the 0047 file

Tests:
- DB workflow check (Postgres 17, all 50 migrations): ALL CHECKS PASSED, 604 passes
- App: 1,195 tests passed, 1 skipped (131 files passed, 1 skipped); typecheck clean; lint clean; production build compiles

What remains:
- Click through as a real student, mentor and Super Admin once the hosted project is restored and
  0045–0050 are applied
- Follow-ups listed under T122 in `task.md` (dob-form and privacy wording, sessionStorage drafts,
  background-tab clock, Try again for interview/diagnostic/GD feedback, Progress stat cards for
  students with no academy, chip semantics and radius elsewhere)

Blocker:
- Hosted Supabase project paused (signed-in pages can't render)

Next task:
- Restore the hosted project, apply the catch-up SQL, then the T122 follow-ups

## 14. North Star

> **Build the smallest reliable web product that proves students prepare better with structured
> practice, AI-assisted feedback, mentor guidance and academy visibility.**

Date: 2026-11-08
Task: Merge gaurav-vv/EliteCadet-ssb (to 30 Oct) into this version, before moving to the owner's own private repo
Status: VERIFIED offline (app 1,054 tests, worker 74 incl. database tests, database 466 checks across all 44 migrations, lint, production build) and in the browser for the public site. Signed-in workspaces not yet re-checked in the browser after the merge

What changed:
- Live meetings: kept gaurav-vv's (0022–0025: attendance, chat, admin controls); removed this side's T094 rooms (`0029_live_rooms`, `components/rooms`, `lib/server/rooms`) — owner's choice
- Migrations renumbered: gaurav-vv's 0022–0033 unchanged; this side's now 0034–0044; catch-up SQL regenerated (0005–0044)
- Workspaces keep the five-tab simple look; gaurav-vv's EliteCadet logo, workspace footer and independent-mentor notice added; header search not brought back (Resources has its own search and heading); Resources is under the academy Content tab
- Invite links: gaurav-vv's `requestOrigin()` (SITE_URL, else Vercel's production domain) also reads the older NEXT_PUBLIC_SITE_URL
- CSV import keeps T109's generic "can't be added to your academy" message
- gaurav-vv's task IDs T106/T110/T111 renamed T115–T117 to avoid clashing with this side's

Next task:
- Create the owner's private GitHub repo and push; then deploy (Supabase + Vercel)

Date: 2026-11-14
Task: Mentor invites without a domain (owner request)
Status: Built and unit-tested (app 1,059 tests, lint). NOT yet verified against a real Supabase project: local Docker (Colima) would not start on this Mac. To verify on the hosted project during deployment

What changed:
- Mentors page: "Get invite link" for never-activated mentors, with Copy link and Share on WhatsApp. Makes a one-time password-setup token (Supabase `generateLink`, type recovery) without sending email
- `/accept-invite` landing page: the token is used only when the mentor taps "Set my password" (`/auth/callback` → `/reset-password`), so link previews in chat apps can't use it up
- Audit: `mentor.invite_link_created`; same academy and never-activated checks as "Resend invite"
- docs/email.md: "No domain yet?" section

Next task:
- Deploy (Supabase + Vercel), then verify the invite link end to end there

Date: 2026-11-14
Task: Auth email fixes (password reset, invites, login)
Status: Code VERIFIED (unit + callback tests, tsc, eslint); hosted SMTP/URL/templates PENDING owner setup in the Supabase dashboard

What changed:
- Decision (owner): no password rules beyond Supabase's 6-character minimum; re-using the current password on reset counts as success (`same_password` no longer an error)
- Reset page asks for the new password twice (must match)
- Login, sign-up and reset normalise the email (trim + lower-case)
- Invite and recovery templates link to `/auth/callback?token_hash=…` so links work on any device/browser (no PKCE same-browser requirement)

What remains:
- Hosted project: custom SMTP, Site URL = Vercel URL, Redirect URLs, paste templates (docs/email.md)
- Live meetings: a camera/mic failure right after connecting (device in use by another app/tab, not found, publish refused) no longer replaces the room with "couldn't connect to the video service"; the user stays in and sees a device warning. Only a real `ConnectionError` is fatal. LiveKit Cloud credentials verified valid (server-side `listRooms`). Tests: unit 537 passing

Date: 2026-12-10
Task: T117 — EliteCadet original SSB content
Status: Migration written and verified on a scratch PostgreSQL (real 0014 tables and check trigger). NOT yet applied to the hosted database, and not reviewed by a mentor.

What changed:
- `supabase/migrations/0045_elitecadet_content.sql`: `practice_items.source` (default 'EliteCadet'); 269 new items; 8 new banks (`wat-set-2`, `srt-set-2`, `tat-set-2`, `ppdt-set-2..6`)
- Enlarged in place: interview, conference, gd, gpe, lecturette, and the four OIR banks (their test time scales with the item count: 45 s each)
- Not enlarged: wat, srt, tat, ppdt — a timed test uses every item in a bank, so more items would break the real test size

Decisions:
- Original content only; copying other platforms' question banks is a copyright risk

Next task:
- T118 (set picker) so the new sets are reachable; apply 0045 with the Mumbai migration; mentor review

Date: 2026-12-25
Task: T125 — Housekeeping fixes from the platform audit
Status: Built. Typecheck, lint, unit tests and production build pass (see the T123 verification note in task.md). Not run against a real database: practice audit entries are covered by mocked unit tests only

What changed:
- Page titles say EliteCadet (`app/layout.tsx`)
- Practice-bank edits are audit-logged (`lib/server/practice/service.ts`): `practice.item_created/updated/hidden/shown/moved`, `practice.timer_changed/reset`; bank and question key only, never the text; a failed log write does not block the edit
- `GET /api/health` (`app/api/health/route.ts`, `lib/api/health.ts`): app up and Supabase auth reachability, no data
- Removed unused starter images from `public/`
- Documents added: `docs/PLATFORM_GUIDE.md`, `docs/CODEBASE_MAP.md`, `docs/MIGRATION_CHECKLIST.md`, `docs/ssb-library-stage1-research-report.md`

Decisions:
- Delegated editor roles do not exist (design dropped 2026-10-07); only super admins edit platform content
- Error tracking not added: needs a new dependency and an account (AGENTS.md §3)

Next task:
- Owner decisions: sign-up policy; connect Vercel; apply migrations 0034–0051 (docs/MIGRATION_CHECKLIST.md)

Date: 2026-12-25
Task: T126 — Merge gaurav-vv/main (to 15 Nov) into the redesign branch
Status: Built and checked (typecheck, lint, 1,245 unit tests, production build, database workflow check 569 passes on a scratch PostgreSQL 17). NOT verified: signed-in screens in a browser, the Playwright suite, the live deployment

What changed:
- Branch `merge/upstream-nov15` = redesign branch + 33 upstream commits (password reset and invite fixes, login toast, mentor profile in the database, independent-mentor student assignment, academy notifications, About page, speed work with database functions and hover-only prefetch, meeting camera/mic rules)
- Conflicts resolved toward the Field Manual look, keeping his behaviour: reset-password and forgot-password forms, login page, mentor profile form, mentees and mentor Home pages, admin user detail, meeting room and people panel, notifications kinds (both sets)
- His migrations 0034–0038 are now 0052–0056; `supabase/catchup/production_catchup_0005_0056.sql` regenerated; `docs/MIGRATION_CHECKLIST.md` and `docs/MIGRATION_READINESS.md` updated
- 0052 keeps 0038's hardening in `is_my_mentee` (it runs after 0038 now and replaced it). Found by the database check; covered by new checks in `supabase/tests/workflow-check.sql` section 34
- Home/nav links use `IntentPrefetchLink` (top tabs, bottom bar, Student/Mentor/Academy Home). Removed the duplicate error component; the root error page uses the redesigned one
- Landing section id `academics` -> `academies` to match the new nav; `/about` is its own page

Decisions:
- Keep this side's British "practise" copy for now; the spelling is the owner's call (Gaurav's side uses "practice")

Next task:
- Owner: ask Gaurav whether his database already ran his migrations under the old numbers (checklist, last section); then push the branch to his repository and open a pull request

