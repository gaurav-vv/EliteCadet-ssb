// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), queue: [] as unknown[] }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: db.rpc, from: db.from }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));

import { getActor } from "@/lib/server/auth/guard";
import { getBriefing, getBriefingRoster, requestBriefing, toFacts, toSummary } from "@/lib/server/briefing/service";

function builder() {
  const result = db.queue.shift() ?? { data: null, error: null };
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq"]) q[m] = vi.fn(() => q);
  q.maybeSingle = vi.fn(async () => result);
  return q;
}
const as = (role: string) => ({ id: "m1", email: null, profile: { id: "m1", role, fullName: "M", academyId: "a", status: "active" } });
const SES = "11111111-1111-4111-8111-111111111111";
const STU = "22222222-2222-4222-8222-222222222222";
const BR = "33333333-3333-4333-8333-333333333333";
const FACTS = {
  student: { first_name: "Asha", entry_scheme: "cds", target_ssb_date: "2026-12-01", self_reported_stage: "in_progress", daily_study_minutes: 60 },
  mentor_reviews: [{ assessment: "GTO planning", category: "gto", score_pct: 70, reviewed_on: "2026-10-12", areas_to_improve: "Use the rope", ratings: [{ dimension: "gto", rating: "developing", recommendation: "List material" }, { dimension: "gto", rating: "great" }] }],
  ai_practice_feedback: [{ practice: "psychology-tat", on: "2026-10-10", ratings: [{ dimension: "action", rating: "strong" }], suggested_action: "End each story with an outcome." }],
  activity_28d: { practice_questions: 12, timed_tests: 3, ai_interviews: 1, lessons_and_library: 2, sessions_attended: 1, sessions_missed: 0 },
  last_active_on: "2026-10-18",
  diagnostic: { kind: "baseline", on: "2026-09-02", sections: { knowledge: { correct: 3, total: 4 }, reasoning: { correct: 2, total: 4 } } },
  awaiting_mentor_review: 1,
};
const SUMMARY = { overview: "Asha practises steadily.", focus_points: [{ point: "Plan with every material", evidence: "GTO review: developing" }], questions: ["How would you use the rope?"] };

beforeEach(() => {
  vi.mocked(getActor).mockReset().mockResolvedValue(as("mentor") as never);
  db.queue = [];
  db.rpc.mockReset();
  db.from.mockReset().mockImplementation(() => builder());
});

describe("briefing facts and summary", () => {
  it("reads the facts, dropping malformed ratings", () => {
    const f = toFacts(FACTS);
    expect(f.student).toEqual({ firstName: "Asha", entryScheme: "cds", targetSsbDate: "2026-12-01", selfReportedStage: "in_progress", dailyStudyMinutes: 60 });
    expect(f.mentorReviews[0].ratings).toEqual([{ dimension: "gto", rating: "developing", recommendation: "List material" }]);
    expect(f.aiPracticeFeedback[0]).toEqual({ practice: "psychology-tat", on: "2026-10-10", ratings: [{ dimension: "action", rating: "strong" }], suggestedAction: "End each story with an outcome." });
    expect(f.diagnostic).toEqual({ kind: "baseline", on: "2026-09-02", knowledge: { correct: 3, total: 4 }, reasoning: { correct: 2, total: 4 } });
    expect(f.awaitingMentorReview).toBe(1);
  });

  it("survives empty or garbage facts", () => {
    const f = toFacts("nonsense");
    expect(f.student.firstName).toBe("the student");
    expect(f.mentorReviews).toEqual([]);
    expect(f.activity28d.timedTests).toBe(0);
    expect(f.diagnostic).toBeNull();
  });

  it("treats a summary without its parts as missing", () => {
    expect(toSummary(SUMMARY)).toEqual({ overview: "Asha practises steadily.", focusPoints: [{ point: "Plan with every material", evidence: "GTO review: developing" }], questions: ["How would you use the rope?"] });
    expect(toSummary({ overview: "x", focus_points: [] })).toBeNull();
    expect(toSummary(null)).toBeNull();
  });
});

describe("briefing service", () => {
  it("is for mentors only", async () => {
    for (const role of ["student", "academy_admin", "super_admin"]) {
      vi.mocked(getActor).mockResolvedValue(as(role) as never);
      expect((await requestBriefing(SES, STU)).error?.code).toBe("unauthorized");
      expect((await getBriefingRoster(SES)).error?.code).toBe("unauthorized");
    }
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("reports someone else's session or a student not on it as not found", async () => {
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "not your session" } });
    expect((await requestBriefing(SES, STU)).error?.code).toBe("not_found");
    expect((await requestBriefing("bad", STU)).error?.code).toBe("not_found");
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "23514", message: "cancelled" } });
    expect((await requestBriefing(SES, STU)).error?.message).toMatch(/cancelled/);
  });

  it("lists the roster with each briefing's state", async () => {
    db.rpc.mockResolvedValueOnce({ data: [{ student_id: STU, full_name: "Asha Rao", briefing_id: BR, status: "ready", created_at: "2026-10-19T04:00:00Z" }, { student_id: "s2", full_name: null, briefing_id: null, status: null, created_at: null }], error: null });
    expect((await getBriefingRoster(SES)).data).toEqual([
      { studentId: STU, name: "Asha Rao", briefingId: BR, status: "ready", createdAt: "2026-10-19T04:00:00Z" },
      { studentId: "s2", name: "Student", briefingId: null, status: null, createdAt: null },
    ]);
  });

  it("shows the summary only once ready; the facts always", async () => {
    const roster = { data: [{ student_id: STU, full_name: "Asha Rao", briefing_id: BR, status: "preparing", created_at: "2026-10-19T04:00:00Z" }], error: null };
    db.rpc.mockResolvedValue(roster);
    db.queue.push({ data: { id: BR, status: "preparing", facts: FACTS, summary: SUMMARY, label: "AI-prepared briefing", created_at: "2026-10-19T04:00:00Z" }, error: null });
    const r = await getBriefing(SES, STU);
    expect(r.data?.briefing).toMatchObject({ status: "preparing", summary: null, label: "AI-prepared briefing" });
    expect(r.data?.briefing?.facts.student.firstName).toBe("Asha");
    db.queue.push({ data: { id: BR, status: "ready", facts: FACTS, summary: SUMMARY, label: "AI-prepared briefing", created_at: "2026-10-19T04:00:00Z" }, error: null });
    expect((await getBriefing(SES, STU)).data?.briefing?.summary?.focusPoints).toHaveLength(1);
    expect((await getBriefing(SES, "someone-else")).error?.code).toBe("not_found");
  });
});
