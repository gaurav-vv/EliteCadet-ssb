import { describe, expect, it } from "vitest";
import { areaRows, learnTotals, minutesText, pickNextLesson } from "@/lib/student/learn";
import type { LearnCourseSummary } from "@/types/courses";
import type { ReadinessDimension } from "@/types/readiness";

const course = (over: Partial<LearnCourseSummary>): LearnCourseSummary => ({ slug: "c", title: "C", summary: "", competency: "general", lessons: 4, completed: 0, minutesLeft: 20, next: { id: "l1", title: "One", number: 1 }, ...over });
const dim = (id: string, name: string, state: string) => ({ id, name, state, confidence: "low", evidence: [], next: null }) as unknown as ReadinessDimension;

describe("learnTotals", () => {
  it("adds lessons and minutes, and says null when no course states a length", () => {
    expect(learnTotals([course({ completed: 2, minutesLeft: 10 }), course({ completed: 1, minutesLeft: 5 })])).toEqual({ done: 3, total: 8, minutesLeft: 15 });
    expect(learnTotals([course({ minutesLeft: null })]).minutesLeft).toBeNull();
  });
});

describe("minutesText", () => {
  it("reads in minutes, then hours and minutes", () => {
    expect(minutesText(45)).toBe("45 min");
    expect(minutesText(130)).toBe("2 h 10 min");
    expect(minutesText(120)).toBe("2 h");
  });
});

describe("pickNextLesson", () => {
  it("prefers the course for the area with the most to gain", () => {
    const cs = [course({ slug: "psy", competency: "psychology", completed: 2 }), course({ slug: "int", competency: "interview" })];
    const dims = [dim("psychology", "Psychology", "strong"), dim("interview", "Interview", "needs_attention")];
    expect(pickNextLesson(cs, dims)?.course.slug).toBe("int");
    expect(pickNextLesson(cs, dims)?.areaName).toBe("Interview");
  });
  it("falls back to a started course, then the first open one, and skips finished courses", () => {
    const cs = [course({ slug: "a", next: null, completed: 4 }), course({ slug: "b" }), course({ slug: "c", completed: 1 })];
    expect(pickNextLesson(cs, null)?.course.slug).toBe("c");
    expect(pickNextLesson([cs[0]], null)).toBeNull();
  });
});

describe("areaRows", () => {
  it("sums lessons per area, shows areas with no course, and adds General only when it has lessons", () => {
    const rows = areaRows([course({ competency: "interview", completed: 1, lessons: 3 }), course({ competency: "interview", completed: 2, lessons: 2 }), course({ competency: "general", completed: 1, lessons: 1 })], [dim("interview", "Interview", "needs_attention"), dim("gto", "GTO", "not_enough_evidence")]);
    expect(rows).toEqual([
      { id: "interview", name: "Interview", state: "needs_attention", done: 3, total: 5 },
      { id: "gto", name: "GTO", state: "not_enough_evidence", done: 0, total: 0 },
      { id: "general", name: "General", state: null, done: 1, total: 1 },
    ]);
    expect(areaRows([course({ competency: "interview" })], null)).toEqual([]);
  });
});
