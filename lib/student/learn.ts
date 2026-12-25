// Pure helpers behind the student's Learn tab (tests/unit/lib/student-learn.test.ts): totals, the
// next lesson to read, and lessons done per area next to how the student stands in it.

import { focusAreas } from "@/lib/server/roadmap/compute";
import type { LearnCourseSummary } from "@/types/courses";
import { COMPETENCIES, type Competency } from "@/types/courses";
import type { ReadinessDimension, ReadinessState } from "@/types/readiness";

export function learnTotals(courses: LearnCourseSummary[]): { done: number; total: number; minutesLeft: number | null } {
  const known = courses.filter((c) => c.minutesLeft !== null);
  return {
    done: courses.reduce((n, c) => n + c.completed, 0),
    total: courses.reduce((n, c) => n + c.lessons, 0),
    minutesLeft: known.length > 0 ? known.reduce((n, c) => n + (c.minutesLeft ?? 0), 0) : null,
  };
}

/** "About 2 h 10 min left" / "About 45 min left". */
export function minutesText(min: number): string {
  if (min < 60) return `${Math.max(1, Math.round(min))} min`;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/**
 * The lesson to read next: from the course for the area with the most to gain (the plan's focus
 * order), else the first course already started, else the first course with a lesson left.
 */
export function pickNextLesson(courses: LearnCourseSummary[], dims: ReadinessDimension[] | null): { course: LearnCourseSummary; areaName: string | null } | null {
  const open = courses.filter((c) => c.next !== null);
  if (open.length === 0) return null;
  if (dims) {
    for (const f of focusAreas(dims)) {
      const hit = open.find((c) => c.competency === f.dimension);
      if (hit) return { course: hit, areaName: f.name };
    }
  }
  const started = open.find((c) => c.completed > 0);
  return { course: started ?? open[0], areaName: null };
}

export interface AreaRow {
  id: Competency;
  name: string;
  done: number;
  total: number;
  /** null for "General", which isn't a readiness area. */
  state: ReadinessState | null;
}

/** One row per readiness area (and General, when it has lessons) with lessons done in that area's courses. */
export function areaRows(courses: LearnCourseSummary[], dims: ReadinessDimension[] | null): AreaRow[] {
  const sum = (id: Competency) => courses.filter((c) => c.competency === id).reduce((a, c) => ({ done: a.done + c.completed, total: a.total + c.lessons }), { done: 0, total: 0 });
  const rows: AreaRow[] = (dims ?? []).map((d) => ({ id: d.id as Competency, name: d.name, state: d.state, ...sum(d.id as Competency) }));
  const general = sum("general");
  if (general.total > 0) rows.push({ id: "general", name: COMPETENCIES.general, state: null, ...general });
  return rows;
}
