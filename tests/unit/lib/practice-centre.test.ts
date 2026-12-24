import { describe, expect, it } from "vitest";
import { dayState, days, isSolved, nextToTry, openAssessments, percent } from "@/lib/practice/centre";
import type { ProblemSummary } from "@/types/problems";

const mission = { dayNumber: 2, title: "WAT Practice", href: "/x", done: 3, total: 30 };

describe("practice centre helpers", () => {
  it("rounds percentages and treats nothing-to-count as 0", () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(0, 0)).toBe(0);
    expect(percent(40, 40)).toBe(100);
  });

  it("works out each day's state", () => {
    expect(dayState({ dayNumber: 3, done: 0, total: 0 }, mission)).toBe("guides");
    expect(dayState({ dayNumber: 1, done: 80, total: 80 }, mission)).toBe("done");
    expect(dayState({ dayNumber: 2, done: 3, total: 90 }, mission)).toBe("next");
    expect(dayState({ dayNumber: 4, done: 5, total: 30 }, mission)).toBe("in-progress");
    expect(dayState({ dayNumber: 5, done: 0, total: 20 }, mission)).toBe("not-started");
    expect(dayState({ dayNumber: 2, done: 0, total: 20 }, "all-done")).toBe("not-started");
    expect(dayState({ dayNumber: 2, done: 0, total: 20 }, null)).toBe("not-started");
  });

  it("says 1 day / N days", () => {
    expect(days(1)).toBe("1 day");
    expect(days(0)).toBe("0 days");
    expect(days(6)).toBe("6 days");
  });

  it("picks tried problems first, then untried, skipping solved and today's", () => {
    const p = (n: number, status: ProblemSummary["status"]): ProblemSummary => ({ key: `pr-${n}`, number: n, prompt: "", difficulty: "easy", tags: [], tried: null, solved: null, status });
    const list = [p(4, null), p(1, "solved"), p(2, null), p(5, "tried"), p(3, "solved_after_solution"), p(6, null), p(7, "tried")];
    expect(isSolved("solved_after_solution")).toBe(true);
    expect(isSolved("tried")).toBe(false);
    expect(nextToTry(list, "pr-2").map((x) => x.number)).toEqual([5, 7, 4]);
    expect(nextToTry(list, undefined, 10).map((x) => x.number)).toEqual([5, 7, 2, 4, 6]);
  });
});

describe("openAssessments", () => {
  const a = (status: string, dueAt: string | null, submittedAt: string | null = null) => ({ status, dueAt, attempt: submittedAt ? { submittedAt } : null });
  it("counts published, unsubmitted assessments and finds the earliest due date", () => {
    const r = openAssessments([a("published", "2026-12-30T00:00:00Z"), a("published", "2026-12-28T00:00:00Z"), a("published", null), a("published", "2026-12-20T00:00:00Z", "2026-12-19T00:00:00Z"), a("closed", "2026-12-01T00:00:00Z"), a("draft", null)]);
    expect(r).toEqual({ count: 3, nextDueAt: "2026-12-28T00:00:00Z" });
  });
  it("has no due date when none is open", () => {
    expect(openAssessments([])).toEqual({ count: 0, nextDueAt: null });
  });
});
