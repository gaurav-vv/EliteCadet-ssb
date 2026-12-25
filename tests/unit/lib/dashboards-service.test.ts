// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ from: vi.fn(), queue: [] as unknown[], calls: [] as { table: string; q: Record<string, ReturnType<typeof vi.fn>> }[] }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: db.from }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));
vi.mock("@/lib/server/academy-people/repository", () => ({ findMyBatchIds: vi.fn(), countStudents: vi.fn() }));
vi.mock("@/lib/server/academy-people/service", () => ({ getAcademyMentors: vi.fn() }));
vi.mock("@/lib/server/academies/service", () => ({ getMyAcademy: vi.fn() }));
vi.mock("@/lib/server/assessments/service", () => ({ getAcademyAssessments: vi.fn(), getMentorAssessments: vi.fn(), getReviewQueue: vi.fn(), getStudentAssessments: vi.fn() }));
vi.mock("@/lib/server/sessions/service", () => ({ getAcademySessions: vi.fn(), getMySessions: vi.fn(), getMyStudentSessions: vi.fn() }));
vi.mock("@/lib/server/practice/journey-progress", () => ({ getMyJourneyProgress: vi.fn(async () => ({ ok: true, data: { bySlug: {}, overall: { done: 3, total: 10 }, days: [], mission: { dayNumber: 1, title: "OIR Practice", href: "/student/practice/day-1/oir-practice", done: 3, total: 10 } } })) }));
vi.mock("@/lib/server/practice/service", () => ({ getMyStreak: vi.fn(async () => 2) }));
vi.mock("@/lib/server/readiness/service", () => ({ getMyReadiness: vi.fn(async () => ({ ok: true, data: { dimensions: [], generatedAt: "t" } })) }));
vi.mock("@/lib/server/student/preferences", () => ({ getMyPreferences: vi.fn(async () => ({ ok: true, data: { fullName: "S", entryScheme: "cds", targetSsbDate: null, preparationStage: null, preferredLanguage: "en", dailyStudyMinutes: 30, goals: "", onboarded: true } })) }));
vi.mock("@/lib/server/diagnostic/service", () => ({ getMyDiagnosticOverview: vi.fn(async () => ({ ok: true, data: { baseline: null, latest: null, nextAllowedAt: null } })) }));
vi.mock("@/lib/server/contests/service", () => ({ getCurrentContest: vi.fn(async () => ({ ok: true, data: null })) }));
vi.mock("@/lib/server/problems/service", () => ({ getMyProblemStats: vi.fn(async () => ({ ok: true, data: { solved: { easy: 4, medium: 2, hard: 1 }, total: { easy: 10, medium: 10, hard: 10 }, days: [] } })) }));
vi.mock("@/lib/server/progress/service", async (orig) => ({ ...(await orig<typeof import("@/lib/server/progress/service")>()), getAcademyPerformance: vi.fn(), getMyProgress: vi.fn() }));

import { countStudents, findMyBatchIds } from "@/lib/server/academy-people/repository";
import { getAcademyMentors } from "@/lib/server/academy-people/service";
import { getMyAcademy } from "@/lib/server/academies/service";
import { getAcademyAssessments, getMentorAssessments, getReviewQueue, getStudentAssessments } from "@/lib/server/assessments/service";
import { getActor } from "@/lib/server/auth/guard";
import * as service from "@/lib/server/dashboards/service";
import { getAcademyPerformance, getMyProgress } from "@/lib/server/progress/service";
import { getAcademySessions, getMySessions, getMyStudentSessions } from "@/lib/server/sessions/service";

const ME = "11111111-1111-4111-8111-111111111111";
const STUDENT = "44444444-4444-4444-8444-444444444444";
const NOW = "2026-10-08T06:00:00.000Z";
const actor = (role: "mentor" | "student" | "academy_admin") => ({ id: ME, email: null, profile: { id: ME, role, fullName: "Asha Rao", academyId: "acad", status: "active" as const } });
const ok = <T>(data: T) => ({ ok: true, data });
const summary = { reviewedCount: 0, avgScorePct: null, sessionsPresent: 0, sessionsAbsent: 0, attendancePct: null, contentCompleted: 0, lastSubmissionAt: null };
const session = (id: string, startsAt: string, mentorId = ME) => ({ id, batchId: "b1", batchName: "Alpha", mentorId, mentorName: "M", title: "GD", description: null, startsAt, endsAt: startsAt, mode: "online", meetingUrl: null, location: null, forWholeBatch: true, status: "scheduled", cancelReason: null, participantIds: [] });

function builder(table: string) {
  const result = db.queue.shift() ?? { data: [], error: null };
  const q: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const m of ["select", "eq", "in", "order", "limit", "range"]) q[m] = vi.fn(() => q);
  (q as unknown as { then: unknown }).then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  db.calls.push({ table, q });
  return q;
}

beforeEach(() => {
  vi.clearAllMocks();
  db.queue = [];
  db.calls = [];
  db.from.mockImplementation((t: string) => builder(t));
});

describe("role scope", () => {
  it("each dashboard refuses the wrong role before reading anything", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("mentor") as never);
    expect((await service.getStudentDashboard(NOW)).error?.code).toBe("unauthorized");
    expect((await service.getAcademyDashboard(NOW)).error?.code).toBe("unauthorized");
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    expect((await service.getMentorDashboard(NOW)).error?.code).toBe("unauthorized");
    expect(db.from).not.toHaveBeenCalled();
    expect(getMyProgress).not.toHaveBeenCalled();
    expect(getAcademyPerformance).not.toHaveBeenCalled();
  });
});

describe("getStudentDashboard", () => {
  it("builds activity from the student's own submissions and reviews, newest first", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    vi.mocked(getMyProgress).mockResolvedValue(ok({ summary, trend: [], categories: [], strength: null, weakArea: null, recentFeedback: [], recommendations: [] }) as never);
    vi.mocked(getMyStudentSessions).mockResolvedValue(ok([session("s1", "2026-10-09T06:00:00Z")]) as never);
    vi.mocked(getStudentAssessments).mockResolvedValue(
      ok([
        { id: "a1", title: "TAT", maxScore: 10, attempt: { id: "t1", submittedAt: "2026-10-01T00:00:00Z", feedback: { status: "reviewed", reviewedAt: "2026-10-03T00:00:00Z", score: 7 } } },
        { id: "a2", title: "WAT", maxScore: 10, attempt: { id: "t2", submittedAt: null, feedback: null } },
      ]) as never,
    );
    const res = await service.getStudentDashboard(NOW);
    expect(res.data?.firstName).toBe("Asha");
    expect(res.data?.nextSession?.id).toBe("s1");
    expect(res.data?.recentActivity.map((a) => a.title)).toEqual(['Feedback on "TAT"', 'Submitted "TAT"']);
    expect(res.data?.recentActivity[0].detail).toBe("Score 7/10");
    expect(res.data?.mission).toMatchObject({ title: "OIR Practice", done: 3, total: 10 });
    expect(res.data?.streakDays).toBe(2);
    expect(res.data?.readiness).toEqual({ dimensions: [], generatedAt: "t" });
    expect(res.data?.today[0]?.href).toBe("/student/diagnostic");
    expect(res.data?.hasAcademy).toBe(true);
    expect(res.data?.stepsIncomplete).toBe(false);
    expect(res.data?.contest).toBeNull();
  });

  it("only reads problem stats for a student with no academy, and keeps failures apart from zeros", async () => {
    const { getMyProblemStats } = await import("@/lib/server/problems/service");
    const { getMyStreak } = await import("@/lib/server/practice/service");
    vi.mocked(getMyProgress).mockResolvedValue(ok({ summary, trend: [], categories: [], strength: null, weakArea: null, recentFeedback: [], recommendations: [] }) as never);
    vi.mocked(getMyStudentSessions).mockResolvedValue(ok([]) as never);
    vi.mocked(getStudentAssessments).mockResolvedValue(ok([]) as never);

    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    expect((await service.getStudentDashboard(NOW)).data?.problemsSolved).toBeNull();
    expect(getMyProblemStats).not.toHaveBeenCalled();

    vi.mocked(getActor).mockResolvedValue({ ...actor("student"), profile: { ...actor("student").profile, academyId: null } } as never);
    const independent = await service.getStudentDashboard(NOW);
    expect(independent.data?.hasAcademy).toBe(false);
    expect(independent.data?.problemsSolved).toBe(7);

    // A streak that couldn't load is null, never 0; a failed problem-stats read is null too.
    vi.mocked(getMyStreak).mockResolvedValueOnce(null as never);
    vi.mocked(getMyProblemStats).mockResolvedValueOnce({ ok: false, error: { code: "server_error", message: "x" } } as never);
    const failed = await service.getStudentDashboard(NOW);
    expect(failed.data?.streakDays).toBeNull();
    expect(failed.data?.problemsSolved).toBeNull();
  });

  it("flags Today's steps as incomplete when something they need failed, and passes the contest through", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    vi.mocked(getMyProgress).mockResolvedValue(ok({ summary, trend: [], categories: [], strength: null, weakArea: null, recentFeedback: [], recommendations: [] }) as never);
    vi.mocked(getMyStudentSessions).mockResolvedValue(ok([]) as never);
    vi.mocked(getStudentAssessments).mockResolvedValue(ok([]) as never);
    const { getMyPreferences } = await import("@/lib/server/student/preferences");
    vi.mocked(getMyPreferences).mockResolvedValueOnce({ ok: false, error: { code: "server_error", message: "x" } } as never);
    const res = await service.getStudentDashboard(NOW);
    expect(res.data?.today).toEqual([]);
    expect(res.data?.stepsIncomplete).toBe(true);

    const { getCurrentContest } = await import("@/lib/server/contests/service");
    const c = { id: "c", number: 2, startsAt: NOW, endsAt: NOW, durationSeconds: 1800, questionCount: 20, state: "open", participants: 0, entry: null };
    vi.mocked(getCurrentContest).mockResolvedValueOnce({ ok: true, data: c } as never);
    expect((await service.getStudentDashboard(NOW)).data?.contest).toEqual(c);
    vi.mocked(getCurrentContest).mockResolvedValueOnce({ ok: false, error: { code: "server_error", message: "x" } } as never);
    const noContest = await service.getStudentDashboard(NOW);
    expect(noContest.data?.contest).toBeNull();
    expect(noContest.data?.stepsIncomplete).toBe(true);
  });
});

describe("getStudentDashboard: no duplicate reads", () => {
  it("reads assessments and sessions once and shares them with getMyProgress", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    vi.mocked(getMyProgress).mockResolvedValue(ok({ summary, trend: [], categories: [], strength: null, weakArea: null, recentFeedback: [], recommendations: [] }) as never);
    vi.mocked(getMyStudentSessions).mockResolvedValue(ok([]) as never);
    vi.mocked(getStudentAssessments).mockResolvedValue(ok([]) as never);
    await service.getStudentDashboard(NOW);
    expect(getStudentAssessments).toHaveBeenCalledTimes(1);
    expect(getMyStudentSessions).toHaveBeenCalledTimes(1);
    const inputs = vi.mocked(getMyProgress).mock.calls[0][1];
    expect(inputs?.assessments).toBeInstanceOf(Promise);
    expect(inputs?.sessions).toBeInstanceOf(Promise);
    expect(await inputs?.assessments).toEqual(ok([]));
    expect(await inputs?.sessions).toEqual(ok([]));
  });

  it("starts every independent read before any of them finishes", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    const gate = new Promise<void>((r) => setTimeout(r, 20));
    const slow = <T,>(v: T) => gate.then(() => v);
    vi.mocked(getMyProgress).mockImplementation((() => slow(ok({ summary, trend: [], categories: [], strength: null, weakArea: null, recentFeedback: [], recommendations: [] }))) as never);
    vi.mocked(getMyStudentSessions).mockImplementation((() => slow(ok([]))) as never);
    vi.mocked(getStudentAssessments).mockImplementation((() => slow(ok([]))) as never);
    const pending = service.getStudentDashboard(NOW);
    await Promise.resolve();
    await Promise.resolve();
    for (const fn of [getMyProgress, getMyStudentSessions, getStudentAssessments]) expect(fn).toHaveBeenCalledTimes(1);
    expect((await pending).ok).toBe(true);
  });

  it("keeps the dashboard when a noncritical read (journey, readiness) fails", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    vi.mocked(getMyProgress).mockResolvedValue(ok({ summary, trend: [], categories: [], strength: null, weakArea: null, recentFeedback: [], recommendations: [] }) as never);
    vi.mocked(getMyStudentSessions).mockResolvedValue(ok([]) as never);
    vi.mocked(getStudentAssessments).mockResolvedValue({ ok: false, error: { code: "server_error", message: "x" } } as never);
    const { getMyJourneyProgress } = await import("@/lib/server/practice/journey-progress");
    vi.mocked(getMyJourneyProgress).mockResolvedValueOnce({ ok: false, error: { code: "server_error", message: "x" } } as never);
    const { getMyReadiness } = await import("@/lib/server/readiness/service");
    vi.mocked(getMyReadiness).mockResolvedValueOnce({ ok: false, error: { code: "server_error", message: "x" } } as never);
    const res = await service.getStudentDashboard(NOW);
    expect(res.ok).toBe(true);
    expect(res.data?.mission).toBeNull();
    expect(res.data?.readiness).toBeNull();
    expect(res.data?.recentActivity).toEqual([]);
  });
});

describe("getMentorDashboard", () => {
  beforeEach(() => vi.mocked(getActor).mockResolvedValue(actor("mentor") as never));

  it("with no batches: zero mentees and no student query", async () => {
    vi.mocked(findMyBatchIds).mockResolvedValue({ data: [], error: null });
    vi.mocked(getMySessions).mockResolvedValue(ok([]) as never);
    vi.mocked(getReviewQueue).mockResolvedValue(ok([]) as never);
    vi.mocked(getMentorAssessments).mockResolvedValue(ok([]) as never);
    const res = await service.getMentorDashboard(NOW);
    expect(res.data).toMatchObject({ menteeCount: 0, pendingReviews: 0, avgScorePct: null, mentees: [], attention: [] });
    expect(db.from).not.toHaveBeenCalled();
  });

  it("reads only students in the mentor's batches; counts pending reviews and today's sessions", async () => {
    vi.mocked(findMyBatchIds).mockResolvedValue({ data: [{ id: "b1", name: "Alpha" }], error: null });
    vi.mocked(getMySessions).mockResolvedValue(ok([session("today", "2026-10-08T12:00:00Z"), session("later", "2026-10-20T12:00:00Z")]) as never);
    vi.mocked(getReviewQueue).mockResolvedValue(
      ok([
        { id: "t1", status: "submitted", feedback: null, studentName: "S", assessmentTitle: "TAT", submittedAt: "2026-10-07T00:00:00Z" },
        { id: "t2", status: "submitted", feedback: { status: "reviewed" }, studentName: "S", assessmentTitle: "WAT", submittedAt: "2026-10-01T00:00:00Z" },
      ]) as never,
    );
    vi.mocked(getMentorAssessments).mockResolvedValue(ok([{ batchId: "b1", status: "published" }]) as never);
    db.queue.push(
      { data: [{ id: STUDENT, full_name: "Sam", batch_id: "b1", batch_name: "Alpha" }], error: null },
      { data: [{ student_id: STUDENT, reviewed_count: 2, sessions_present: 0, sessions_absent: 0, content_completed: 0, last_submission_at: "2026-10-07T00:00:00Z" }], error: null },
      {
        data: [
          { student_id: STUDENT, assessment_id: "a", title: "A", category: "gto", score: 3, max_score: 10, score_pct: 30, reviewed_at: "2026-10-01T00:00:00Z" },
          { student_id: STUDENT, assessment_id: "b", title: "B", category: "gto", score: 4, max_score: 10, score_pct: 40, reviewed_at: "2026-10-05T00:00:00Z" },
        ],
        error: null,
      },
    );
    const res = await service.getMentorDashboard(NOW);
    expect(db.calls[0].q.in).toHaveBeenCalledWith("batch_id", ["b1"]);
    expect(res.data).toMatchObject({ menteeCount: 1, pendingReviews: 1, sessionsNext7Days: 1, avgScorePct: 35 });
    expect(res.data?.todaysSessions.map((s) => s.id)).toEqual(["today"]);
    expect(res.data?.reviewQueue.map((t) => t.attemptId)).toEqual(["t1"]);
    expect(res.data?.mentees[0]).toMatchObject({ avgScorePct: 35, lastScorePct: 40, trend: "up" });
    expect(res.data?.attention[0].reason).toMatch(/Average score 35%/);
  });
});

describe("getAcademyDashboard", () => {
  it("scopes to the admin's academy and derives workload per mentor", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("academy_admin") as never);
    vi.mocked(getMyAcademy).mockResolvedValue(ok({ name: "Real Academy" }) as never);
    vi.mocked(getAcademyPerformance).mockResolvedValue(
      ok({
        batches: [{ batchId: "b1", batchName: "Alpha", students: 1, avgScorePct: 72, attendancePct: null, reviewedCount: 1 }],
        attention: [],
        academy: { ...summary, reviewedCount: 1, avgScorePct: 72 },
        students: [{ studentId: STUDENT, name: "Sam", batchName: "Alpha", summary: { ...summary, avgScorePct: 72, lastSubmissionAt: "2026-10-06T00:00:00Z" } }],
        points: [],
      }) as never,
    );
    vi.mocked(countStudents).mockResolvedValue({ data: { total: 3, inBatch: 1, withoutBatch: 2, suspended: 0 }, error: null });
    vi.mocked(getAcademyMentors).mockResolvedValue(ok([{ id: ME, fullName: "Mentor", email: null, status: "active", invited: false, batches: [{ id: "b1", name: "Alpha" }] }]) as never);
    vi.mocked(getAcademySessions).mockResolvedValue(ok([session("s1", "2026-10-09T06:00:00Z")]) as never);
    vi.mocked(getAcademyAssessments).mockResolvedValue(ok([{ mentorId: ME, submitted: 3, reviewed: 1 }]) as never);
    db.queue.push({ data: [{ id: "b1", name: "Alpha", mentor_count: 1, student_count: 1 }, { id: "b2", name: "Bravo", mentor_count: 0, student_count: 0 }], error: null });

    const res = await service.getAcademyDashboard(NOW);
    expect(countStudents).toHaveBeenCalledWith("acad");
    expect(db.calls[0].q.eq).toHaveBeenCalledWith("academy_id", "acad");
    expect(res.data).toMatchObject({ academyName: "Real Academy", totalStudents: 3, activeBatches: 2, batchesWithoutMentor: 1, pendingReviews: 2, sessionsNext7Days: 1, activeStudents14Days: 1 });
    expect(res.data?.batches).toEqual([
      { batchId: "b1", name: "Alpha", studentCount: 1, avgScorePct: 72 },
      { batchId: "b2", name: "Bravo", studentCount: 0, avgScorePct: null },
    ]);
    expect(res.data?.mentors).toEqual([{ mentorId: ME, name: "Mentor", invited: false, batches: 1, sessionsNext7Days: 1, pendingReviews: 2 }]);
    expect(res.data?.scoreBuckets.map((b) => b.count)).toEqual([0, 0, 1, 0]);
  });
});
