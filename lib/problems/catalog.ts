// Problem set (T119): labels and pure helpers shared by the server and the pages.
// No data access here — see lib/server/problems/service.ts.

import type { ProblemDifficulty, ProblemStatus, ProblemSummary } from "@/types/problems";

export const DIFFICULTIES: ProblemDifficulty[] = ["easy", "medium", "hard"];

export const DIFFICULTY_LABEL: Record<ProblemDifficulty, string> = { easy: "Easy", medium: "Medium", hard: "Hard" };

/** Topic tags used by the seeded OIR problems (0046). Unknown tags fall back to a readable form. */
export const TAG_LABEL: Record<string, string> = {
  "number-series": "Number series",
  "letter-series": "Letter series",
  "coding-decoding": "Coding-decoding",
  analogy: "Analogy",
  "odd-one-out": "Odd one out",
  "blood-relations": "Blood relations",
  "direction-sense": "Direction sense",
  "ranking-order": "Ranking and order",
  "calendar-clock": "Calendar and clock",
  arithmetic: "Arithmetic reasoning",
  syllogism: "Syllogism",
  "alphabet-test": "Alphabet test",
};

export function tagLabel(tag: string): string {
  return TAG_LABEL[tag] ?? tag.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());
}

export const STATUS_LABEL: Record<Exclude<ProblemStatus, null>, string> = {
  solved: "Solved",
  solved_after_solution: "Solved after solution",
  tried: "Tried",
};

export type StatusFilter = "all" | "solved" | "tried" | "todo";

export interface ProblemFilters {
  difficulty: ProblemDifficulty | "all";
  tag: string | "all";
  status: StatusFilter;
  q: string;
}

const isDifficulty = (v: unknown): v is ProblemDifficulty => v === "easy" || v === "medium" || v === "hard";

/** Reads filters from the list page's query string; anything unexpected falls back to "all". */
export function parseFilters(params: Record<string, string | string[] | undefined>): ProblemFilters {
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const difficulty = one(params.difficulty);
  const tag = one(params.tag);
  const status = one(params.status);
  return {
    difficulty: isDifficulty(difficulty) ? difficulty : "all",
    tag: /^[a-z0-9-]{2,30}$/.test(tag) ? tag : "all",
    status: status === "solved" || status === "tried" || status === "todo" ? status : "all",
    q: one(params.q).trim().slice(0, 80),
  };
}

export function filterProblems(list: ProblemSummary[], f: ProblemFilters): ProblemSummary[] {
  const q = f.q.toLowerCase();
  return list.filter((p) => {
    if (f.difficulty !== "all" && p.difficulty !== f.difficulty) return false;
    if (f.tag !== "all" && !p.tags.includes(f.tag)) return false;
    if (f.status === "solved" && p.status !== "solved" && p.status !== "solved_after_solution") return false;
    if (f.status === "tried" && p.status !== "tried") return false;
    if (f.status === "todo" && p.status !== null) return false;
    if (q && !p.prompt.toLowerCase().includes(q) && String(p.number) !== q) return false;
    return true;
  });
}

/** Every tag in the list, in the catalogue's order, then any others alphabetically. */
export function tagsIn(list: ProblemSummary[]): string[] {
  const seen = new Set(list.flatMap((p) => p.tags));
  const known = Object.keys(TAG_LABEL).filter((t) => seen.has(t));
  const other = [...seen].filter((t) => !(t in TAG_LABEL)).sort();
  return [...known, ...other];
}

/** Share of students who tried and solved it, as a whole percent; null while too few tried. */
export function acceptance(p: Pick<ProblemSummary, "tried" | "solved">): number | null {
  if (p.tried === null || p.solved === null || p.tried <= 0) return null;
  return Math.round((p.solved / p.tried) * 100);
}

/** IST calendar day (YYYY-MM-DD) for an instant. */
export function istDay(iso: string): string {
  return new Date(Date.parse(iso) + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The same problem for everyone on a given IST day. */
export function dailyProblem(list: ProblemSummary[], day: string): ProblemSummary | null {
  if (list.length === 0) return null;
  return list[hash(`daily:${day}`) % list.length] ?? null;
}

function previousDay(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Consecutive IST days with a submission, ending today or yesterday. */
export function streakFromDays(days: { day: string; count: number }[], today: string): number {
  const active = new Set(days.filter((d) => d.count > 0).map((d) => d.day));
  let cursor = active.has(today) ? today : previousDay(today);
  let n = 0;
  while (active.has(cursor)) {
    n += 1;
    cursor = previousDay(cursor);
  }
  return n;
}

/** The last `weeks` × 7 IST days ending today, oldest first, with their submission counts. */
export function activityGrid(days: { day: string; count: number }[], today: string, weeks = 12): { day: string; count: number }[] {
  const counts = new Map(days.map((d) => [d.day, d.count]));
  const out: { day: string; count: number }[] = [];
  let cursor = today;
  for (let i = 0; i < weeks * 7; i++) {
    out.push({ day: cursor, count: counts.get(cursor) ?? 0 });
    cursor = previousDay(cursor);
  }
  return out.reverse();
}
