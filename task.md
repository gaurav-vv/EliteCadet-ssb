# task.md — SSB Academy Web Platform Implementation Roadmap

**Type:** Single authoritative implementation roadmap.
**Authority:** Sequencing and acceptance. Requirements live in `specs.md`; rules live in `AGENTS.md`.
**Last structural revision:** 2026-09-16

---

## How to use this file

Every task carries: **ID · Priority · Status · Why · Depends on · Requirements · Acceptance · Tests**.

### Status legend

```text
[ ]  NOT STARTED
[-]  IN PROGRESS
[x]  COMPLETE (verified — implementation inspected, acceptance criteria met)
[~]  BLOCKED (dependency or decision missing)
[!]  NEEDS DECISION
```

### Priority legend

```text
P0  Required for MVP; blocks the core loop
P1  Required for MVP completeness, not for the first working loop
P2  Post-MVP
```

### Rules

- A task is never marked `[x]` on the strength of a rendering UI. Verify behaviour.
- Never start a `[~]` task by guessing the blocked decision — resolve it in `status.md` first.
- Update `status.md` in the same commit that changes a task's status.
- New work becomes a task here before it is written. No untracked side changes.

### Current state of the roadmap

T001–T005 (Foundation), T010/T011 (public site), T020–T038 except T034/T035 (full Student experience,
including T037a Day 2 Resources), T021/T040–T045 (full Mentor experience) and T022/T050–T055 (full
Academy experience) are complete on mock data — see `status.md` for the verified snapshot. T012
(Pricing) skipped as P1. T013/T014 (real Supabase authentication + role-based access) are now also
complete as of 2026-09-19 — see `status.md` §11. T039 (5-Day SSB Practice Journey, previously deferred)
complete as of 2026-09-20. Remaining: T034/T035 (AI feedback, blocked on B3), and Phase 6 quality/security
audits, which still need to account for the mock-data gap documented in status.md → Technical Debt.
Phase 8 (role-based platform, T080–T089, `specs.md` §8a) was added 2026-10-07 from the user's
platform brief. T080 (auth, users, roles, RBAC) comes first.

---

# Phase 0 — Foundation

## T001 — Repository inspection & reconciliation — P0 — `[x]`

**Why:** Every other task assumes a known starting point. This roadmap currently assumes nothing
exists; that assumption must be replaced with fact.

**Depends on:** repository access.

**Requirements**
- Inspect structure, routing, existing components, hooks, API layer, types.
- Record installed versions: Next.js, React, TypeScript, Tailwind, shadcn/ui, Lucide.
- Record environment variables present and required.
- Record lint/build configuration and whether both pass.
- Identify reusable components, partial implementations, TODOs and dead code.
- Update `status.md` §Architecture and §Implementation with `VERIFIED` / `PARTIAL` / `BROKEN` marks.
- Re-mark any task below that is already implemented.

**Acceptance:** `status.md` contains no `UNVERIFIED` entry for anything that exists in the repository,
and no task here contradicts the code.

**Tests:** n/a (audit task). `npm run lint` and a production build must be attempted and their real
result recorded.

---

## T002 — Development standards — P0 — `[x]`

**Why:** Conventions decided after code exists are conventions that get violated.

**Depends on:** T001.

**Requirements:** confirm ESLint, Prettier, TypeScript strict mode, Tailwind config, shadcn/ui setup,
Lucide; agree file/folder naming; document deviations in `AGENTS.md` §5.

**Acceptance:** project installs, lints, type-checks and builds from a clean checkout with documented
commands.

**Tests:** CI-equivalent command sequence runs clean locally.

---

## T003 — Design token layer (Glass Capsule) — P0 — `[x]`

**Why:** The design system in `AGENTS.md` §7 is mandatory and token-driven. Building screens before
tokens guarantees scattered literals and an inconsistent UI.

**Depends on:** T002.

**Requirements**
- Implement every token listed in `AGENTS.md` §7.10 in the Tailwind/CSS layer.
- Navy brand scale, light background scale, muted text, glass opacity, blur, border opacity, two
  shadow levels, capsule radii, spacing scale, motion duration and easing.
- Provide a `prefers-reduced-motion` override that disables transform and opacity animation.
- No component may use a raw colour, radius, blur or duration literal after this task.

**Acceptance:** a token change (e.g. navy hue, capsule radius) propagates across the app without
editing any component.

**Tests:** lint rule or review checklist that flags raw hex values and arbitrary radii in components.

---

## T004 — Capsule primitive components — P0 — `[x]`

**Why:** The whole UI is built from three capsule levels. They must exist once, not per page.

**Depends on:** T003.

**Requirements**
- `CapsulePrimary`, `CapsuleSecondary`, `CapsuleSmall` — icon + label + optional description.
- All eight states: default, hover, pressed, selected, disabled, loading, success, error.
- Hover: `translateY(-1px…-3px)`, scale ≈ 1.01–1.02, slightly stronger shadow. Press: slight
  scale-down with smooth recovery. No spring, no bounce.
- Keyboard focusable with a visible focus ring; correct semantics (button vs link).
- Responsive sizing per `AGENTS.md` §7.9, including horizontal-scroll behaviour for small capsules.

**Acceptance:** all three levels render correctly at 320px, 768px, 1280px and 1920px; every state is
reachable by keyboard; reduced-motion disables animation; contrast passes with the glass applied.

**Tests:** interaction state test for one capsule level; axe/keyboard pass on a capsule group.

---

## T005 — Base UI system — P0 — `[x]`

**Why:** Non-capsule surfaces (forms, tables, dialogs) still need consistency.

**Depends on:** T003.

**Requirements:** typography scale, spacing usage, buttons, inputs, selects, dialogs, tabs, badges,
tables, alerts, and shared loading / empty / error state components.

**Acceptance:** all three role experiences consume the same primitives; no page defines its own
button, badge or empty state.

**Tests:** visual review against `AGENTS.md` §7.11 checklist.

---

# Phase 1 — Public Shell & Access

## T010 — Public layout — P0 — `[x]`
**Depends on:** T004, T005.
**Requirements:** header, footer, primary CTA, responsive layout, correct metadata scaffolding.
**Acceptance:** layout holds at 320px–1920px with no horizontal overflow; nav is keyboard operable.

## T011 — Landing page — P0 — `[x]`
**Why:** First contact with the product; drives signup.
**Depends on:** T010. **Spec:** `specs.md` §5.1.
**Requirements:** value proposition, student/mentor/academy benefits, AI-assisted preparation,
practice + feedback explanation, mentorship, progress tracking, CTA.
**Acceptance:** a visitor can state what the product does and how to start within one screen-scroll;
title, description and semantic headings present; no fabricated statistics or testimonials.
**Tests:** metadata smoke test; Lighthouse accessibility pass on the page.

## T012 — Pricing page — P1 — `[ ]`
**Depends on:** T010. **Spec:** `specs.md` §5.2.
**Requirements:** student plan(s), academy/demo CTA, clear plan information, responsive layout. No
billing integration.
**Acceptance:** no control implies a payment capability that does not exist.

## T013 — Authentication — P0 — `[x]`
**Decision resolved 2026-09-18:** Supabase Auth (`status.md` → Decisions, B2).
**Built 2026-09-19:** real signup/login/logout/password-reset via Supabase, after the Student/Mentor/
Academy UIs were reviewed on mock data first (`status.md` §11). Mentor accounts are invite-only
(academy admin → real Supabase invite email, not self-signup), per `specs.md` §8.5.
**Fixed 2026-09-21:** `app/auth/callback/route.ts` only handled the PKCE `code` link format; mentor
invite and password-reset emails are server-initiated and arrive as `token_hash`+`type` instead, so
every such link landed on "link invalid or expired" (bug S49). Now handles both. See `status.md` §13a.
**Why:** Everything role-scoped depends on identity.
**Spec:** `specs.md` §5.3.
**Requirements:** login, signup, logout, session handling, password recovery if applicable,
role-aware redirect, expired-session handling. Secrets stay server-side.
**Acceptance:**
- Valid credentials reach the correct role dashboard.
- Invalid credentials produce a clear, non-enumerating error.
- Logout invalidates the session; back-navigation restores nothing.
- Session expiry redirects with a clear message.
**Tests:** login success, login failure, logout, expired session, redirect-by-role.

## T014 — Role-based access control — P0 — `[x]`
**Built 2026-09-19:** `middleware.ts` + `lib/supabase/middleware.ts` check the session and the
`profiles.role` on every request to `/student`, `/mentor`, `/academy`, `/onboarding` — unauthenticated
requests redirect to `/login`; wrong-role requests redirect to `/forbidden` (verified by direct URL
entry, not just hidden nav). Row Level Security on `profiles`/`academies` enforces the same at the
data layer. **Not yet covered:** the mentee/student/batch data those role areas display is still
mock, in-memory data (see status.md → Technical Debt) — real per-academy data isolation for that
content is separate follow-up work, not part of T014 itself.
**Why:** Role leakage is a P0 security class, not a UX defect.
**Requirements:** route groups per role, server-side authorization on every protected route and data
fetch, unauthorized state, forbidden state, session-expiry handling.
**Acceptance:** a user of one role receives a forbidden/not-found response for another role's route —
verified by direct URL entry, not by hidden navigation. Client-side hiding is never the only control.
**Tests:** unauthorized route access per role; role violation attempt; expired-session access.

---

# Phase 2 — Authenticated Shells

## T020 — Student layout — P0 — `[x]`
## T021 — Mentor layout — P0 — `[x]`
## T022 — Academy layout — P0 — `[x]`

**Depends on:** T004. (Originally also T014; per the 2026-09-18 sequencing decision these are built
now on mock data with **no server-side auth guard yet** — direct URL access to any role's routes is
expected and acceptable until T013/T014 land. This must be recorded as open technical debt in
`status.md` until closed.)
**Requirements (each):** navigation per `specs.md` role navigation (MVP-active items only), header,
profile menu, notifications surface, responsive navigation pattern, breadcrumb/back affordance for
nested capsule navigation.
**Acceptance (each):**
- Only MVP-active destinations appear; deferred features are absent, not stubbed.
- Nested navigation preserves the visual language (`AGENTS.md` §7.6).
- Navigation is fully keyboard operable and works at 320px without a shrunken desktop sidebar.
**Tests:** role navigation renders correct items per role.

---

# Phase 3 — Student MVP (core loop)

## T030 — Student onboarding — P0 — `[x]`
**Depends on:** T013, T020. **Spec:** `specs.md` §6.2.
**Requirements:** student information, target exam / preparation stage, academy relationship where
applicable, preparation goals, validation, completion state.
**Acceptance:** new student completes onboarding and reaches the dashboard; cannot be silently
skipped or repeated; a refresh mid-flow does not lose entered data.
**Tests:** onboarding completion; validation failure; resume after refresh.

## T031 — Student dashboard — P0 — `[x]`
**Depends on:** T030. **Spec:** `specs.md` §6.3.
**Requirements:** header, overall readiness, activity metrics, Today's Mission, upcoming session, My
Progress summary, recent activity, recommendations.
**Explicitly excluded:** Achievements, Leaderboard (deferred P2 — see `specs.md` §3).
**Acceptance:**
- Answers "what do I do today / how am I performing / what should I improve".
- Zero-activity student sees a coherent dashboard with a clear first action.
- No hardcoded metric exists anywhere in the component tree.
**Tests:** empty-state dashboard; populated dashboard; no-mock-data assertion.

## T032 — Practice Zone — P0 — `[x]`
**Depends on:** T031. **Spec:** `specs.md` §6.4.
**Timing resolved 2026-09-18** (`status.md` → Decisions, B4): TAT 30s/picture + 4min writing (12
pictures + 1 blank), WAT 15s/word for 60 words, SRT 30min for 60 situations, SDT 15min/5 prompts.
**Requirements:** practice list, categories as secondary capsules, practice detail, instructions,
question/task, response input, submit flow, loading and error states; Psychology (TAT/WAT/SRT/SDT)
and Interview categories.
**Acceptance:** only real activities are listed; instructions readable before any timed portion;
leaving mid-activity warns rather than silently discarding input.
**Tests:** category navigation; activity open; in-progress navigation guard.

## T033 — Practice submission — P0 — `[x]`
**Depends on:** T032. **Spec:** `specs.md` §6.5.
**Requirements:** validation, submission state, duplicate prevention, network failure handling,
response preserved during processing.
**Acceptance:**
- One submit action creates exactly one submission; rapid clicks do not duplicate.
- Network failure leaves the response intact and re-submittable.
- Success/failure is never ambiguous to the user.
**Tests:** single submission; double-click idempotency; offline submit; navigate-away during submit.

## T034 — AI feedback — P0 — `[~]` **BLOCKED**
**Blocked by:** AI provider decision and the application-level feedback endpoint.
**Depends on:** T033. **Spec:** `specs.md` §6.6.
**Requirements:** feedback request through an application endpoint (never a provider SDK in the
browser), processing state, the five-part structure, AI-assisted indicator, retry.
**Acceptance:** feedback references the actual response; all five sections present or treated as
malformed; indicator visible without interaction; no selection-outcome or diagnostic claim.
**Tests:** successful feedback render; malformed response handling; disclaimer presence.

## T035 — AI failure handling — P0 — `[~]` **BLOCKED by T034**
**Requirements:** timeout, provider error, rate limit, empty response, malformed response, network
error, retry.
**Acceptance:** no failure loses the response; no failure exposes technical detail; retry or a clear
"try later" path always exists; the practice loop remains usable.
**Tests:** one test per failure mode, asserting response preservation and safe messaging.

## T036 — Student progress — P1 — `[x]`
**Depends on:** T034. **Spec:** `specs.md` §6.8.
**Requirements:** overall readiness, practice performance, skill-area performance, activity history,
improvement areas, trends where data suffices.
**Acceptance:** no percentage without explainable derivation; insufficient data is stated, not faked.
**Tests:** insufficient-data state; populated state.

## T037 — Student resources — P1 — `[x]`
**Requirements:** list, categories, detail, read/completion state where required.
**Acceptance:** empty state exists; completion state persists.

## T037a — Day 2 Resources (TAT/WAT/SRT/SDT/Full Day 2 external library) — P1 — `[x]`
**Depends on:** T037. **Spec:** curated externally-sourced practice library for Day 2 psychology
testing, not part of the original `specs.md` §6 wording — logged here retroactively (AGENTS.md §20)
since the feature was built as an untracked side change before this entry existed.
**Requirements (round 3, 2026-09-23):** round 2's IA held up under user review, but the UI was still too
text-heavy and visually flat. Cut redundant copy across every level (hero dropped its description line
and resource count; category hero dropped its explanation paragraph and count — that copy now lives
once, on the test card's flip-back; section-picker/test-grid headings dropped their repeat-the-heading
subtitles; the Full Day 2 banner dropped a sentence the chain visual right below it already said; the
overview page's closing "Start with TAT" line was removed as pure redundancy with the hero's own Quick
Start button). Replaced the second-level taxonomy: Learn Basics/**Examples**/Practice/Videos/Feedback →
Learn Basics/Practice/**Tests**/Videos/**Articles**/Feedback (`lib/day2/sections.ts`, rewritten) —
verified against the real dataset that dropping "Examples" orphans nothing (every `example`-tagged
resource also carries `learn` or a practice/test purpose). Replaced all five `Day2Visual` category marks
with fuller illustrated scenes (same line-art language) instead of sparse sketches, added a subtle
gradient wash to card visual bands, and slowed/smoothed the flip and entrance animations
(`--motion-duration-flip` 480ms→650ms with a new calmer `--motion-easing-premium` curve,
`--motion-duration-entrance` 420ms→520ms, longer stagger) — all still `prefers-reduced-motion`-safe via
the existing global rule. No change to the underlying dataset or to Supabase auth.
**Requirements (round 2, 2026-09-22):** round 1 (below) still dumped a whole category's resources on
one page; the user rejected it after visual inspection as "a database/resource dump" and asked for a
true three-level progressive-disclosure IA instead:
`/student/resources/day-2` (orientation only — short hero with an illustration + Quick Start CTA, a
TAT→WAT→SRT→SD/SDT→Full Day 2 journey strip, a slim "Recommended for beginners" row, a 5-card flip-card
test grid, an optional Recently Viewed strip) →
`/student/resources/day-2/[tat|wat|srt|sd-sdt|full-day]` (category hero, then "What do you want to
do?" — only the sections with a real matching resource: Learn Basics/Examples/Practice/Videos/Feedback,
`lib/day2/sections.ts`; Full Day 2 additionally gets its own chain banner + "Start Full Day 2" CTA) →
`/student/resources/day-2/[category]?do=<section>` (only then do resources actually render, scoped to
that one section, with its own search). Five test cards and every section card use one shared flip-card
component (`day2-flip-card.tsx`) — front: visual + title + count + Explore; back (hover on desktop,
or an independent keyboard/tap info-toggle button): one-sentence "what is this". Five restrained
per-category accent colours were added as a deliberate, scoped exception to `AGENTS.md` §7.1 (Decisions
Register, status.md). Resource cards dropped verification-status and pricing/access badges from the
card face entirely — that research metadata still lives in the data, it's just not printed. Every
resource still links out to its real source; AI-feedback tools still carry their accuracy disclosure.
No change to the underlying curated dataset (`lib/mock/day2-resources.ts`) — only which of its fields
the UI prints.
**Requirements (round 1):** a hub-and-spoke IA, not a single-page dump of all 57 resources:
`/student/resources/day-2` is orientation only — hero, a TAT→WAT→SRT→SD/SDT→Full Day 2 journey strip,
a "New to Day 2?" guided flow, and a 5-card category grid with real, data-driven resource counts — and
shows no individual resource. Each test has its own page at
`/student/resources/day-2/[tat|wat|srt|sd-sdt|full-day]` (`lib/day2/categories.ts` holds the slug↔
category mapping) showing only that test's resources: a breadcrumb + back link, a category hero, that
category's featured resource as "Recommended starting point", the rest grouped into Study
Guides/Examples/Practice/Videos/Feedback (`lib/mock/day2-resources.ts`, sourced from
`docs/day2-final-curated-resources.md`) with only non-empty groups rendered — SD/SDT stays honestly
thin rather than padded — plus a category-scoped search + group filter. Every resource links out to
its real source (no scraped/reproduced content); AI-feedback tools carry an unverified-claims
disclaimer.
**Acceptance:** no invented resources, URLs, ratings, reviews, statistics or resource counts; an
invalid category slug 404s; empty states exist at all three levels; accessible (keyboard, focus states,
status never colour-only; flip cards keyboard/tap-operable independent of hover); responsive with no
horizontal overflow (verified at 1440/768/390px); animations respect `prefers-reduced-motion`; reachable
only through the normal authenticated student flow (no route-specific auth bypass, dev or otherwise) —
verified in round 2 with a real signed-up browser session (not just an anonymous-redirect check).
**Tests:** `tests/unit/components/day2-section-picker.test.tsx` (non-empty-only sections, thin-category
case, links carry a `?do=` query) and `tests/unit/components/day2-resource-list.test.tsx` (section-scoped
results, back link, search + empty state, no verification/pricing text on a card, real-URL/new-tab link
safety) — both run against the real curated dataset via `getDay2ResourcesByCategory`. Round 1's
`day2-category-explorer.test.tsx` was deleted along with the component it tested (split into the two
files above).

## T038 — Student profile — P1 — `[x]`
**Requirements:** profile info, edit, validation, account settings.
**Acceptance:** edits persist; a failed save does not lose input.

## T039 — 5-Day SSB Practice Journey — P1 — `[x]`
**Why:** Un-deferred 2026-09-20 by explicit user direction, referencing Target SSB (targetssb.in) as
functional/structural inspiration. **Spec:** `specs.md` §6.4a (also see §3 Scope Decisions and §13).
**Depends on:** T032 (Practice Zone), T037 (reuses the resources reading/detail pattern).
**Requirements:** `/student/practice` becomes a 5-day overview (progress ring + Day 1–5 list); each
day lists its modules (`app/student/practice/[day]/page.tsx`); each module resolves via
`app/student/practice/[day]/[module]/page.tsx` to reading/info content, a self-paced practice bank
(MCQ or free-text), a timed test (new MCQ runner for OIR/OIR Non-verbal; PPDT reuses the existing
carousel runner), the Final Self Assessment checklist, or the Day 5 summary. Day 2's Test cards and
Day 4's Personal Interview card link to the *existing* Psychology/Interview routes (T032/T033)
instead of duplicating that flow — a direct hit on a module URL with an `href` redirects to the real
page rather than rendering empty content.
**Acceptance:**
- Every module in `specs.md` §6.4a resolves to a working page; no dead links.
- Progress counts/percentages are always computed from real content-array lengths, never invented.
- Existing Psychology/Interview behavior (T032/T033) is unchanged.
- No hydration mismatch: components reading localStorage-derived progress start at the SSR-safe
  default and update post-mount, not via a value computed directly (or via a lazy initializer) during
  render — verified by a full signed-up walkthrough with zero client console/page errors.
**Tests:** manual full-journey walkthrough (signup → every day → a practice bank → a timed test →
self-assessment → final summary) in a production build, zero console/page errors; `npm run build` /
`npx tsc --noEmit` / `npx eslint .` all clean.
**Technical debt carried forward (see `status.md` → Technical Debt):** all bank content is small
placeholder data (real counts, not the reference product's production-scale banks); no backend
persistence (same mock/localStorage pattern as the rest of Student, T014's known gap); no mentor/
academy visibility into journey progress; AI feedback on journey submissions is blocked on B3, same
as T034.

## T039b — Interview & Conference practice depth — P1 — `[-]`
**Why:** User request 2026-09-24: improve Day 4's Personal Interview and Day 5's Conference.
**Spec:** `specs.md` §6.4b. **Depends on:** T039.
**Requirements:** saved answers in every free-text practice bank · per-question guidance and a
self-review checklist for interview/conference questions · PIQ form → template-generated interview
questions · timed mock interview and mock conference with a review screen.
**Acceptance:** as listed in `specs.md` §6.4b.
**Tests:** unit (answer store, PIQ generator, mock question selection) · integration (runner restores
and keeps answers, guidance and self-review, PIQ form validation, mock run to review) · e2e not
possible for these logged-in routes until seeded test accounts exist (see T066).

---

# Phase 4 — Mentor MVP

## T040 — Mentor dashboard — P0 — `[x]`
**Depends on:** T021, T014. **Spec:** `specs.md` §7.2.
**Acceptance:** the mentor can identify a concrete next action within one screen; a mentor with no
mentees sees a coherent empty state; all metrics real.

## T041 — Mentee list — P0 — `[x]`
**Requirements:** list, search where necessary, useful filters, performance, weak areas, evaluation
status, last activity.
**Acceptance:** authorisation is enforced server-side, not by client filtering.
**Tests:** mentor sees only assigned mentees.

## T042 — Mentee detail — P0 — `[x]`
**Requirements:** overview, batch, performance, activity, AI feedback, mentor feedback, evaluation
action, session action where applicable.
**Acceptance:** URL tampering to a non-assigned student returns forbidden/not-found with no partial
data leak.
**Tests:** IDOR attempt on mentee detail.

## T043 — Mentor evaluation — P0 — `[x]`
**Spec:** `specs.md` §7.5.
**Acceptance:** draft recoverable; submission idempotent; evaluation appears on the student record
with evaluator and timestamp; only approved criteria used.
**Tests:** draft save/restore; double submit; student-side visibility.

## T044 — Mentor sessions (basic) — P1 — `[x]`
**Requirements:** list, detail, create basic session, scheduled/completed/cancelled, join/view where
applicable. No complex scheduling infrastructure.
**Acceptance:** a created session appears on both mentor and student views; cancellation reflects in
both.

## T045 — Mentor profile — P1 — `[x]`

---

# Phase 5 — Academy Admin MVP

## T050 — Academy dashboard — P0 — `[x]`
**Spec:** `specs.md` §8.2.
**Acceptance:** every figure scoped to the admin's academy server-side; each chart has a stated
interpretation; attention signals state their reason and never judge character.

## T051 — Student management — P0 — `[x]`
**Acceptance:** duplicate validation on add; auditable status changes; no cross-academy assignment.
**Tests:** cross-academy assignment rejected.

## T052 — Batch management — P0 — `[x]`
**Acceptance:** removing a student from a batch preserves their history.

## T053 — Mentor management — P1 — `[x]`
**Acceptance:** invited-but-not-accepted mentors are visibly distinct from active mentors.

## T054 — Academy reports — P1 — `[x]`
**Acceptance:** insufficient data is stated plainly rather than rendered as an empty or misleading
chart.

## T055 — Academy profile & settings — P1 — `[x]`

---

# Phase 6 — Cross-Cutting Quality

## T060 — Authorization audit — P0 — `[x]`
**Status (2026-10-19):** run as part of T109; findings fixed or tracked there.
**Covers:** role permissions, resource ownership, academy isolation, direct URL access, manipulated
IDs, expired sessions.
**Acceptance:** every finding is either fixed or filed as a P0 bug in `status.md`. No client-only
control remains on a sensitive path.
**Tests:** the full security set in `AGENTS.md` §17.

## T061 — State audit — P0 — `[x]`
**Status (2026-10-19):** run as part of T109; findings fixed or tracked there.
For every major feature: loading, empty, error, success, retry/recovery.
**Acceptance:** no feature reaches production with an undefined state; no raw technical error surfaces.

## T062 — Responsive audit — P0 — `[x]`
**Status (2026-10-19):** run as part of T109; findings fixed or tracked there.
Desktop, laptop, tablet, mobile; navigation, capsules, tables, charts, forms, dialogs.
**Acceptance:** no horizontal overflow at 320px; capsules adapt rather than shrink.

## T063 — Accessibility audit — P0 — `[x]`
**Status (2026-10-19):** run as part of T109; findings fixed or tracked there.
Keyboard, focus, labels, semantic headings, button names, contrast (with glass applied), screen-reader
structure, non-colour status, touch targets, reduced motion.
**Acceptance:** no critical action or status depends on colour alone; all interactive capsules are
keyboard reachable with visible focus.

## T064 — Performance audit — P1 — `[ ]`
Initial load, dashboard requests, duplicate requests, large lists, charts, images, client JS, and
blur cost (no stacked or animated `backdrop-filter`).
**Acceptance:** measured numbers recorded in `status.md`; no invented targets.

## T065 — Security audit — P0 — `[x]`
**Status (2026-10-19):** run as part of T109; findings fixed or tracked there.
No committed secrets, environment variables checked, server-side authorization, input validation,
cross-academy isolation, sensitive API responses, safe error messages, rate limiting where required.

## T066 — Critical testing — P0 — `[-]`
Authentication, role access, onboarding, practice submission, AI feedback, AI failure, mentor
evaluation, academy access, academy isolation, form validation.
**Acceptance:** the suite runs in CI and fails the build on regression.
**Progress (2026-09-20):** Test runners installed (Vitest + React Testing Library for unit/component,
Playwright for e2e) — `npm test` / `npm run test:e2e`. 32 Vitest cases + 9 Playwright cases passing,
covering auth validation, the route→role authorization mapping, login-form behavior (including
AGENTS.md §11's "never lose the student's input" rule), and unauthenticated route-guard redirects.
Full manual + automated test-case index: `tests/TEST_CASES.md`. **Still open:** CI wiring (no
pipeline exists yet to make this "fail the build on regression"); academy-isolation cases are
written as `.todo`/`GAP` because the behavior they'd test doesn't exist until T060's backend
migration; AI feedback cases (`STU-05`, `STU-06`) blocked on B3; several P0/P1 cases across mentor/
academy workflows remain manual-only (see `tests/TEST_CASES.md` §§2–5 status column).
**Progress (2026-09-24):** Suite split into three explicit layers — `tests/unit`, new
`tests/integration`, `tests/e2e` — each runnable on its own (`test:unit` / `test:integration` /
`test:e2e`). 84 Vitest (52 unit/component + 32 integration) + 9 Playwright cases passing. New
integration coverage includes the logged-in role guard (wrong role / missing profile → `/forbidden`),
which e2e can't reach without seeded accounts. CI added (`.github/workflows/ci.yml`). Local e2e
timeouts fixed (one worker against the dev server). **Still open:** CI hasn't run on GitHub yet —
needs the branch pushed and the two Supabase repo secrets set for the e2e job; "fail the build on
regression" also needs a branch-protection rule requiring the CI checks on `main`.

---

# Phase 7 — MVP Polish

## T073 — Academy shell + dashboard redesign — P1 — `[x]`
**Why:** User request 2026-09-24: Academy admin needs a premium, reusable shell and an actionable dashboard (reference design supplied).
**Requirements:** reusable navy sidebar with separate reusable footer · config-driven navigation · header · responsive (rail/drawer) · dashboard built from shared components on the existing data contract · no fabricated data.
**Acceptance:** dashboard renders from `getDashboardData`/`getStudents`/`getMentors`; empty state works; no horizontal overflow at 390/820/1440px; lint, typecheck, tests, build pass.
**Update 2026-10-03:** trend chart, assessment radar and upcoming sessions added on demo-flagged data (`getAnalytics()`); real data needs new assessment-score, skill-rubric and sessions tables. KPI month-over-month deltas still deferred (no history).
**Tests:** unit — `tests/unit/lib/academy-dashboard-view.test.ts`.

---

## T074 — Academy Students management page — P1 — `[x]`
**Why:** User request 2026-10-04: production-quality student list for the Academy Admin.
**Acceptance:** search + filters + sort work together via URL params; pagination; add student via dialog with validation/loading/success/error; row actions limited to supported operations; empty, no-results and error states; responsive (table → cards); lint/typecheck/tests pass.
**Open (needs data model):** real Supabase `students` table, email, created date, edit student, per-student mentor assignment.
**Tests:** unit — `tests/unit/lib/academy-student-list.test.ts`.

---

## T075 — Academy Batches management (Supabase) — P1 — `[-]`
**Why:** User request 2026-10-04: a real, end-to-end Batches MVP for the Academy Admin.
**Acceptance:** list/search/filter/sort/paginate from Postgres; create + edit (name, mentor, start date); assign/change mentor; archive/restore; summary counts from the database; loading/empty/no-results/error states; admin-only writes enforced server-side and by RLS; no service-role key; lint/typecheck/tests pass.
**Status:** code + unit tests done; blocked only on applying `0003_batches.sql` and live verification by a signed-in admin.
**Deferred:** per-batch student counts (needs `students.batch_id`), batch detail page, delete.
**Tests:** unit — `academy-batch-logic.test.ts`, `batches-supabase.test.ts`.

---

## T076 — One workspace shell for every role — P1 — `[x]`
**Why:** User request 2026-10-07: every role should get the reference image's dark navy sidebar,
not only Academy.
**Requirements:** generalise the Academy shell into `components/layout/workspace/` (brand,
navigation, mobile drawer, header, sidebar footer, `WorkspaceLayout`). Student, Mentor and Academy
use it now; Super Admin adopts it when T080 (PR #8) is updated. Rename the scoped CSS classes
`.academy-app/-sidebar/-nav-item` to `.workspace-*`.
**Acceptance:** each workspace shows the navy sidebar with its role in the wordmark and the role
label in the header. The mobile drawer works, there is no horizontal overflow at 375px, and Academy
is visually unchanged. Lint, typecheck, tests and build pass.
**Done with PR #8 merged in:** `/admin` uses `WorkspaceLayout`, and the old glass
`components/layout/{app-shell,sidebar,top-header,mobile-tab-bar}.tsx` are deleted.

## T070 — Design system consistency pass — P1 — `[ ]`
**Updated 2026-09-19:** the design system itself changed (Glass Capsule → Apple-Inspired Glass UI v3,
`AGENTS.md` §7, see `status.md` → Decisions). The core migration (tokens, shell, primary dashboards)
is done; this task now means finishing the sweep on secondary pages (batches, students, mentors,
reports, settings, evaluations, sessions, resources, progress) onto `StatCard`/`ListPanel`/`PageHeader`
throughout, plus dropdown/`<Select>` glass-thick styling — see `status.md` → Technical Debt.
**Requirements:** verify every screen against `AGENTS.md` §7.13; confirm glass tier usage, accent
usage, icon family, spacing, typography, token usage.
**Acceptance:** zero raw colour/radius/blur/duration literals in components; every acceptance-test
item in §7.13 answers "yes" on every screen.

## T071 — Dashboard review — P1 — `[ ]`
Student: clear daily action, progress, improvement area.
Mentor: students needing attention, pending evaluations, schedule.
Academy: readiness, batch performance, students needing attention.

## T072 — Production readiness — P0 — `[ ]`
Production environment variables, build succeeds, lint succeeds, tests pass, security reviewed,
responsive reviewed, no debug logs, no mock data in production paths, public metadata reviewed.

---

# Phase 8 — Role-based platform (brief 2026-10-07)

Spec: `specs.md` §8a. One branch and one PR per phase into `gaurav-vv/EliteCadet-ssb` `main`,
merged in order. Every phase connects frontend and backend against the real database.

## T080 — Phase 1: Authentication + Users + Roles + RBAC — P0 — `[-]`
**Why:** the brief's foundation; every later phase depends on it. Also closes two security holes on
`main`: users could rewrite their own `profiles.role`, and signup trusted a browser-sent role.
**Branch:** `feat/admin-access-foundation` (PR #8, reworked from the earlier grant model).
**Requirements:** migrations `0004_super_admin_role.sql` (enum value, run alone) and
`0005_users_rbac.sql` (profiles as central users table, role-profile tables, hardened signup trigger,
privileged-column guard, super-admin RLS, audit log). Middleware maps `/admin` → `super_admin` and
signs out suspended accounts. `lib/server/{permissions,auth,users}` (RBAC rules, guards,
validation, repository, service). `/admin` dashboard, User Management list, and user detail with
role/status changes and history.
**Acceptance:** `specs.md` §8a.3 (Phase 1 block). Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0004 then
0005, bootstrapping the first super admin, and a live check with real accounts.
**Tests:** unit — `rbac.test.ts`, `users-validation.test.ts`, `users-service.test.ts`,
`users-repository.test.ts`, `login-suspended.test.ts`, `middleware-role.test.ts`, `redirect.test.ts`;
integration — `middleware-session.test.ts`; e2e — `/admin` logged-out redirects.

## T081 — Phase 2: Academies + Academy Admin — P0 — `[-]`
**Spec:** `specs.md` §8a.3b. **Depends on:** T080. **Branch:** `feat/phase-2-academies` (stacked on
T076/T080).
**Requirements:** migration `0006_academies.sql` (academy profile + status, super-admin
insert/update, academy-admin update of their own academy, status/owner guard trigger,
`academy_member_counts` security-invoker view). `lib/server/academies` (validation, repository,
service). Super Admin `/admin/academies` list and detail: create, edit, suspend/reactivate, members
(add by email with role, remove students), history. "Change academy" on user detail. Academy Admin
settings read and write the real academy. Members of a suspended academy are signed out and can't
log in.
**Acceptance:** `specs.md` §8a.3b (Phase 2 block). Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0006 and a
live check with real accounts.
**Tests:** unit — `academies-validation.test.ts`, `academies-service.test.ts`, `blocked.test.ts`,
`users-validation.test.ts` (`checkAcademyChange`), `rbac.test.ts`, `login-suspended.test.ts`;
integration — `middleware-session.test.ts` (academy suspension).

## T082 — Phase 3: Batches + Students + Mentor assignment — P0 — `[-]`
**Spec:** `specs.md` §8a.3c. **Depends on:** T081. **Branch:** `feat/phase-3-batches` (stacked on
T081).
**Requirements:**
- Migration `0007_batch_membership.sql`: `batch_students` (one batch per student) and
  `batch_mentors` (many per batch) replace `batches.mentor_id`, with existing assignments copied.
  A role/academy integrity trigger, mentor-scoped RLS, the `batch_overview` and `academy_students`
  views, `academy_add_student` / `academy_remove_student`, and invited students joining their
  academy.
- Academy Admin: Students (real list, filters, add by email or invite, change batch, remove),
  student detail, batch detail (assign/remove mentors, add/remove students), and Mentors (real
  list and invite).
- Mentor: Mentees and mentee detail scoped to their own batches.
**Acceptance:** `specs.md` §8a.3c (Phase 3 block). Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0007 and a
live check.
**Tests:** unit — `academy-people-validation.test.ts`, `academy-people-service.test.ts`,
`batches-supabase.test.ts` (membership actions), `academy-batch-logic.test.ts`.

## T083 — Phase 4: Global content management — P1 — `[-]`
**Spec:** `specs.md` §8a.4. **Depends on:** T082. **Branch:** `feat/phase-4-content` (stacked on T082).
**Requirements:**
- Migration `0008_contents.sql`: `contents` (all brief fields, draft/published/archived, never
  deleted, https-only links) and `content_assignments` (one academy or one batch each).
  `can_read_content()` is the single reader rule, enforced by RLS.
- `lib/server/content`, plus the Super Admin Content Library: category tabs with counts, filters,
  create/edit, publish/unpublish/archive/restore, academy/batch assignments.
- A Library for students, mentors and academy admins showing only what RLS allows.
**Acceptance:** `specs.md` §8a.4 (Phase 4 block). Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0008 and a
live check.
**Tests:** unit — `content-validation.test.ts`, `content-service.test.ts`, `rbac.test.ts`.

## T083b — Practice banks and saved practice — P1 — `[-]`
**Spec:** `specs.md` §8a.4g. **Depends on:** T083, T089. **Branch:** `feat/t083b-practice-content`
(stacked on T089). **Decided 2026-10-08:** banks and saved practice; Super Admin edits banks;
answers readable by the student and their mentors, counts only for admins.
**Requirements:**
- Migration `0014_practice.sql`:
  - `practice_banks` and `practice_items`, seeded with the shipped content (209 questions)
  - `practice_answers` and `practice_attempts`, with MCQ scored in the database, idempotent on the
    client key
  - `is_my_mentee()`, `practice_stats()` (counts only) and `practice_move_item()`
  - `student_progress` gains practice counts
- Server: `lib/server/practice/{validation,service,journey-progress}.ts`, `lib/actions/practice.ts`.
  The journey structure moves to `lib/practice/journey.ts`, the psychology list to
  `lib/practice/activities.ts`.
- Runners save to the account:
  - self-paced answers autosave, with a retry on failure
  - tests and mock runs submit through server actions
  - progress ring, badges, continue card and final summary are server-rendered from saved answers
- Super Admin **Practice Banks** pages: list, add, edit, reorder, hide or show.
- Student dashboard: Today's Mission and practice streak. Mentor mentee page: Practice section.
  Academy Performance: Practice Done column.
- Removed:
  - `lib/mock/{practice,ssb-journey}.ts` (moved) and `lib/api/{practice,ssb-journey}.ts`
  - `lib/student/{practice-answers,mock-attempts}.ts` and the journey part of
    `ssb-journey-progress.ts`
  - their tests
- Stays on the device by design: the PIQ form and its answers, the self-assessment and onboarding.
  Resources and the curated Day-2 library stay in code.
**Acceptance:** `specs.md` §8a.4g. Lint, typecheck, tests, build and `supabase/tests` pass.
**Status:** code and tests done; database layer verified on a local Postgres; UI reviewed locally with
sample data. Waiting on applying 0014 to the real project.
**Tests:** unit — `practice-validation.test.ts`, `practice-service.test.ts`, `practice-journey.test.ts`;
integration — `bank-practice-runner.test.tsx`, `mock-session.test.tsx` (rewritten);
`supabase/tests/workflow-check.sql` (25 practice checks).

## T084 — Phase 5: Mentor content, starter templates and content requests — P1 — `[-]`
**Spec:** `specs.md` §8a.4 (Mentor content, decided 2026-10-08). **Depends on:** T083.
**Branch:** `feat/phase-5-mentor-content` (stacked on T083).
**Requirements:**
- Migration `0009_mentor_content.sql`: mentor-owned rows in `contents`, pinned to
  assigned/student by trigger. Mentor RLS covers own read/insert/update and sharing only with
  batches the mentor teaches. `is_template` and `template_source_id` for platform starter
  templates. `content_requests`, with `respond_to_content_quote`, `cancel_content_request` and
  `deliver_content_request` enforcing the lifecycle.
- Mentor: My Content (create/edit/publish/archive, share with own batches), Starter templates
  ("Use this template" copies into My Content), and Content requests (request, accept/decline a
  quote, cancel, open delivered content).
- Super Admin: "Offer as a starter template" on platform content, and Content Requests (quote in
  INR, mark in progress, deliver, mark fee settled).
- Fees are recorded and settled outside the app; there's no automated billing.
**Acceptance:** `specs.md` §8a.4 (Phase 5 block). Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0009 and a
live check.
**Tests:** unit — `mentor-content-service.test.ts`, `content-requests-service.test.ts`,
`content-requests-validation.test.ts`, `content-service.test.ts`.

## T085 — Phase 6: Session scheduling — P1 — `[-]`
**Spec:** `specs.md` §8a.4b. **Depends on:** T084. **Branch:** `feat/phase-6-sessions` (stacked on T084).
**Requirements:**
- Migration `0010_sessions.sql`: `mentor_availability` (weekly IST slots), `sessions` (one batch
  and one mentor who teaches it, online with an https link or offline with a location, whole
  batch or selected students, scheduled/completed/cancelled with a reason, at most 8h) and
  `session_participants` (students of that batch only). A btree_gist exclusion constraint
  prevents a mentor double-booking. `can_see_session()` is the single visibility rule (RLS).
- `lib/server/sessions` (IST ⇄ UTC validation, service), `lib/actions/sessions.ts`.
- Mentor: agenda (upcoming/past/cancelled), schedule, edit, cancel with a reason, mark
  completed, availability.
- Student: Sessions page. Academy: Sessions page. The batch page lists upcoming sessions.
- The sample-data mentor sessions UI and actions were removed. Notifications come in Phase 10.
**Acceptance:** `specs.md` §8a.4b (Phase 6 block). Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0010 and a
live check.
**Tests:** unit — `sessions-validation.test.ts`, `sessions-service.test.ts`.

## T086 — Phase 7: Assessments + Feedback — P1 — `[-]`
**Spec:** `specs.md` §8a.4c (+ §7.5). **Depends on:** T085. **Branch:** `feat/phase-7-assessments`
(stacked on T085).
**Requirements:**
- Migration `0011_assessments.sql`: `assessments` (per batch, mentor-created, JSON questions,
  draft/published/closed, questions locked once opened), `assessment_attempts` (one per student,
  draft → submitted then locked; only while open and only students of the batch) and `feedback`
  (one per attempt, in_review → reviewed then locked; reviewed requires score, strengths and
  improvement areas; score within the maximum). All enforced by triggers and RLS.
- `lib/server/assessments` (validation, service), `lib/actions/assessments.ts`.
- Mentor: Assessments (create/edit draft, open/close/reopen, submissions), Evaluations queue
  (pending / in review / reviewed), evaluate page (save draft, submit review), and assessment
  history on the mentee page.
- Student: Assessments (answer with drafts, submit once, see reviewed feedback with the evaluator
  and date). Academy: Assessments overview (nav now live).
- Removed the sample-data evaluations pages, form and actions.
**Acceptance:** `specs.md` §8a.4c (Phase 7 block). Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0011 and a
live check.
**Tests:** unit — `assessments-validation.test.ts`, `assessments-service.test.ts`.

## T087 — Phase 8: Progress tracking — P1 — `[-]`
**Spec:** `specs.md` §8a.4d. **Depends on:** T086. **Branch:** `feat/phase-8-progress` (stacked on
T086).
**Requirements:**
- Migration `0012_progress.sql`: `session_attendance` (marked by the session's mentor, only once
  the session has started, only for its participants) and `content_progress` (a student marks
  Library items done, only content they can read). Security-invoker views `student_scores` (one
  row per reviewed attempt) and `student_progress` (per-student summary).
- `lib/server/progress` (pure `compute.ts`, `service.ts`), `lib/actions/progress.ts`.
- Student: My Progress (average score, reviewed count, attendance, Library read, score trend chart
  with a table view, averages by area, strength/weak area, recent feedback, rule-based next steps
  with reasons). "Mark as done" on Library items.
- Mentor: average score and attendance columns on Mentees, a progress section on the mentee page,
  attendance marking on started sessions.
- Academy: Performance (academy totals, needs-attention with the reason, per-batch averages; nav
  now live).
- Removed the sample-data progress API and mock.
**Acceptance:** `specs.md` §8a.4d. Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0012 and a
live check.
**Tests:** unit — `progress-compute.test.ts`, `progress-service.test.ts`.

## T088 — Phase 9: Role-specific dashboards — P1 — `[-]`
**Spec:** `specs.md` §8a.4e. **Depends on:** T087. **Branch:** `feat/phase-9-dashboards` (stacked on
T087).
**Requirements:**
- `lib/server/dashboards` (pure `compute.ts`, `service.ts`): one function per role. Each checks the
  role first, scopes to the caller, and reuses the progress, sessions, assessments and people
  services.
- Student, Mentor and Academy dashboards and Academy Reports on real data. Every widget has an
  empty state, and every list links to where the user acts on it.
- No readiness score (use average reviewed score); hide Today's Mission and the streak until T083b.
- Removed:
  - the sample data: `lib/mock/{student,mentor,academy,academy-analytics}.ts` and
    `lib/api/{mentor,academy}.ts`
  - the student dashboard's `getDashboardData`
  - the demo-data actions and controls
  - the "Demo data" badge and the assessment radar
  - the dead sample-data types
  - the obsolete "known gap" isolation test (isolation is covered by the service tests)
**Acceptance:** `specs.md` §8a.4e. Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying
0004–0012 and a live check.
**Tests:** unit — `dashboards-compute.test.ts`, `dashboards-service.test.ts`,
`academy-dashboard-view.test.ts` (rewritten).

## T089 — Phase 10: Analytics + Notifications — P2 — `[-]`
**Spec:** `specs.md` §8a.4f. **Depends on:** T088. **Branch:** `feat/phase-10-analytics-notifications`
(stacked on T088).
**Requirements:**
- Migration `0013_notifications_analytics.sql`:
  - a `notifications` table: own rows only, recipients change only `read_at`, no client inserts
  - trigger-written events: sessions scheduled or cancelled, assessments opened, submissions,
    reviews, batch membership, content requests
  - `platform_analytics(p_since)`: SECURITY DEFINER, refuses everyone but a super admin
- `lib/server/notifications`, `lib/server/analytics`, `lib/actions/notifications.ts`.
- A header bell in every workspace: unread badge, a fresh list when opened, mark one or all read.
  A Notifications page for each role (the Academy nav item is now live).
- Super Admin Platform Analytics with a 30/90/365-day range (the nav item is now live).
**Acceptance:** `specs.md` §8a.4f. Lint, typecheck, tests and build pass.
**Status:** code and tests done; UI reviewed locally with sample data. Waiting on applying 0013 and a
live check.
**Tests:** unit — `notifications-service.test.ts`, `analytics-service.test.ts`.

---

## T090 — Auth flow repair + production migration catch-up — P0 — `[-]`
**Spec:** `specs.md` §8a (auth/RBAC), `AGENTS.md` §10–§12. **Depends on:** T080–T089 migrations.
**Why:** production Supabase is at 0001–0004 only (0005+ never applied), so every profile read that
selects `status`/`email`/`academies.status` fails; the code treated that failure as "no role" and sent
users to `/forbidden`. Password reset links did not return through `/auth/callback`; dev-preview
crashed without a service-role key and used a password committed to the repo.
**Requirements:**
- Profile lookups distinguish query failure (`account_unavailable`, retryable, never `/forbidden`)
  from a missing profile (`profile_missing`, signed out) — proxy, login and page guard.
- Login honours `next` only when safe and openable by the role; auth callback rejects off-site `next`.
- Signup handles "Confirm email" (no session) with a confirmation screen and an `emailRedirectTo`.
- Reset flow: link → `/auth/callback?next=/reset-password` (PKCE) or `token_hash`; reset page
  verifies the recovery session (also hash tokens from invites) and offers a new link when invalid.
- `createAdminClient()` fails with a named config error, never a fallback key; dev-preview is
  opt-in (`DEV_PREVIEW_ENABLED`), password from env, 503/409 explanations instead of HTTP 500.
- `middleware.ts` → `proxy.ts` (Next 16 convention).
- Production: apply 0005–0014 after the legacy `academy_students` table is resolved (user approval).
**Acceptance:** tests in `auth-api`, `auth-redirect`, `auth-callback`, `dev-preview-route`,
`admin-client`, `auth-flow-forms`, `middleware-session`, `login-form`; lint, typecheck, build pass;
live login, signup, reset email and migrations verified against production.
**Status:** local code + tests done (2026-10-18); catch-up verified on a simulated production DB. Production migration plan written, awaiting
approval. Reset email delivery not verified (needs custom SMTP + URL allowlist).

---

## T091 — Landing page to reference image + demo requests — P1 — `[x]`
**Why:** user-supplied design (`elitecadet-landing-reference.png`); Request Demo had no flow.
**Acceptance:** page matches the reference's layout/order; every link resolves; demo form stores a row
(insert-only RLS); no invented statistics; responsive with no horizontal overflow; lint, typecheck,
tests, build pass. **Follow-ups:** T092 super-admin demo-request list + form rate limiting; replace
cropped reference photos with licensed high-resolution images.


## T093 — File materials (PDFs and documents) in Supabase Storage — P1 — `[-]`
**Spec:** `specs.md` §8a.4h. **Decided 2026-10-19:** Super Admin, Mentors and Academy Admins upload;
students don't.
**Requirements:**
- Migration:
  - a private `materials` bucket
  - storage RLS mirroring `can_read_content()` / ownership
  - `contents` gains a file reference: path, name, type, size
  - an academy-owned content type for Academy Admin documents
- Server-side upload: type sniffed from the bytes, 50 MB limit, path built by the server. Download
  through short-lived signed URLs only.
- Content forms (Super Admin, mentor, academy) get a file field. Library rows show file type and
  size, and open through the signed link.
**Acceptance:** `specs.md` §8a.4h. Database checks cover cross-academy and non-assigned access.
**Needs:** a Supabase project (Storage can't be tested on plain Postgres).
**Status:** built and tested offline (Storage rules checked on Postgres against a stand-in of the
Storage tables; the real upload/download round trip needs a Supabase project):
- `0027` (academy owner type, runs alone) + `0028`: file columns on `contents` (written only through
  `attach_content_file` / super-admin `remove_content_file`), academy documents assigned to their
  whole academy, the private `materials` bucket (50 MB, allowed types) and Storage RLS: readers get
  only the current file of an item they can read; managers upload only to their own items' folders
  with server-shaped names; replaced files can be cleaned up, current ones can't; nothing is public
- upload (decision): prepare → browser uploads to a one-time signed URL → the server reads the first
  bytes back, checks the real type and size, then attaches; mismatches are deleted
- `/files/<id>` opens the current file through a 5-minute signed link
- file panel on Super Admin and mentor content pages; Library rows and items show type and size;
  `/academy/documents` (new nav item) for academy-wide documents
- a draft may be empty; publishing needs text, a link or a file
**Tests:** 315 database checks; 608 app tests.

## T094 — Live meeting rooms with LiveKit (WebRTC) — P1 — `[-]`
**Progress 2026-10-20:**
- Built: one-to-one and batch meetings on sessions (`0022_live_meetings.sql`); the 120-minute daily
  cap; join tokens; the room UI; mentor controls; webhook attendance. See `docs/live-meetings.md`.
- **Open:**
  - A real two-browser meeting against a running LiveKit server (not done yet).
  - Chat.
  - Tests for token scope.
  - Applying 0022 and 0023 to hosted databases.
- **2026-10-20, academy admins (0023):**
  - Admins schedule on behalf of a host mentor (the cap is the mentor's), and can start, end,
    cancel, co-host, moderate and see attendance in their own academy only.
  - New pages: `/academy/sessions/new`, `/academy/sessions/[id]` and `/room`.
  - Tests:
    - `supabase/tests/workflow-check.sql` §10: 37 checks under real RLS (academy isolation, role
      refusals, shared cap, batch > 100, webhook scope).
    - `tests/unit/lib/live-meetings-access.test.ts`: 13 tests.
  - Still open: admin edit of a meeting, chat.
- **2026-10-20, verified locally:**
  - A real two-browser meeting (`tests/e2e/live-meeting-local.spec.ts`, opt-in with
    `E2E_LIVEKIT=1`): media, host controls, webhook attendance and "end for all" pass.
  - Attendance = "joined at least once"; time in room is shown but not judged. There's no 75%
    rule.
  - Not done: a test over a real network with TURN; applying 0022–0024 to hosted databases
    (needs approval).

- **2026-10-20, meetings production pass (0025):**
  - Done:
    - Interface per `session_ref.png`.
    - Stored chat, reactions, raise hand.
    - Host controls: mute all, lower hands.
    - The End Meeting race fixed; ending reports failures, is retryable and is bounded by
      timeouts.
    - Server-side scheduled end (webhook + worker sweep).
    - The 75% attendance rule from connected time.
    - Host names for students.
  - Tests:
    - SQL §12 (246 checks total).
    - Unit tests for room logic and the meetings service.
    - e2e: a two-browser meeting with chat, reactions, hands, leave vs end and attendance.
  - Open:
    - Whiteboard, polls, breakout rooms (shown as not available).
    - Admin editing of meetings.
    - A test over a real network/TURN.
    - Applying 0022–0025 to hosted databases.

- **2026-10-25, meeting experience pass:**
  - Diagnosed `[meetings] create room failed: invalid token`: `LIVEKIT_API_SECRET` in `.env.local`
    was the dashboard's masked value (32 × "•"), so every server-signed JWT was rejected. Config,
    not code. The server now treats masked/placeholder/malformed credentials as "not set up" and
    logs which variable is wrong (names only); 401s are logged as a credential mismatch.
  - Built: join-screen camera preview, mic level, device pickers and "You'll join as <name>";
    in-room audio/video/speaker settings; speaker view with pinning (default for one-to-one) next to
    gallery; full screen; elapsed time and scheduled end on the stage; the host's raise-hand queue
    in raise order (`hand_at` attribute); "the host muted your microphone" notice.
  - Tests: `tests/unit/lib/livekit-config.test.ts` (credential checks, token scope: room, identity,
    sources, no data, TTL), room-logic queue/speaker tests, service grant fields,
    `tests/integration/meeting-prejoin.test.tsx` (permission denied, camera off, preview stopped).
    The two-browser e2e (extended for the new UI) passes against a local livekit-server.
  - [ ] **Owner:** create a new LiveKit Cloud API key and put the real key + secret in `.env.local`
    (and the host's env), then run the two-browser check (`E2E_LIVEKIT=1`) against LiveKit Cloud.
  - [ ] Product decision + migration: private post-session notes / interview evaluation for
    meetings (no existing table fits; `feedback` is per assessment attempt).

## T115 — Email delivery + independent mentors (T106 on gaurav-vv) — P0 — `[-]`
**Spec:** `specs.md` §8a.1 (mentor types), `docs/email.md`.
- [x] Diagnosed: local email goes to Mailpit (never real inboxes); Mailpit loses mail on restart;
  hosted Supabase needs custom SMTP.
- [x] Fixed: valid invite shown as expired (StrictMode double effect in `establishRecoverySession`).
- [x] Fixed: batch memberships survived academy moves (`0024_independent_mentors.sql`).
- [x] Independent mentors: super admin invite, no academy, academy-only areas empty with a notice.
- [x] Tests:
  - e2e: invite, independent mentor, reset, bad, reused and expired links.
  - SQL §11.
  - Unit: invite permissions, the recovery race, the updated academy rules.
- [x] 2026-10-20 (later): "no emails anywhere" re-diagnosed. Both flows work locally; mail is
  captured in Mailpit. The UI now says so (`LocalMailboxNote`) instead of implying delivery.
- [x] 2026-10-20: re-inviting an address that has another pending role/academy no longer "succeeds"
  silently (`decideInvite`). Pending invites are re-sent; active or mismatched accounts are refused
  with a clear message.
- [x] 2026-10-25: password reset hardened for real inboxes. A link that fell back to the Site URL
  (`/?code=…`) is forwarded to `/auth/callback`. Reset/invite sessions (token `amr`) always land on
  "Set a new password". Console hints for built-in-mailer refusals and SMTP failures (UI stays
  generic). `docs/email.md`: provider values, dashboard steps, a cross-device Reset template
  (`token_hash`), and a real-inbox test procedure. Tests: callback, proxy, helper, reset API.
- [ ] **Owner:** custom SMTP and URL configuration on the hosted Supabase project (`docs/email.md`).
  The app now uses the hosted project `ibdlhzdrchcggmtnwbyj`; its SMTP settings can't be read
  without a dashboard login or access token. Real delivery is **not verified**.
  Optional: `[auth.email.smtp]` in `supabase/config.toml` for real mail from the local stack.
  Then send yourself a real invite and a real reset.
- [ ] Apply 0022–0024 to hosted databases, after approval.
- [ ] Product decision: should independent mentors work with students outside academies? Today
  they can't; it needs a new relationship model.
**Spec:** `specs.md` §8a.4h. **Decided 2026-10-19:** LiveKit (open source; LiveKit Cloud, India
region).
**Requirements:**
- Server route that issues a join token only to the session's mentor and participants, in the join
  window, never for cancelled sessions.
- Env: `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` (server only).
- Room page `/{role}/sessions/[id]/room` built with LiveKit's React components: camera, mic, screen
  share, chat. The mentor can mute or remove participants; students join muted.
- A LiveKit webhook (signature-verified) marks attendance on join.
- Online sessions default to a room; a pasted link remains as a fallback.
**Acceptance:** `specs.md` §8a.4h. Tests cover token scope (outsider, cancelled, outside window).
**Needs:** a LiveKit Cloud project (free tier). Local testing works with `livekit-server --dev`.
**Status:** built and tested offline (tokens and webhook signatures verified with the real LiveKit
SDK and a test secret; the live call needs a LiveKit project):
- `0029_live_rooms.sql`: `sessions.use_room` (default for online sessions; a pasted link remains);
  `room_access()` (mentor still teaching the batch = host; students on the session with consent;
  never cancelled; 15 min before to 30 min after); `session_room_presence` and service-role-only
  `record_room_presence()` that marks students present from the room (never overriding a mentor's
  mark)
- fixed two existing bugs found here: the online-session constraint let a session through with no
  link (NULL passes a CHECK), and creating a session through the API failed because its read
  policy couldn't see the just-inserted row
- server: 10-minute join tokens for one room (`lib/server/rooms`), host-only mute/remove,
  `/api/livekit/webhook` (signature-checked) for attendance
- UI: `/student/sessions/[id]/room`, `/mentor/sessions/[id]/room` (LiveKit's VideoConference: camera,
  mic, screen share, chat; students join muted; host panel to mute/remove); "Join room" on session
  lists; session form chooses built-in room or a link; Permissions-Policy allows camera, mic and
  screen share for this site only
**Tests:** 335 database checks; 620 app tests.

## T095 — Session recordings — P2 (PRD: after the MVP) — `[ ]`
**Spec:** `specs.md` §8a.4h. **Depends on:** T093, T094. **Decided 2026-10-19:** record sessions.
**Requirements:**
- Mentor-only start and stop through LiveKit Egress, with a visible "Recording" indicator and a
  notice on joining.
- Output to a private Supabase Storage bucket. Signed-link playback for the session's people and
  their academy admin.
- Retention: 90 days by default, removed by a scheduled job (in the worker service).
**Acceptance:** `specs.md` §8a.4h.
**Needs:** a paid LiveKit plan for recording minutes; consent wording reviewed for students under 18.

---

# Phase 9 — PRD v2.0 MVP (adopted 2026-10-19, `specs.md` §0)

Built one at a time, in this order. Each task ships with tests, `status.md` and screenshots, as
before.

## T100 — Staging environment live — P0 — `[ ]`
Supabase staging (Mumbai) and Vercel preview deployments. Apply migrations 0001–0016. Create the
first Super Admins (`supabase/snippets/grant_super_admin.sql`). Run the 10 logged-in e2e tests and
click through every role.
**Needs (owner):** Supabase staging keys in `.env.local` / Vercel. **Acceptance:** every e2e test
passes against staging.

## T101 — AI foundation: worker service + evaluation engine — P0 — `[-]`
- A separate worker (Node + TypeScript, Railway or Render, Mumbai) with a Postgres job queue,
  retries, timeouts and dead-letter handling.
- Provider keys live only in the worker.
- One evaluation engine for every practice type:
  - versioned rubrics per dimension
  - output = evidence → rating → confidence → feedback (§0.1)
- Guardrails: output-schema validation, banned-claim checks (no selection prediction, no
  diagnosis), and "AI-generated practice evaluation" labels.
- Telemetry per call: cost and latency.
- Every AGENTS.md §11 failure is handled, and the student's answer is never lost.
**Needs (owner):** an Anthropic API key in the worker host's settings (provider decided 2026-10-19:
Claude).
**Status:** built and tested offline with a fake model client:
- migration `0017_ai_jobs.sql`
- `worker/`: queue, evaluation engine, guardrails, telemetry, `general-response` v1 rubric
- 20 worker tests (16 engine, 4 queue against Postgres)
- 12 new RLS checks (97 total)
- a CI job running both against a throwaway Postgres

**Waiting on:** a real Claude smoke test once the key exists, and deploying the worker (staging,
T100).

## T102 — AI feedback on psychology practice — P0 — `[-]`
FR-PSY-01/02. Feedback on TAT/WAT/SRT/SD submissions: observed patterns only, history over time,
shown to the student and their mentor. Timers configurable per assessment version.
**Status:** built and tested offline:
- migration `0018_psychology_feedback.sql`: a submitted TAT/WAT/SRT/SD test is queued for
  evaluation; the student is notified when it's ready; per-bank timers
- worker rubrics `psychology-{tat,wat,srt,sdt}` v1 (observed patterns only)
- results page `/student/practice/psychology/results/[id]` and "Your recent tests"
- mentor view `/mentor/mentees/[id]/practice/[attemptId]`
- Super Admin timer form on the bank page

**Tests:** 106 database checks; 28 worker tests, including the end-to-end submit → evaluate →
notify flow; 483 app tests.
**Waiting on:** the real Claude call (API key), deferred to the end by the owner.

## T103 — AI interview with dynamic follow-ups — P0 — `[-]`
FR-INT-01/02. Guided, Topic and Mock modes. Follow-up questions based on the previous answer:
clarification, evidence, depth, consistency, reflection. Structured feedback in the same session.
Can use the student's PIQ. Text answers only.
**Status:** built and tested offline:
- migration `0019_ai_interview.sql`: sessions, turns and topics; student functions start, answer
  and skip; bank fallback when an AI question fails or the student skips (stale AI follow-ups are
  dropped); feedback job on the last answer; LISTEN wake-up; notifications
- worker: AI interviewer (`question.ts`, low effort, guardrails: one question, no banned claims,
  no repeats) and the `interview` v1 feedback rubric
- app: `/student/practice/interview/ai` (start: guided, topic or mock, optional PIQ sharing; past
  interviews) and `[sessionId]` (live room with a mock timer, waiting state and skip; feedback at
  the end); mentor view and list on the mentee page

**Tests:** 119 database checks; 39 worker tests, including the full interview flow on Postgres;
495 app tests.

## T104 — Readiness profile — P0 — `[-]`
FR-DASH-02. Seven dimensions, each with a state (Developing / Improving / Strong / Needs Attention),
its evidence trail and a confidence level, computed from mentor reviews, AI evaluations, practice
and attendance. Shown to the student, their mentor and the academy (states only). Never a single
number.
**Status:** built and tested offline:
- migration `0020_readiness_signals.sql`: one access-checked function returning numbers only
- fixed, explainable rules in `lib/server/readiness/compute.ts`: mentor reviews lead once there are
  two; "improving" from recent trends; "not enough evidence" instead of guessing; confidence
- shown on the student's Progress page and dashboard, the mentor's mentee page, and the academy
  student page (states only)

**Tests:** 129 database checks; 516 app tests.


## T105 — Diagnostic assessment + personalised roadmap — P0 — `[-]`
FR-ONB-01/02, FR-PLAN-01.
- Onboarding adds: entry scheme, target date, preparation stage, language, daily study time.
- A low-anxiety diagnostic sets an immutable baseline.
- The generated roadmap is recalculated when new evidence arrives.
- Daily Mission reads from the roadmap (FR-DASH-01). Every recommendation answers "why".
**Status:** built and tested offline:
- migration `0021_diagnostic_roadmap.sql`: preferences on `student_profiles` (onboarding moves from
  the browser to the account); 12 diagnostic questions (8 multiple choice, scored in the database;
  4 written, AI feedback with rubric `diagnostic` v1); an immutable baseline plus weekly
  re-assessments
- roadmap computed by fixed rules on every view (`lib/server/roadmap`): suggested stage shown next to
  the self-reported one; up to three focus areas with reasons; daily-time split; Daily Mission of at
  most three actions, each with its reason
- pages: `/onboarding`, `/student/profile`, `/student/diagnostic` (+ `[id]`), `/student/roadmap`
  (nav item); dashboard Today's Mission now comes from the roadmap
- removed: browser-only onboarding and profile storage

**Tests:** 147 database checks; 40 worker tests; 534 app tests.


## T106 — Courses + content versioning + review workflow — P0 — `[-]`
FR-CONT-01.
- Program → course → module → lesson structure, with text and video lessons.
- Lifecycle: Draft → Review → Approved → Published → Deprecated → Archived.
- Published versions can't change; progress is tied to the version the learner used.
- SME review step with audit log. AI drafts are allowed but always reviewed.
- Uses file materials (T093).
**Needs (owner):** content authors and SME reviewers (§0.6.2).
**Status:** built and tested offline:
- migration `0022_courses.sql`: courses → modules → lessons → versioned `lesson_versions`; content
  is frozen outside Draft (trigger); every move goes through `transition_lesson_version`, which
  needs a reason to send back, refuses self-approval and audits each step; publishing retires the
  previous version; `lesson_progress` pins the version read; four empty course shells seeded
- Super Admin: `/admin/courses`, `/admin/courses/[id]`, `/admin/courses/lessons/[id]` (editor,
  review actions, versions, history)
- Student: `/student/learn`, course and lesson pages; "updated since you read it" when a newer
  version is live; lesson completions count toward readiness (Library activity) and active days
- Text lessons are plain text rendered as React (never HTML); video only from YouTube
  (privacy-enhanced) or Vimeo (do-not-track)
- Not yet: file materials inside lessons (waits for T093 uploads); lesson content itself (owner)

**Tests:** 177 database checks; 557 app tests.

## T107 — Structured mentor feedback + AI-prepared briefing — P0 — `[-]`
FR-MENT-01/02.
- Mentor evaluation per rubric dimension (dimension → evidence → rating → recommendation), tagged
  as mentor-sourced and merged into the readiness profile.
- AI briefing per student before a session: history, weak areas, recent activity.
**Status:** built and tested offline:
- migration `0023_mentor_feedback_briefing.sql`: `feedback.dimensions` (communication,
  self-awareness, interview, psychology, GTO; each with rating, evidence and recommendation;
  at least one to submit, checked by trigger); `readiness_signals` adds `mentor_dims` (counts only);
  `session_briefings` with `request_briefing`, `session_briefing_roster`, internal `briefing_facts`
  and worker-side `ai_complete_briefing`; job kind `session_briefing`
- readiness: mentor ratings count as mentor evidence and lead over AI feedback (GTO now gets
  evidence from mentors)
- worker: `engine/briefing.ts` (facts-only input, labelled output, guardrail that catches named
  selection predictions)
- mentor: rating section on the evaluation form; "Student briefings" on each session;
  `/mentor/sessions/[id]/briefing/[studentId]` (facts at once, AI summary when ready, facts-only
  when the AI is unavailable). Students see the ratings on their feedback; never the briefing.

**Tests:** 205 database checks; 49 worker tests; 572 app tests.

## T108 — AI Mentor (grounded chat) — P0 — `[-]`
FR-AI-01/02.
- Conversational guidance grounded in the approved knowledge base (T106), using retrieval.
- Explains concepts, adjusts the plan, shows "why" on request.
- Escalates to a mentor for disputed or high-stakes questions.
- Memory layers with retention and deletion (§0.5). Rate-limited.
**Status:** built and tested offline:
- migration `0024_ai_mentor.sql`: conversations, messages and escalations (student-only reads;
  mentors see only escalated questions); full-text retrieval over the live versions of published
  lessons; the student's own facts (0023) and current roadmap go with each question; one reply in
  flight and 30 questions a day; retry, rating, escalation, mentor answer, delete (with job
  copies); `purge_ai_mentor_memory()` for retention
- worker: `mentor_reply` jobs (`engine/mentor.ts`, `AI_CHAT_*` settings); replies citing a lesson
  they weren't given are rejected as `ungrounded`; same selection/score guardrails
- student: `/student/mentor` (AI Mentor nav), "Why?" evidence with lesson links, helpful rating,
  "Ask my mentor", try again, delete, retention notice
- mentor: `/mentor/questions` (Questions nav), answers appear in the student's conversation
- "Adjusts the plan": the roadmap stays rule-based (T105); the AI Mentor explains it and suggests
  actions from it, but cannot change it — changes come from new evidence or the student's own
  preferences
- Not yet: semantic (embedding) retrieval — full-text search is enough for the pilot's lesson
  count; scheduling the purge job in the hosted database (T109)

**Tests:** 241 database checks; 60 worker tests; 585 app tests.

## T109 — MVP hardening + pilot launch — P0 — `[-]`
- Run the audits: T060–T065 (authorization, state, responsive, accessibility, performance,
  security).
- Hindi-ready UI strings.
- Production environment with backups, monitoring and SMTP.
- Privacy policy, terms and consent (students may be under 18).
- Pilot with one academy.
**Status:** code side done and verified offline; launch steps need the owner (docs/ops/production-runbook.md):
- audits T060/T061/T062/T063/T065 run (static review + checks); every P0/P1 finding fixed or
  tracked below; T064 needs a deployed environment to measure
- guardian consent (`0025`): date of birth first; under-18s paused until their Academy Admin
  records a signed parent/guardian form; enforced by a database trigger on every table a student
  writes; audited; withdraw and date-of-birth correction
- security (`0026` + app): memberships follow role/academy moves; helpers require an active
  account and academy; suspension also blocks sign-in at Supabase Auth; removed mentors lose
  briefings; invite metadata never applied to existing accounts; daily AI caps (10 interviews,
  20 psychology evaluations); DB length limits; one message for add-student refusals; security
  headers; invite links from `NEXT_PUBLIC_SITE_URL`; no raw constraint text in the UI
- state: error boundaries per workspace, root 404 and global error; loading shells for student and
  mentor; every flagged form survives a dropped connection (`lib/utils/safe-action.ts`)
- accessibility/responsive: one focus ring (2px accent, 2px offset); text-grade status colours;
  44px touch targets on touch screens; dialogs scroll; skip link; 320px fixes (auth pages, batch
  names, metric labels, notification popover)
- privacy notice and terms (`/privacy`, `/terms`) with owner placeholders; linked from sign-up and
  the footer
- Hindi-ready: `lib/i18n/messages.ts` (English source, Hindi falls back, `lang` only when complete);
  shell, student/mentor/admin navigation, AI Mentor and consent strings moved
- AI Mentor retention purge scheduled via `pg_cron` where enabled
**Tracked follow-ups (not blocking the pilot unless noted):**
- legal placeholders + legal review — **blocks the pilot** (owner)
- T100 staging, production hosts, backups, monitoring, SMTP, CAPTCHA — owner, see the runbook
- full Content-Security-Policy with nonces
- ~~the header search box is not wired to anything yet~~ — done: it opens each role's main list (library, mentees, students, users) with `?q=`
- move the remaining screens' strings into the dictionary (academy navigation done); Hindi
  translation by a translator
- `import "server-only"` guards (needs the `server-only` package)
- co-mentors can edit each other's assessments and feedback in a shared batch — confirm intended
- ~~suspending an academy does not block its members' sign-in~~ — done: members are blocked with
  the academy and unblocked on reactivation unless suspended individually
- T064 performance numbers once deployed

**Tests:** 285 database checks; 60 worker tests; 593 app tests.

## T116 — Add Mentor: manual profile + invite by email (T110 on gaurav-vv) — P1 — `[-]`
**Spec:** `specs.md` §8a.3c (academy mentors), `docs/email.md` → Adding mentors. **Depends on:** T106.
**Requirements:**
- Academy → Mentors offers two methods: **Invite by email** (existing Supabase Auth invite) and
  **Add manually** (name, email, optional phone, qualifications, specialization).
- Manual add sends no email and works without SMTP. The account has no password, so there's no
  login until the mentor accepts an invite (or a reset link) and chooses their own password.
- One account per email: duplicates refused (this academy's mentor: "already one of your mentors";
  any other account: generic refusal).
- Status per mentor: active · added, not invited · invite pending · invite expired · suspended.
  Send/Resend and Revoke/Remove for never-activated mentors only. Revoking deletes the
  never-activated account, so the link stops working.
- Server-side authorization (active academy admin of that academy); RLS for reads; service role
  only after that check; every add/invite/resend/revoke audited.
**Acceptance:** both paths work end to end; duplicate, unauthorized, expiry, reuse and revoke cases
are refused safely; invite failures are reported, never shown as sent.
**Progress 2026-10-25:**
- [x] `0027_mentor_onboarding.sql` (mentor_profiles.qualifications + academy-admin read policy;
  written as 0026, renumbered 2026-10-25).
- [x] Service/repository/actions, `AddMentorPanel`, `MentorInviteActions`, list statuses.
- [x] Tests: `tests/unit/lib/add-mentor.test.ts` (25); e2e `tests/e2e/add-mentor-local.spec.ts`
  (manual → no login → invite → accept → active; invite → revoke → dead link) against local Supabase.
- [ ] **Owner:** apply 0027 to the hosted database (after approval); custom SMTP for invites
  (`docs/email.md`); confirm "Email OTP Expiration" is 3600 s or update `INVITE_LINK_TTL_SECONDS`.
- [ ] Super admin's independent-mentor invite still has no manual path or revoke (not requested).

## T117 — Student Resources redesign (T111 on gaurav-vv) + dashboard news images, dates and sources — P1 — `[-]`
**Spec:** user request 2026-10-25 (reference: `resources_ref.png`). **Depends on:** news feed work (2026-10-25).
**Requirements:**
- `/student/resources` to the reference: banner, category chips, Featured, All Resources (search via
  header, category filter, sort, Load more), Quick Links, Popular Resources, Resource Categories.
- Working Quick Link pages: Downloadable PDFs (real files), SSB Preparation Videos (embedded
  playback), Recommended Reading, Daily Current Affairs (dated official releases).
- Category pages for all six categories; article pages with breadcrumb, TOC, objectives, examples,
  exercises, takeaways, related + previous/next. Existing six resource URLs preserved.
- Dashboard news: per-article images with category fallbacks, publication dates, newest first,
  more official sources, dedupe, independent source failures, caching.
**Acceptance:** every link on the Resources pages opens a populated page; PDFs download; videos play;
news shows real dated items with real images where the source provides one; nothing fabricated.
**Progress 2026-10-25:**
- [x] 24 articles + 6 printables + 17 verified videos + reading list (`lib/content/resources/`).
- [x] Pages: main, `[slug]`, `category/[category]`, `downloads` (+ `downloads/[slug]` PDF route),
  `videos`, `reading`, `current-affairs`. Header search submits to Resources (students only).
- [x] News: PIB Ministry of Defence listing source, release photos (PIB image host only),
  hourly in-memory cache with stale fallback, entity decoding, `#pibReleaseBody` parsing fix.
- [x] Tests: `tests/unit/lib/resources.test.ts`, `tests/unit/components/resources-pages.test.tsx`,
  news tests extended; opt-in live check `tests/integration/news-live.test.ts` (`NEWS_LIVE=1`).
- [ ] Newspaper sources still excluded (licence terms, see Decisions); Army/IAF/NDA sites fail TLS
  verification (incomplete certificate chain on their servers) — revisit if they fix it.
- [ ] Reading progress ("Read" badge) is still per-browser localStorage (existing debt).
- [x] Follow-up 2026-10-25: header simplified (no banner), real Commons photographs with
  attribution, duplicates/repetition removed (see status.md update log).
- [x] Follow-up 2026-10-25: full-width category tabs above both columns; thumbnails replaced
  with people-free object/environment photos (attribution updated).
- [x] Follow-up 2026-10-25: "Resources" title in the workspace header on /student/resources (no
  duplicate header search there); in-page search above the tabs; sidebar aligned with the cards;
  Tejas photo (pilots visible) replaced with binoculars.
- [ ] Browser check of the 2026-10-25 header/search change against a local stack (not run: only
  the hosted-DB dev server was available).

# Phase 10 — PRD Phase 2 (P1), after the pilot

## T117 — EliteCadet original SSB content (owner request 2026-12-10) — P1 — `[-]`
Owner: "create all real modules for SSB … mark the label as Elite Cadet … add them in the proper
database". Content is original, written for EliteCadet (no other platform's or publisher's questions).
**Acceptance:** items live in `practice_banks` / `practice_items` (not in code); each item carries
`source = 'EliteCadet'`; a timed test keeps its real size; the migration is idempotent and every OIR
answer is correct.
**Status:**
- `[x]` `0045_elitecadet_content.sql`: `practice_items.source`; +30 interview, +6 conference, +12 GD,
  +2 Group Planning scenarios, +16 lecturette topics (keys keep the `lec-e/m/h` difficulty prefix);
  +19 verbal and +14 non-verbal OIR items in each of the practice and test banks (answers computed and
  re-checked in code); new sets `wat-set-2` (60), `srt-set-2` (60), `tat-set-2` (12), `ppdt-set-2..6`
  (1 picture each) — 269 items, 8 new banks
- `[x]` Verified on a scratch PostgreSQL with the real 0014 tables and check trigger: runs twice with
  no change, positions continue after existing items, a malformed MCQ is rejected
- `[ ]` Applied to the hosted database (with the Mumbai migration)
- `[ ]` Review by a mentor (Lt Col Ganesh Babu offered): accuracy and tone of interview/GD/GPE items
**Why new sets, not bigger banks:** a timed test uses every active item in a bank, so adding words to
`wat` would break the standard 60-word test.
**Not yet:** a student cannot pick a set (T118); OIR non-verbal items are described in words, not drawn.

## T118 — Choose a practice set (follow-up to T117) — P1 — `[ ]`
Let a student pick Set 1 or Set 2 for WAT, SRT, TAT and PPDT, so the sets added by T117 are used.
**Acceptance:** each test runs one set at its real size; the finished attempt records which set; the
journey and progress counts treat a set like its original bank; tests cover the picker.

## T119 — Problem set: competitive OIR practice (owner request 2026-12-23) — P1 — `[-]`
**Spec:** `specs.md` §8a.4i. LeetCode-style problem list inside Practice, original OIR questions,
opt-in platform leaderboard.
**Acceptance:** as in §8a.4i, plus: database checks for answer hiding, idempotent submit, rate limit,
reveal, opt-in and the consent gate; unit tests for filters, daily pick and stats; lint, typecheck and
build pass.
**Status:**
- `[x]` `0046_problem_set.sql`: difficulty/tags columns, `problem_set` bank flag, submissions,
  reveals, leaderboard opt-in, functions; 40 database checks pass (Postgres 17)
- `[x]` Original OIR problem bank: 117 problems (45 easy, 52 medium, 20 hard, 12 topics), answers
  checked by `scripts/content/generate_oir_problems.py`
- `[x]` Pages: list, problem, leaderboard; link from Practice; 15 unit tests; checked in the browser
  with sample data (desktop + mobile)
- `[ ]` Clicked through as a real student against Supabase (needs 0046 applied)
- `[ ]` Applied to the hosted database
- `[ ]` Review of the questions by a mentor
**Not yet (follow-ups):** editing difficulty and tags in the Super Admin bank editor (the solution
text is already editable as guidance); WAT/SRT/TAT problems once AI feedback runs; mentor view of a
mentee's problem stats; weekly contests.

## T126 — Merge gaurav-vv/main (to 15 Nov) into the redesign branch (owner request 2026-12-25) — P1 — `[x]`
**Spec:** `docs/MIGRATION_CHECKLIST.md`; the live project is run from Gaurav's repository, so the redesign has to land there.
**Acceptance:** every upstream change is kept or deliberately replaced; typecheck, lint, unit tests, build and the database workflow check pass; the migration numbers do not clash.
**Status:**
- `[x]` 33 upstream commits merged; 27 conflicts resolved. Gaurav's logic kept in the redesigned screens: reset-password (confirm field, inline checks, double-submit guard, invited people signed straight in), forgot-password, login toast, mentor profile saved in the database, independent-mentor student assignment and "complete your profile" prompt, meeting rules (camera/mic for everyone, device-error handling), Academies nav + About page, hover-only prefetch on the top tabs, bottom bar and Home screens
- `[x]` Migrations: his five (0034–0038) renumbered 0052–0056 (names and SQL kept); catch-up file regenerated to 0056
- `[x]` Security fix found by the database check: 0052 redefines `is_my_mentee` after 0038 and would have undone 0038's same-academy and active-account rules; 0052 now keeps them, and his assignment helper also requires an active account
- `[x]` Checks: typecheck, lint, 1,245 unit tests, production build; database workflow check 569 passes on PostgreSQL 17 (556 before the merge; 13 new checks for independent-mentor assignments, `workflow-check.sql` §34)
- `[-]` NOT verified: signed-in screens in a browser (no database), Playwright e2e suite (needs the local Supabase stack), the live Vercel preview
- Open owner decisions: spelling ("practise" vs "practice": 32 of this side's files use British "practise", Gaurav's side switched to "practice"); restyle the new mentor-students panel (`components/admin/users/mentor-students-panel.tsx`) in the Field Manual look; whether Gaurav's database already ran his migrations under the old numbers (checklist, last section)

## T125 — Housekeeping fixes from the platform audit (owner request 2026-12-25) — P2 — `[x]`
**Spec:** `docs/PLATFORM_GUIDE.md` §9 (gaps and risks), `AGENTS.md` §16 (audit logging) and §5 (fetch lives in `lib/api`).
**Acceptance:** visible branding says EliteCadet; practice-bank edits are audit-logged; a public health check exists; unused starter files are removed; lint, typecheck, unit tests and build pass.
**Status:**
- `[x]` Page titles say EliteCadet, not SSB Academy (`app/layout.tsx`). The `package.json` and worker package names are unchanged (renaming touches lockfiles and deploy settings; not needed for users)
- `[x]` Practice-bank edits (add, edit, hide/show, reorder, timer change and reset) write `audit_log` entries naming the bank and question key, never the question text. A failed log write is reported on the server and never blocks the edit. No migration needed (super admins may insert their own audit rows, 0005)
- `[x]` `GET /api/health` (public, no data): app up, and whether the Supabase auth service answers (503 if it does not); check lives in `lib/api/health.ts`
- `[x]` Removed the five unused Next.js starter images from `public/`
- `[x]` Unit tests added (audit entries; health check)
- Not done (needs an owner decision or a new dependency): error tracking (e.g. Sentry; new dependency and account), sign-up policy, renaming package names

## T123 — Redesign every student and public page in direction A (owner request 2026-12-24) — P1 — `[-]`
**Spec:** `AGENTS.md` §7.0 (Field Manual refinement). Owner chose direction A from three on the
"EliteCadet redesign directions" design canvas.
**Acceptance:** (1) clickable desktop and phone designs, with sample data, for every student page
and the public site, landing, sign-up, login and onboarding, approved by the owner; (2) only then the
real pages rebuilt to match, with no made-up numbers in production code, §7.0 rules kept, and
typecheck, lint, unit tests and build passing.
**Status:**
- `[x]` Three directions designed (Home, Practice centre, timed OIR test, weekly contest); A chosen
- `[x]` All student and public pages designed in A (143 screens on the canvas)
- `[-]` Page by page (owner, 2026-12-24): a bulk build of 62 pages (bc28eb2..24226f1) was rolled back
  at the owner's request. For each page in turn: a fresh, improved design shown as images (desktop
  and phone) → owner approves or comments → only then that page is built. Order: student Home,
  then Practice, Learn, Sessions, Me, then the public site
- `[x]` Student Home: design approved (owner, 2026-12-24, version 2)
- `[x]` Student Home: built (2026-12-24): countdown, "do this first" step with progress, five-day journey, where you stand, side cards. Field Manual tokens are scoped to pages that opt in (`.field-manual`), so unapproved pages are unchanged. tsc, lint, 1208 tests and build pass. Signed-in data views checked only with sample data because the hosted database is paused
- `[x]` Student Practice: design approved (owner, 2026-12-24, v1)
- `[x]` Student Practice: built (2026-12-24): one "do this first" card (a live contest takes it), five-day list, timed practice, problem set, mentor assessments and diagnostic. Resume says "question N" (the bank's first unanswered), not a test-specific word. tsc, lint, 1215 tests, build pass; seen with sample data only
- `[x]` Home + Practice charts redesign (owner, 2026-12-24: "pages are text only"): readiness radar, progress rings, SSB weeks bar, seven-day streak row, calendar leaf, solved-by-level donut, 5-week activity grid. Drawn from existing numbers only; built in `components/charts/`. tsc, lint, 1219 tests, build pass; sample data only
- `[x]` Student Learn built in the approved chart design (owner, 2026-12-24): overall lessons ring, next lesson to read (from the course for the weakest area), lessons done per area beside readiness state, course cards with rings and minutes left. Course summary gains `next` and `minutesLeft`. tsc, lint, 1116 unit tests, build pass; sample data only
- `[x]` Student Sessions built in the approved design (owner, 2026-12-24): attendance ring, next session card with calendar leaf and countdown, seven-day strip, dated session cards with status in words, Upcoming/Past/Cancelled tabs; no-academy message kept. tsc, lint, 1124 unit tests, build pass; sample data only
- `[x]` Student Me built in the approved chart design (owner, 2026-12-24): identity and SSB countdown, tiles for plan (daily-time bar), readiness (radar), assessments (due leaf), starting-point check (re-check timeline), notifications (feed) and profile chips, plus Sign out. tsc, lint, 1130 unit tests, build pass; sample data only
- `[x]` Public landing page built in the approved design (owner, 2026-12-24, v11): hero with a photo and an example of the Home screen, feature strip, five-day rings, three example screens, role cards, three steps, closing call to action. Every visual is labelled as an example; no statistics. The header, footer, sign-up, login and request-demo pages are unchanged (the footer gained the AI note). tsc, lint, 1133 unit tests and build pass; e2e landing spec updated, not run (needs a browser run)
- `[x]` Sign-up page built in the approved design (owner, 2026-12-24, v1): "what happens next" column with a photo, large student/academy cards (border, tint and check, not colour alone), the same fields and rules, confirm-your-email screen. Form logic, validation and messages unchanged. tsc, lint, 1134 unit tests and build pass
- `[x]` Log-in page built in the approved design (owner, 2026-12-24, v1): "pick up where you left off" column with an example next-step card (labelled example), form card with notices and errors shown with an icon and text, same fields and rules. Form logic, redirects and messages unchanged. tsc, lint, 1136 unit tests and build pass
- `[x]` Request-demo page built in the approved design (owner, 2026-12-24, v1): "what a demo covers" and "what happens next" column, interest options as cards (real radio inputs), field errors with icon and text, restyled sent state. Form logic, validation and the server action unchanged. tsc, lint, 1137 unit tests and build pass
- `[x]` Forgot-password page built in the approved design (owner, 2026-12-24, v1): three-step "how it works" column, restyled form card, notices and sent state. Form logic and the neutral "if an account exists" wording unchanged. tsc, lint, 1139 unit tests and build pass
- `[x]` Reset-password page built in the approved design (owner, 2026-12-24, v1): "where you are" column, restyled form with a show/hide password button and an 8-character hint, restyled expired-link state. Reset logic unchanged. tsc, lint, 1141 unit tests and build pass
- `[x]` Accept-invite page built in the approved design (owner, 2026-12-24, v1): "what happens next" column and a restyled card for the valid and incomplete-link states. Token check, plain-link button and redirect unchanged. tsc, lint, 1141 unit tests and build pass
- `[x]` Guardian consent (the 18+ step) removed on the owner's instruction, 2026-12-24: onboarding no longer asks for a date of birth or waits for consent; migration 0051 makes the DB gate inert (data kept); consent pages, panels, actions, service, types and tests deleted; privacy and terms copy updated. tsc, lint, 1129 unit tests and build pass
- `[x]` T124 `supabase/tests/workflow-check.sql` rewritten for 0051 (sections 20, 30, 31, the problem, contest and retry assertions): students are never paused, no consent notifications. Ran against all 51 migrations on a throwaway local Postgres 17: ALL CHECKS PASSED (557)
- `[ ]` Owner to confirm the privacy notice and terms (DPDP s.9, under-18s) with whoever advises on compliance before launch
- `[x]` Onboarding built in the approved design (owner, 2026-12-24, v2, no consent screens): two-step progress bar, one card with the set-up form, error banner and icons on field errors, full-width selects, paper ground for flow pages. Save logic unchanged. tsc, lint, 1129 unit tests and build pass
- `[x]` Privacy and terms built in the approved design (owner, 2026-12-24, v1): shared `LegalPage` with a sticky "On this page" box (anchor links) beside six numbered sections, box under the title on phones. Wording unchanged except "including your date of birth" removed from the terms. Placeholders and legal review still open. tsc, lint, 1129 unit tests, build pass

## T122 — Audit fixes: P0 and P1 (owner approval 2026-12-24) — P0 — `[-]`
**Spec:** `docs/audits/2026-12-24-student-ux-audit.md` (items 1–26; item 2 was fixed earlier in
2d772b2). Owner decisions: an under-18 with no academy stays in the product and a Super Admin records
the guardian's consent ("it is for all"); a timed test resumes after a reload with the time still
running; AI feedback retries are capped at 3 per attempt; students with no academy keep the Sessions
tab with an honest empty state; contest names keep reusing the problem-set leaderboard opt-in, with
clearer wording.
**Acceptance:** each approved item's fix as written in the audit; §7.0 look; no made-up numbers or
contacts; AI never a selection verdict; student input survives failures; DB workflow check, unit
tests, typecheck, lint and production build pass; renderable pages checked at desktop and 375px.
**Status:**
- `[x]` Group A — database, consent and safety (items 1, 12, 23, 24, 26): migrations 0048, 0049;
  0047 seed now 240 questions (12 weeks); Super Admin records consent on `/admin/users/[id]`;
  `getMyStreak` returns `null` on failure; plain error messages; consent gate on live meetings,
  chat, GD and interview turns; "Contest questions left" on `/admin/practice`
- `[x]` Group B — Home, Practice centre, weekly contest (items 6, 7, 8, 9, 11, 13, 14, 15, 18, 19,
  25): primary button size; Home step order; honest stats; live contest card; contest answer saving,
  finish confirm, focus and announcements; start progress; stacked ranking on phones; opt-in wording
- `[x]` Group C — practice tasks and test runners (items 3, 4, 5, 17, 21, 22): right/wrong answers;
  drafts on the device with Resume (time keeps running) and a leave-page guard; per-question bank
  saves; bank heading, resume point and end card; time announcer; SDT/SRT label
- `[x]` Group D — Sessions, Assessments, Progress for students with no academy (item 16)
- `[x]` Group F — AI feedback retry (item 10): migration 0050, Try again (3 per attempt), failure
  notification, "Still preparing" with Check again
- `[x]` Group G — selected chip shown by border, tint, weight and a check icon (item 20)
- `[x]` DB workflow check 604 passed; app 1,195 passed; typecheck, lint, production build clean
- `[ ]` Checked as a real signed-in student, mentor and Super Admin against Supabase (hosted project
  paused; 0045–0050 not applied)
- `[ ]` Applied to the hosted database (`supabase/catchup/production_catchup_0005_0050.sql`)
**Not yet (follow-ups):**
- `components/consent/dob-form.tsx` still says "your academy can correct it"; should say "your
  academy or the EliteCadet team". `app/(public)/privacy/page.tsx` should say the EliteCadet team
  records consent for students with no academy (it also still has the grievance-officer
  placeholders). `components/consent/consent-panel.tsx` copy says "Academy Admin".
- Lecturette, GPE, diagnostic and mock interview/conference drafts use `sessionStorage` (survive a
  reload, not a closed tab): pass the user id from those pages so they can use `localStorage`.
- `hooks/use-countdown.ts` counts with `setTimeout`, so a background tab can run slow until a reload
  corrects the clock from `startedAt`. The leave guard uses `window.confirm()`, not an in-app dialog.
- Interview, diagnostic and GD feedback reads select only `status`, so they show no Try again yet;
  widen those selects and the 0050 failure trigger. A dedicated `ai_feedback_failed` notification
  kind; `types/ai.ts` `retry` field on the `unavailable` state.
- Progress stat cards still show to students with no academy (`components/progress/progress-views.tsx`).
- `components/auth/signup-form.tsx` wraps the chips in `role="radiogroup"` while the chips are
  toggle buttons; inline chips elsewhere still use `rounded-pill` and `sm:min-h-0`.
- Contest ranking wording says "score and rank"; it also shows time taken.

## T121 — Weekly contest (owner request 2026-12-23) — P1 — `[-]`
**Spec:** `specs.md` §8a.4j. A timed, ranked weekly OIR contest on top of the problem set.
**Acceptance:** as in §8a.4j, plus: database checks for answer hiding, one attempt, the deadline,
automatic weekly creation, ranking and the consent gate; unit tests for the timer and parsing;
lint, typecheck and build pass.
**Status:**
- `[x]` `0047_weekly_contest.sql` and 60 original contest questions (3 weeks)
- `[x]` Contest page, attempt page with timer, review after close; link from Practice
- `[ ]` Checked as a real student against Supabase (hosted project paused; 0045–0047 not applied)
**Not yet (follow-ups):** Super Admin scheduling (custom times, picking questions); badges.

## T120 — Practice centre page (owner request 2026-12-23) — P1 — `[-]`
Redesign `/student/practice` as one practice centre that answers "what do I practise now?" first.
**Acceptance:** "Up next" step (the first unfinished self-paced bank) highlighted, the only filled
button; journey %, practice streak and problems solved from real data; the five SSB days with a
state (Done / Up next / In progress / Not started / Guides and tasks) and per-day progress; timed
tests; today's problem, next problems to try and solved-by-level; each block fails on its own with a
plain message; no horizontal overflow at 375px; §7.0 look (PageSection, white/grey, warm = "do this
first" only); lint, typecheck, build and unit tests pass.
**Status:**
- `[x]` `components/practice/practice-centre.tsx` (data-free view), `lib/practice/centre.ts`
  (helpers, 4 unit tests), page loads journey, streak, problem list and stats in parallel
- `[x]` Checked in the browser with sample data: desktop 1440px, mobile 375px (no overflow), new
  student, problem-set load failure
- `[ ]` Checked as a real signed-in student against Supabase (the problem blocks need 0046 applied;
  until then they show "We couldn't load the problem set" and the rest of the page works)

## T114 — GTO Group Discussion with simulated participants — P1 — `[-]`
PRD §11.3, §18.7; FR-GTO-03 (AI-simulated participants for solo GD practice, clearly labelled as
simulated) and FR-GTO-02 (say what needs real practice).
**Status:** built and tested offline:
- `0033_group_discussion.sql`: a `gd` bank of 8 topics (editable in Practice Banks); discussions
  of moderator, student and three simulated participants; the student makes 5 points; after each
  one a `gd_turn` worker job writes one or two replies; if it gives up (or the student chooses
  "Move on") the moderator moves the discussion on; the 5th point ends it and queues `gto-gd`
  feedback on the student's points only, each with what was said just before; 6 discussions a day;
  notification link; also fixes the mentor-review notification link for Lecturette and planning
  feedback (`ai_feedback_link()`)
- worker: `engine/discussion.ts` (fixed personas, JSON output, rejects coaching/assessing the
  student, long replies, repeated speakers, banned claims); `gto-gd` rubric (relevance, substance,
  building on others, moving the discussion forward, clarity)
- app: `/student/practice/gto/gd` (topics, honest note on simulated participants and what needs a
  real group, past discussions) and `/student/practice/gto/gd/[id]` ("Your point N of 5", the
  others replying, Move on, feedback); mentors see a mentee's discussions and can review the
  feedback; readiness maps `gto-gd` to GTO
**Not yet:** voice; real multi-student discussions (P2, PRD §11.3).
**Tests:** 387 database checks (26 new); 74 worker tests (12 new); 661 app tests (13 new).

## T113 — Simple step-by-step interface — P0 — `[x]`
Owner request (2026-10-20): "keep it step by step … understandable and simple", using
trinetra.jambagrad.com as the reference for structure and look. AGENTS.md §7.0.
**Acceptance:** each role has at most 5 top tabs (bottom bar on mobile); each role's Home is a short
numbered list of what to do next; pages use the label → heading → sentence sections; multi-part
tasks show "Step N of M"; no horizontal overflow at 375px; no feature lost in the merge.
**Status:**
- `[x]` shell: top tabs, "More" menu, mobile bottom bar, light header and wordmark; sidebar removed
- `[x]` tokens and fonts in `.workspace-app`; `PageSection` / `BigStat`
- `[x]` Student: Home (today's steps, `lib/student/today.ts`), Learn, Practice, Sessions, Me,
  Resources (defence news moved here from the old dashboard)
- `[x]` Student: every page has a label saying where it sits ("Me · Your plan", "Practice · Day 3");
  `PageHeader` takes an `eyebrow`; `StepIndicator` ("Step N of M") in Lecturette and the GPE;
  onboarding/diagnostic already "Step 1/2 of 2"; question tests already "Item N of M"
- `[x]` Mentor: 5 tabs (Home, Mentees + Questions, Assessments + Review submissions, Sessions,
  Content + Library); Home "Needs you today" (`lib/mentor/today.ts`: today's session, reviews,
  students' questions, flagged students); `SectionLinks` row for the pages inside a tab; profile and
  notifications in the header
- `[x]` Academy Admin: 13 → 5 tabs (Home, People = Students/Batches/Mentors, Progress =
  Performance/Assessments/Reports, Sessions, Content = Library/Documents); Home lists what needs
  attention (existing `buildTasks`), five numbers, this week, trend; settings in the account menu;
  the never-built "Activities" item dropped
- `[x]` Super Admin: 8 → 4 tabs (Home, People = Users/Academies, Content = Library/Courses/Practice
  banks/Requests, Analytics); Home lists requests to quote or start and lessons in review
  (`lib/admin/today.ts`), platform numbers, newest accounts
- `[x]` Public site and auth pages: `.site-public` re-pointed to the same tokens (green actions,
  serif headings, mono labels, one accent); sign-in forms labelled; onboarding, forbidden and not
  found wrapped in `.flow-page`; base radius 6px so buttons and inputs match
**Tests:** `student-today.test.ts`, `mentor-today.test.ts`, `admin-today.test.ts`, `workspace-nav.test.ts`; runner tests assert the step labels.

## T112 — GTO digital practice: Group Planning Exercise — P1 — `[-]`
PRD §11.3, §18.7; FR-GTO-01 (digital planning exercises with structured feedback) and FR-GTO-02
(hard rule: label what needs physical practice).
**Status:** built and tested offline:
- `0032_gto_planning.sql`: six original GPE scenarios (`gpe` bank, editable in Practice Banks); a
  submitted plan is queued for AI feedback with the `gto-gpe` v1 rubric; notifications and the daily
  cap extended from 0031's versions (database checks guard every notification kind and the cap)
- worker rubric `gto-gpe`: problems spotted, priorities, people and resources, times and distances,
  clarity; judged only against the scenario; never about personality; always points to practising
  the group discussion and outdoor tasks with real people
- `/student/practice/gto`: every GTO task labelled "Practise here", "Read and prepare" or "Physical
  task", with what can be prepared here and what needs real practice; `/student/practice/gto/gpe`:
  5 minutes reading, 10 minutes writing with the situation visible, then feedback; Day 3's Group
  Planning module opens it; a "Timed practice with feedback" list on the Practice page
- GPE feedback counts toward the GTO readiness dimension
- the Lecturette runner now uses the existing `useCountdown` hook (one timer abstraction)
**Next (FR-GTO-03):** Group Discussion / GPE discussion with AI-simulated participants, clearly
labelled as simulated — a multi-turn worker job like the AI interview.
**Tests:** 361 database checks; 62 worker tests; 635 app tests.

## T111 — Lecturette practice — P1 — `[-]`
PRD §0.3 (Phase 2: "Lecturette practice (preparation + speaking timers, topic bank)").
**Status:** built and tested offline:
- `0031_lecturette.sql`: 24 topics in three levels (editable in Practice Banks); a submitted
  Lecturette is queued for AI feedback (rubric `lecturette` v1), shares the daily practice-feedback
  cap and notifies the student
- fixed while testing: 0031 had rebuilt the feedback-notification function from an older version and
  dropped the interview and diagnostic notifications; restored, and a database check now guards all
  four kinds
- worker rubric: structure, substance, balance, clarity of the plan, use of the three minutes;
  never comments on voice or accent; always recommends rehearsing aloud in front of people
- `/student/practice/lecturette`: four chits (one easier, two medium, one harder) → 3-minute
  preparation with notes → timed talk aloud (not recorded; warning at 30 s left; stops at 3:30) →
  short recap → AI feedback at `/student/practice/lecturette/results/[id]` (mentors see and can
  review it on the mentee page); Day 3's Lecturette module now opens it; counts toward
  Communication in readiness
**Tests:** 356 database checks; 61 worker tests; 630 app tests.

## T110 — Mentor review of AI evaluations — P1 — `[-]`
PRD §10.6, §12.12; specs.md §0.1 ("AI and mentor evaluations are both kept … the mentor's is marked
final; the AI's is never silently overwritten").
**Status:** built and tested offline:
- `0030_ai_evaluation_reviews.sql`: one review per AI evaluation (agree / partly / disagree, a note,
  per-dimension corrections with reasons), written only by the student's mentors through
  `review_ai_evaluation`; the AI row is never changed; changes audited with the previous review;
  the student is notified; readiness uses corrected ratings (as high confidence)
- every AI evaluation read now includes its review (`EVAL_COLUMNS`); students see "Your mentor's
  view" first and corrected ratings as "Mentor: X" beside the AI's; the review form on the mentor's
  practice and interview pages
**Tests:** 350 database checks; 624 app tests.

T093 file materials · T094 video rooms · mentor override of AI evaluations · messaging and
announcements · GTO digital practice · Lecturette · Mock SSB · voice capture · spaced repetition ·
community with validation pipeline. Each gets a full task when it starts.

---

# Post-MVP Backlog

## P1
5-Day SSB Mission programme · Mentorship booking · Live classes · Knowledge Base expansion ·
Assessments expansion · Announcements · Messages · Batch analytics · AI Mentor · Mentor AI Assistant ·
Advanced recommendations · Events · Attendance · Voice/video practice workflows.

## P2
Groups · Leaderboard · Achievements · Career Guide · Earnings · Advanced insights · Advanced reports ·
Advanced scheduling · Advanced communication · Automated billing.

---

# Task Execution Procedure

1. Read the task and its acceptance criteria.
2. Read the relevant `specs.md` section.
3. Inspect existing code and identify consumers (`AGENTS.md` §4).
4. Implement the smallest correct version.
5. Implement loading, empty, error and success states.
6. Verify authorization server-side.
7. Verify behaviour against the acceptance criteria — actually exercise it.
8. Run lint, type-check, tests and build.
9. Update `task.md` status and `status.md`.
10. Commit with a meaningful message.

## Definition of task completion

Implementation works · expected behaviour verified · relevant errors handled · authorization correct ·
responsive behaviour acceptable · relevant tests exist or their absence is justified · lint and build
pass · no unrelated changes · documentation updated.

## Final priority

If building more features conflicts with making the core workflow reliable:

> **Choose reliability of the core workflow.**

**Student Practice → AI Feedback → Improvement**, supported by
**Mentor Guidance + Academy Visibility**.
- `[x]` Mentor Home built in the approved design (owner, 2026-12-24, v1): numbered today steps (first one warm, one filled button), batches panel with three numbers and flagged list, "not on a batch yet" state. Step order and data unchanged. Other mentor pages (Mentees, Assessments, Sessions, Content) still to design and approve one at a time
- `[x]` Mentees built in the approved design (owner, 2026-12-24, v1): ruled table on desktop, one card per mentee on a phone, same filters and data, open-question count on the Questions tab (new, from `listEscalations`). Remaining mentor pages: Assessments, Sessions, Content and the mentee, question and evaluation detail pages
- `[x]` Assessments tab built in the approved design (owner, 2026-12-24, v1): Set assessments (ruled table, cards on a phone, one filled New assessment button) and Review submissions (status pills, ruled list, one filled Review button). Same data and filters. Remaining mentor pages: Sessions, Content, and the detail and form pages (mentee, question, evaluation, assessment new/detail)
- `[x]` Mentor Sessions built in the approved design (owner, 2026-12-24, v1): day-grouped cards with date tile, rounded filter pills, Schedule session as the one filled button, My availability outlined. Remaining mentor pages: Content, and the detail and form pages (mentee, question, evaluation, assessment, session, live room, briefing, availability)
- `[x]` Mentor Content tab built in the approved design (owner, 2026-12-24, v1): My content (ruled table, cards on a phone, one filled New content button) and Library (ruled rows), rounded category pills. Counts show as "(6)" as before. Remaining mentor pages are the detail and form pages: mentee, question, evaluation, assessment (new/detail), session (detail, room, briefing, new, availability), content (new, detail, templates, requests), profile, notifications
- `[x]` Mentor mentee detail page built in the approved design (owner, 2026-12-24, v1): identity card, section links, Progress, Readiness, Practice, AI sessions and Assessments as white panels. Remaining mentor pages: question, evaluation, assessment (new/detail), session (detail, room, briefing, new, availability), content (new, detail, templates, requests), profile, notifications
- `[x]` Mentor assessment pages built in the approved design (owner, 2026-12-24, v1): New assessment, Assessment detail (questions and submissions), Review a submission (answers, evaluation form, locked reviewed view). Remaining mentor pages: question, session (detail, room, briefing, new, availability), content (new, detail, templates, requests), library item, profile, notifications
- `[x]` Mentor session pages built in the approved design (owner, 2026-12-25, v1): Schedule a session, Session detail (live-room panel, briefings, attendance, edit), My availability, Briefing. The live video room itself is not redesigned. Remaining mentor pages: question, content (new, detail, templates, requests), library item, profile, notifications, the live room
- `[x]` Mentor content form pages built in the approved design (owner, 2026-12-25, v1): New content, Edit content (publish/archive, file, shared with), Starter templates, Content requests. Remaining mentor pages: question, library item, profile, notifications, the live room
- `[x]` Mentor profile built in the approved design (owner, 2026-12-25, v1): name saves to the account; specialization and bio are labelled "saved on this device only" and start empty (the made-up default text is gone). Remaining mentor pages: question, library item, notifications, the live room
- `[x]` Mentor notifications built in the approved design (owner, 2026-12-25, v1): opt-in `fieldManual` prop on the shared `NotificationsPage`; Student, Academy and Super Admin keep the old look until designed. Remaining mentor pages: question, library item, the live room
- `[x]` Mentor questions page built in the approved design (owner, 2026-12-25, v1): tabs with waiting count, white question cards, restyled answer form. Remaining mentor pages: library item, the live room
- `[x]` Mentor library item built in the approved design (owner, 2026-12-25, v1): opt-in `fieldManual` prop on the shared `LibraryItem`; Student and Academy unchanged. Remaining mentor page: the live room
- `[x]` Academy Home built in the approved design (owner, 2026-12-25, v1): steps, six numbers, flagged list. Sessions/activity lists and score charts removed from Home (their own pages remain). Remaining: all other Academy pages and Super Admin
- `[x]` Academy Students list built in the approved design (owner, 2026-12-25, v1). Remaining Academy: batches, batch detail, mentors, student detail, Progress/Sessions/Content pages, settings, notifications; then Super Admin
- `[x]` Academy Batches list built in the approved design (owner, 2026-12-25, v1). Remaining Academy: batch detail, mentors, student detail, Progress/Sessions/Content pages, settings, notifications; then Super Admin
- `[x]` Academy Mentors page built in the approved design (owner, 2026-12-25, v1). Remaining Academy: batch detail, student detail, Progress/Sessions/Content pages, settings, notifications; then Super Admin
- `[x]` Academy batch detail built in the approved design (owner, 2026-12-25, v1). Remaining Academy: student detail, Progress/Sessions/Content pages, settings, notifications; then Super Admin
- `[x]` Academy student detail built in the approved design (owner, 2026-12-25, v1). Remaining Academy: Progress/Sessions/Content pages, settings, notifications; then Super Admin
- `[x]` Academy Progress tab built in the approved design (owner, 2026-12-25, v1): Performance, Assessments, Reports. Remaining Academy: Sessions pages, Content pages, settings, notifications; then Super Admin
- `[x]` Academy Sessions pages built in the approved design (owner, 2026-12-25, v1): list, schedule a meeting, session detail. Live room unchanged. Remaining Academy: Content pages, settings, notifications; then Super Admin
- `[x]` Academy Content tab built in the approved design (owner, 2026-12-25, v1): Library, library item, Documents, document detail (Resources already redone). Remaining Academy: settings, notifications; then Super Admin
- `[x]` Academy settings and notifications built in the approved design (owner, 2026-12-25, v1). The Academy workspace is now fully redone except the live video room; remaining: Super Admin, student notifications switch
- `[x]` Super Admin Home built in the approved design (owner, 2026-12-25, v1). Remaining Super Admin: People (users, academies and details), Content (library, courses, practice banks, requests), Analytics, notifications
- `[x]` Super Admin People tab built in the approved design (owner, 2026-12-25, v1): users, academies, user detail, academy detail. Remaining Super Admin: Content (library, courses, practice banks, requests), Analytics, notifications
- `[x]` Super Admin Content tab built in the approved design (owner, 2026-12-25, v1): library, add/edit content, courses, course, lesson, practice banks, bank, requests. Remaining Super Admin: Analytics, notifications
- `[x]` Super Admin Analytics and notifications built in the approved design (owner, 2026-12-25, v1). Every Super Admin page is now redone. Remaining: mentor live video room, student notifications switch
- `[x]` Student notifications switched to the approved Field Manual look (one-line `fieldManual`). Remaining: mentor live video room
- `[x]` Live video room (shared by mentor, academy, student) restyled in the approved look: page, session card, join/waiting/ended panels, chat/people panel. Stage, controls bar and LiveKit logic unchanged. Every page in the T123 redesign is now done
- `[-]` Verified 2026-12-25: typecheck, lint, 1,129 unit tests and the production build pass; public pages checked in the browser (desktop and phone, no console errors). **Signed-in pages NOT verified against a real database** (hosted project paused); T123 stays open until someone clicks through each role on a live or local database
