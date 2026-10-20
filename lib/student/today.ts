// The student's "Today" steps (pure; tests/unit/lib/student-today.test.ts).
// At most three, in a fixed, explainable order: what your mentor set, a
// session happening today, then your roadmap's suggestions (FR-DASH-01).

import type { StudentDashboard } from "@/types/dashboards";

export type StepKind = "submit" | "join" | "read" | "practise" | "do";

export interface TodayStep {
  kind: StepKind;
  title: string;
  why: string;
  href: string;
}

export const STEP_VERB: Record<StepKind, string> = { submit: "Submit", join: "Join", read: "Read", practise: "Practise", do: "Do" };

const IST_OFFSET_MS = 5.5 * 3_600_000;
const istDay = (iso: string) => new Date(Date.parse(iso) + IST_OFFSET_MS).toISOString().slice(0, 10);

function kindOf(href: string): StepKind {
  if (href.includes("/assessments")) return "submit";
  if (href.includes("/learn") || href.includes("/library") || href.includes("/resources")) return "read";
  if (href.includes("/practice") || href.includes("/diagnostic")) return "practise";
  return "do";
}

export function todaySteps(d: Pick<StudentDashboard, "recommendations" | "nextSession" | "today">, nowIso: string): TodayStep[] {
  const steps: TodayStep[] = [];
  const seen = new Set<string>();
  const add = (s: TodayStep) => {
    if (steps.length >= 3 || seen.has(s.href)) return;
    seen.add(s.href);
    steps.push(s);
  };
  for (const r of d.recommendations) add({ kind: kindOf(r.href), title: r.title, why: r.reason, href: r.href });
  const s = d.nextSession;
  if (s && s.status === "scheduled" && istDay(s.startsAt) === istDay(nowIso)) {
    add({ kind: "join", title: s.title, why: "Your session is today.", href: s.mode === "online" && s.useRoom ? `/student/sessions/${s.id}/room` : "/student/sessions" });
  }
  for (const a of d.today) add({ kind: kindOf(a.href), title: a.title, why: a.reason, href: a.href });
  return steps;
}
