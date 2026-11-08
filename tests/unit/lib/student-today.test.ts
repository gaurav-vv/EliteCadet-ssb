import { describe, expect, it } from "vitest";
import { todaySteps } from "@/lib/student/today";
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

  it("orders mentor's recommendations, then today's session, then the roadmap", () => {
    const steps = todaySteps(
      {
        recommendations: [{ title: "Finish the GTO task", reason: "Your mentor set it.", href: "/student/assessments/a1" }],
        nextSession: session(),
        today: [{ title: "OIR practice", reason: "Your weakest area.", href: "/student/practice/oir" }],
      },
      NOW,
    );
    expect(steps.map((s) => s.kind)).toEqual(["submit", "join", "practise"]);
    expect(steps[1].href).toBe("/student/sessions/s1/room");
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
});
