// The student's "Today" steps (pure; tests/unit/lib/student-today.test.ts).
// At most three, in a fixed, explainable order (FR-DASH-01, audit items 13 and 14):
//   1. a weekly contest already in progress (its clock is running),
//   2. set-up and the starting-point check, when missing (the plan depends on them),
//   3. a session happening today,
//   4. this week's contest, while it is open,
//   5. assessments your mentor set,
//   6. the rest of your plan, then any other suggestion.
// The undated "Attend your next session" suggestion is left out: the dated
// "join today" step covers a session on the day it happens.

import { contestStep, secondsLeft, until } from "@/lib/contests/format";
import type { StudentDashboard } from "@/types/dashboards";

export type StepKind = "submit" | "join" | "read" | "practise" | "do";

export interface TodayStep {
  kind: StepKind;
  title: string;
  why: string;
  href: string;
  /** How far through a self-paced practice set; only on the step that continues one. */
  progress?: { done: number; total: number };
  /** The SSB day the step belongs to ("Day 2 · Psychology"), when it continues the journey. */
  where?: string;
}

export const STEP_VERB: Record<StepKind, string> = { submit: "Submit", join: "Join", read: "Read", practise: "Practise", do: "Do" };

const IST_OFFSET_MS = 5.5 * 3_600_000;
const istDay = (iso: string) => new Date(Date.parse(iso) + IST_OFFSET_MS).toISOString().slice(0, 10);

const SESSIONS_LIST = "/student/sessions";
const CONTESTS = "/student/practice/contests";
const isSetUp = (href: string) => href === "/onboarding" || href === "/student/diagnostic";
const isAssessment = (href: string) => href.includes("/assessments");

function kindOf(href: string): StepKind {
  if (isAssessment(href)) return "submit";
  if (href.includes("/learn") || href.includes("/library") || href.includes("/resources")) return "read";
  if (href.includes("/practice") || href.includes("/diagnostic")) return "practise";
  return "do";
}

type TodayInputs = Pick<StudentDashboard, "recommendations" | "nextSession" | "today"> & Partial<Pick<StudentDashboard, "contest" | "mission">>;

export function todaySteps(d: TodayInputs, nowIso: string): TodayStep[] {
  const steps: TodayStep[] = [];
  const seen = new Set<string>([SESSIONS_LIST]);
  const add = (s: TodayStep) => {
    if (steps.length >= 3 || seen.has(s.href)) return;
    seen.add(s.href);
    steps.push(s);
  };
  const nowMs = Date.parse(nowIso);
  const c = d.contest ?? null;
  const step = contestStep(c);

  if (c && step === "resume") {
    const min = Math.max(1, Math.ceil(secondsLeft(c.entry?.deadline ?? c.endsAt, nowMs) / 60));
    add({ kind: "do", title: `Finish weekly contest #${c.number}`, why: `Your timer is running: about ${min} ${min === 1 ? "minute" : "minutes"} left. Your answers so far are saved.`, href: `${CONTESTS}/${c.id}` });
  }

  // The plan's set-up steps come first in its list; take them before anything else.
  for (const a of d.today) {
    if (!isSetUp(a.href)) break;
    add({ kind: kindOf(a.href), title: a.title, why: a.reason, href: a.href });
  }

  const s = d.nextSession;
  if (s && s.status === "scheduled" && istDay(s.startsAt) === istDay(nowIso)) {
    add({ kind: "join", title: s.title, why: "Your session is today.", href: s.meetingKind ? `/student/sessions/${s.id}/room` : `/student/sessions/${s.id}` });
  }

  if (c && step === "start") {
    const min = Math.round(c.durationSeconds / 60);
    add({ kind: "practise", title: `Weekly contest #${c.number} is open`, why: `${c.questionCount} OIR questions in ${min} minutes, once a week. Closes ${until(c.endsAt, nowMs)}.`, href: CONTESTS });
  }

  for (const r of d.recommendations) if (isAssessment(r.href)) add({ kind: "submit", title: r.title, why: r.reason, href: r.href });
  for (const a of d.today) add({ kind: kindOf(a.href), title: a.title, why: a.reason, href: a.href });
  for (const r of d.recommendations) add({ kind: kindOf(r.href), title: r.title, why: r.reason, href: r.href });

  // The step that continues the self-paced journey says where it is and how far you are.
  const m = d.mission;
  if (m && m !== "all-done") {
    const hit = steps.find((x) => x.href === m.href);
    if (hit) {
      hit.progress = { done: m.done, total: m.total };
      hit.where = `Day ${m.dayNumber} · ${m.title}`;
    }
  }
  return steps;
}
