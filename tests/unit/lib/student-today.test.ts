import { describe, expect, it } from "vitest";
import { todaySteps } from "@/lib/student/today";
import type { ContestSummary } from "@/types/contests";
import type { SessionRecord } from "@/types/sessions";

const NOW = "2026-10-20T04:30:00.000Z"; // 10:00 IST

function session(over: Partial<SessionRecord> = {}): SessionRecord {
  return {
    id: "s1",
    batchId: "b1",
    batchName: "Alpha",
    mentorId: "m1",
    mentorName: "Mentor",
    title: "GD practice",
    description: null,
    startsAt: "2026-10-20T10:00:00.000Z",
    endsAt: "2026-10-20T11:00:00.000Z",
    mode: "online",
    meetingUrl: null,
    meetingKind: "batch",
    actualStartedAt: null,
    actualEndedAt: null,
    endedEarly: false,
    location: null,
    forWholeBatch: true,
    status: "scheduled",
    cancelReason: null,
    participantIds: [],
    ...over,
  };
}

const empty = { recommendations: [], nextSession: null, today: [] };

describe("todaySteps", () => {
  it("is empty when there is nothing to do", () => {
    expect(todaySteps(empty, NOW)).toEqual([]);
  });

  it("orders today's session, then the mentor's assessments, then the roadmap", () => {
    const steps = todaySteps(
      {
        recommendations: [{ title: "Finish the GTO task", reason: "Your mentor set it.", href: "/student/assessments/a1" }],
        nextSession: session(),
        today: [{ title: "OIR practice", reason: "Your weakest area.", href: "/student/practice/oir" }],
      },
      NOW,
    );
    expect(steps.map((s) => s.kind)).toEqual(["join", "submit", "practise"]);
    expect(steps[0].href).toBe("/student/sessions/s1/room");
  });

  it("puts set-up and the starting-point check before assessments and sessions", () => {
    const steps = todaySteps(
      {
        recommendations: [{ title: "Complete \"TAT\"", reason: "It's open.", href: "/student/assessments/a1" }],
        nextSession: session(),
        today: [
          { title: "Set up your preparation", reason: "Tell us your entry.", href: "/onboarding" },
          { title: "Take the starting-point diagnostic", reason: "About 15 minutes.", href: "/student/diagnostic" },
          { title: "Complete \"TAT\"", reason: "It's open.", href: "/student/assessments/a1" },
        ],
      },
      NOW,
    );
    expect(steps.map((s) => s.href)).toEqual(["/onboarding", "/student/diagnostic", "/student/sessions/s1/room"]);
  });

  it("drops the undated 'Attend' suggestion, so a session never fills two slots", () => {
    const attend = { title: 'Attend "GD practice"', reason: "Your next scheduled session.", href: "/student/sessions" };
    const onTheDay = todaySteps({ recommendations: [attend], nextSession: session(), today: [attend] }, NOW);
    expect(onTheDay.map((s) => s.href)).toEqual(["/student/sessions/s1/room"]);
    const laterInTheWeek = todaySteps({ recommendations: [attend], nextSession: session({ startsAt: "2026-10-23T10:00:00.000Z" }), today: [attend] }, NOW);
    expect(laterInTheWeek).toEqual([]);
  });

  it("keeps at most three steps and drops repeated links", () => {
    const rec = (n: number, href = `/student/learn/c${n}`) => ({ title: `T${n}`, reason: "r", href });
    const steps = todaySteps({ ...empty, recommendations: [rec(1), rec(2, "/student/learn/c1"), rec(3), rec(4), rec(5)] }, NOW);
    expect(steps.map((s) => s.title)).toEqual(["T1", "T3", "T4"]);
    expect(steps[0].kind).toBe("read");
  });

  it("only adds a session that is scheduled for today (IST)", () => {
    expect(todaySteps({ ...empty, nextSession: session({ startsAt: "2026-10-21T10:00:00.000Z" }) }, NOW)).toEqual([]);
    expect(todaySteps({ ...empty, nextSession: session({ status: "cancelled" }) }, NOW)).toEqual([]);
    // 23:00 IST on the 20th is still "today" although it's the 20th 17:30 UTC.
    expect(todaySteps({ ...empty, nextSession: session({ startsAt: "2026-10-20T17:30:00.000Z" }) }, NOW)).toHaveLength(1);
  });

  it("sends offline and pasted-link sessions to the session page, not a room", () => {
    expect(todaySteps({ ...empty, nextSession: session({ mode: "offline", location: "Hall", meetingKind: null }) }, NOW)[0].href).toBe("/student/sessions/s1");
    expect(todaySteps({ ...empty, nextSession: session({ meetingKind: null, meetingUrl: "https://meet.example" }) }, NOW)[0].href).toBe("/student/sessions/s1");
  });

  describe("weekly contest", () => {
    const NOW_MS = Date.parse(NOW);
    const contest = (over: Partial<ContestSummary> = {}): ContestSummary => ({
      id: "11111111-1111-4111-8111-111111111111",
      number: 4,
      startsAt: "2026-10-16T18:30:00.000Z",
      endsAt: "2026-10-20T18:30:00.000Z",
      durationSeconds: 1800,
      questionCount: 20,
      state: "open",
      participants: 3,
      entry: null,
      ...over,
    });
    const inProgress = { startedAt: NOW, deadline: new Date(NOW_MS + 18 * 60_000).toISOString(), finished: false, answered: 7, score: null, seconds: null, rank: null };

    it("adds an open contest after the day's session and before assessments", () => {
      const steps = todaySteps(
        { recommendations: [{ title: "Finish the GTO task", reason: "r", href: "/student/assessments/a1" }], nextSession: session(), today: [], contest: contest() },
        NOW,
      );
      expect(steps.map((s) => s.href)).toEqual(["/student/sessions/s1/room", "/student/practice/contests", "/student/assessments/a1"]);
      expect(steps[1].title).toBe("Weekly contest #4 is open");
      expect(steps[1].why).toMatch(/^20 OIR questions in 30 minutes/);
    });

    it("puts a contest in progress first, with the time left", () => {
      const steps = todaySteps({ ...empty, today: [{ title: "Set up your preparation", reason: "r", href: "/onboarding" }], contest: contest({ entry: inProgress }) }, NOW);
      expect(steps[0]).toMatchObject({ title: "Finish weekly contest #4", href: "/student/practice/contests/11111111-1111-4111-8111-111111111111" });
      expect(steps[0].why).toMatch(/about 18 minutes left/);
      expect(steps[1].href).toBe("/onboarding");
    });

    it("adds nothing when the contest is upcoming, finished or closed", () => {
      expect(todaySteps({ ...empty, contest: contest({ state: "upcoming" }) }, NOW)).toEqual([]);
      expect(todaySteps({ ...empty, contest: contest({ entry: { ...inProgress, finished: true, score: 12, seconds: 900, rank: 2 } }) }, NOW)).toEqual([]);
      expect(todaySteps({ ...empty, contest: contest({ state: "closed" }) }, NOW)).toEqual([]);
      expect(todaySteps({ ...empty, contest: null }, NOW)).toEqual([]);
    });
  });

  describe("the practice journey step", () => {
    const mission = { dayNumber: 2, title: "Psychology", href: "/student/practice/day-2/wat", done: 12, total: 30 };
    const continues = { ...empty, mission, today: [{ title: "Continue Day 2: Psychology", reason: "12 of 30 done in this practice set.", href: mission.href }] };

    it("says where it continues and how far through you are", () => {
      const [step] = todaySteps(continues, NOW);
      expect(step.progress).toEqual({ done: 12, total: 30 });
      expect(step.where).toBe("Day 2 · Psychology");
    });

    it("adds nothing to a step that isn't the practice journey, or when the journey is finished", () => {
      const [other] = todaySteps({ ...continues, today: [{ title: "Read a lesson", reason: "r", href: "/student/learn/x" }] }, NOW);
      expect(other.progress).toBeUndefined();
      expect(other.where).toBeUndefined();
      const [done] = todaySteps({ ...continues, mission: "all-done" }, NOW);
      expect(done.progress).toBeUndefined();
    });
  });
});
