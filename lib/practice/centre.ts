// Practice centre (T120): small pure helpers behind /student/practice, kept out
// of the view so they can be unit-tested (tests/unit/lib/practice-centre.test.ts).
import type { JourneyDayProgress, JourneyMission } from "@/types/practice";
import type { ProblemStatus, ProblemSummary } from "@/types/problems";

export type DayState = "done" | "next" | "in-progress" | "not-started" | "guides";

/** Whole percentage, 0 when there is nothing to count. */
export function percent(done: number, total: number): number {
  return total > 0 ? Math.round((done / total) * 100) : 0;
}

/**
 * Where a student stands on one SSB day. "next" is the day holding the
 * "Up next" bank, so the student sees the same step in both places.
 * A day with no self-paced questions is "guides" (reading and timed tasks only).
 */
export function dayState(day: Pick<JourneyDayProgress, "dayNumber" | "done" | "total">, mission: JourneyMission): DayState {
  if (day.total === 0) return "guides";
  if (day.done >= day.total) return "done";
  if (mission && mission !== "all-done" && mission.dayNumber === day.dayNumber) return "next";
  return day.done > 0 ? "in-progress" : "not-started";
}

export const DAY_STATE_LABEL: Record<DayState, string> = {
  done: "Done",
  next: "Up next",
  "in-progress": "In progress",
  "not-started": "Not started",
  guides: "Guides and tasks",
};

/** "1 day" / "4 days". */
export function days(n: number): string {
  return n === 1 ? "1 day" : `${n} days`;
}

/** Solved, with or without opening the solution first. */
export function isSolved(status: ProblemStatus | undefined): boolean {
  return status === "solved" || status === "solved_after_solution";
}

/**
 * The next few problems to try: ones already tried but not solved first (finish
 * what you started), then untried ones in order. Skips today's problem.
 */
export function nextToTry(list: ProblemSummary[], skipKey?: string, limit = 3): ProblemSummary[] {
  const open = list.filter((p) => p.key !== skipKey && !isSolved(p.status)).sort((a, b) => a.number - b.number);
  return [...open.filter((p) => p.status === "tried"), ...open.filter((p) => p.status !== "tried")].slice(0, limit);
}

/** The mentor's assessments still waiting on the student: published and not yet submitted. */
export function openAssessments(list: { status: string; dueAt: string | null; attempt: { submittedAt: string | null } | null }[]): { count: number; nextDueAt: string | null } {
  const open = list.filter((a) => a.status === "published" && !a.attempt?.submittedAt);
  const due = open.map((a) => a.dueAt).filter((d): d is string => d !== null).sort();
  return { count: open.length, nextDueAt: due[0] ?? null };
}

const DAY_MS = 86_400_000;
const dayNum = (d: string) => Math.floor(Date.parse(`${d}T00:00:00Z`) / DAY_MS);
const dayStr = (n: number) => new Date(n * DAY_MS).toISOString().slice(0, 10);

/**
 * Calendar weeks (Monday first) ending with today's week, for the activity grid: `weeks` columns of
 * seven days. Days after today are marked `future` so the grid stays rectangular without inventing data.
 */
export function activityWeeks(days: { day: string; count: number }[], today: string, weeks = 5): { day: string; count: number; future: boolean }[][] {
  const counts = new Map(days.map((d) => [d.day, d.count]));
  const t = dayNum(today);
  const mondayOffset = (new Date(t * DAY_MS).getUTCDay() + 6) % 7; // Monday = 0
  const start = t - mondayOffset - (weeks - 1) * 7;
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const n = start + w * 7 + d;
      const day = dayStr(n);
      return { day, count: counts.get(day) ?? 0, future: n > t };
    }),
  );
}

/** The last seven IST days ending today, oldest first, each marked on or off by a streak of `streak` days. */
export function streakWeek(streak: number, today: string): { day: string; initial: string; on: boolean }[] {
  const t = dayNum(today);
  return Array.from({ length: 7 }, (_, i) => {
    const n = t - 6 + i;
    return { day: dayStr(n), initial: "SMTWTFS"[new Date(n * DAY_MS).getUTCDay()], on: t - n < streak };
  });
}
