import { describe, expect, it } from "vitest";
import { GTO_ACTIVITIES } from "@/lib/practice/gto";
import { splitScenario } from "@/lib/server/practice/gto";
import { buildReadiness } from "@/lib/server/readiness/compute";

describe("GTO preparation", () => {
  it("labels every GTO task with what can be prepared here and what needs physical practice (FR-GTO-02)", () => {
    expect(GTO_ACTIVITIES.map((a) => a.id)).toEqual(["gd", "gpe", "lecturette", "pgt", "hgt", "io", "command-task", "fgt"]);
    for (const a of GTO_ACTIVITIES) {
      expect(a.digital.length, a.id).toBeGreaterThan(10);
      expect(a.physical.length, a.id).toBeGreaterThan(10);
    }
    // The outdoor tasks are never offered as digital practice.
    for (const a of GTO_ACTIVITIES.filter((x) => x.physicalTask)) expect(a.practiceHref, a.id).toBeNull();
    expect(GTO_ACTIVITIES.filter((a) => a.physicalTask).map((a) => a.id)).toEqual(["pgt", "hgt", "io", "command-task", "fgt"]);
  });

  it("splits a scenario into its title and situation", () => {
    expect(splitScenario("gpe-3", "Railway line at Daulatpur\n\nYou are 9 students…")).toEqual({ key: "gpe-3", title: "Railway line at Daulatpur", body: "You are 9 students…" });
    expect(splitScenario("x", "Just one line")).toEqual({ key: "x", title: "Planning situation", body: "Just one line" });
  });

  it("counts planning feedback as GTO evidence in readiness", () => {
    const r = buildReadiness(
      {
        accountCreatedAt: "2026-09-01T00:00:00Z",
        mentor: [],
        mentorDims: [],
        ai: [{ rubricId: "gto-gpe", dimension: "prioritisation", rating: "developing", confidence: "medium", recent: true, n: 2 }],
        practice: { done28d: 0, tests28d: 0, interviews28d: 0, repeatsAfterFeedback28d: 0 },
        library28d: 0,
        attendance: { present: 0, absent: 0 },
        activeDays28: 0,
        activeDays7: 0,
      },
      "2026-10-19T06:00:00Z",
    );
    const gto = r.dimensions.find((d) => d.id === "gto")!;
    expect(gto.state).toBe("developing");
    expect(gto.next).toMatch(/practise the outdoor GTO tasks physically/);
  });
});
