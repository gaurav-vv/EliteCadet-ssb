import { describe, expect, it } from "vitest";
import { attendanceOf, nextSession, weekStrip } from "@/lib/student/sessions";
import type { SessionRecord } from "@/types/sessions";

const s = (over: Partial<SessionRecord>): SessionRecord => ({ id: "s", batchId: "b", batchName: null, mentorId: "m", mentorName: "Kavita", title: "T", description: null, startsAt: "2026-12-26T12:30:00.000Z", endsAt: "2026-12-26T13:30:00.000Z", mode: "online", meetingUrl: null, location: null, forWholeBatch: true, status: "scheduled", cancelReason: null, participantIds: [], meetingKind: null, actualStartedAt: null, actualEndedAt: null, endedEarly: false, ...over });
const NOW = "2026-12-24T10:00:00.000Z"; // Thu 24 Dec, 3:30 pm IST

describe("nextSession", () => {
  it("is the first scheduled session that hasn't finished, skipping cancelled and finished ones", () => {
    const list = [s({ id: "old", endsAt: "2026-12-24T09:00:00.000Z" }), s({ id: "x", status: "cancelled" }), s({ id: "next" }), s({ id: "later" })];
    expect(nextSession(list, NOW)?.id).toBe("next");
    expect(nextSession([], NOW)).toBeNull();
  });
});

describe("weekStrip", () => {
  it("lists seven IST days from today and marks days with a scheduled session", () => {
    const w = weekStrip([s({}), s({ id: "c", startsAt: "2026-12-28T05:30:00.000Z", status: "cancelled" })], NOW);
    expect(w.map((d) => d.num)).toEqual([24, 25, 26, 27, 28, 29, 30]);
    expect(w.map((d) => d.weekday).join("")).toBe("TFSSMTW");
    expect(w[0].today).toBe(true);
    expect(w.filter((d) => d.hasSession).map((d) => d.day)).toEqual(["2026-12-26"]);
  });
  it("rolls over a month end", () => {
    expect(weekStrip([], "2026-12-30T10:00:00.000Z").map((d) => d.num)).toEqual([30, 31, 1, 2, 3, 4, 5]);
  });
});

describe("attendanceOf", () => {
  it("is present over marked sessions, and null when none are marked", () => {
    expect(attendanceOf(5, 1)).toEqual({ attended: 5, total: 6, pct: 83 });
    expect(attendanceOf(0, 0)).toBeNull();
  });
});
