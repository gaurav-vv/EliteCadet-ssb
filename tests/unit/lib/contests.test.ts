import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn(async () => null) }));

import { clock, contestStep, duration, istDateTime, ordinal, secondsLeft, until } from "@/lib/contests/format";
import { answerContest, getCurrentContest, mapContestError, startContest, toSheet, toSummary } from "@/lib/server/contests/service";
import type { ContestSummary } from "@/types/contests";

const ID = "11111111-1111-4111-8111-111111111111";
const raw = {
  id: ID,
  number: 3,
  startsAt: "2026-12-25T18:30:00+00:00",
  endsAt: "2026-12-27T18:30:00+00:00",
  durationSeconds: 1800,
  questionCount: 20,
  state: "open",
  participants: 4,
  entry: { startedAt: "2026-12-26T04:00:00+00:00", deadline: "2026-12-26T04:30:00+00:00", finished: true, answered: 20, score: 15, seconds: 1312, rank: 2 },
};

describe("contest format helpers", () => {
  it("formats the timer and time taken", () => {
    expect(clock(0)).toBe("0:00");
    expect(clock(65)).toBe("1:05");
    expect(clock(1800)).toBe("30:00");
    expect(clock(3725)).toBe("1:02:05");
    expect(clock(-5)).toBe("0:00");
    // Ranking times use the compact clock form so they stay on one line at 375px.
    expect(clock(1104)).toBe("18:24");
    expect(duration(1312)).toBe("21 min 52 s");
    expect(duration(42)).toBe("42 s");
  });

  it("counts down to a deadline, never below zero", () => {
    const now = Date.parse("2026-12-26T04:20:00Z");
    expect(secondsLeft("2026-12-26T04:30:00Z", now)).toBe(600);
    expect(secondsLeft("2026-12-26T04:00:00Z", now)).toBe(0);
    expect(until("2026-12-26T04:20:30Z", now)).toBe("in 1 minute");
    expect(until("2026-12-26T09:20:00Z", now)).toBe("in 5 hours");
    expect(until("2026-12-29T04:20:00Z", now)).toBe("in 3 days");
    expect(until("2026-12-26T04:00:00Z", now)).toBe("now");
  });

  it("shows times in IST", () => {
    expect(istDateTime("2026-12-25T18:30:00Z")).toMatch(/Sat.*26 Dec.*12:00\s?am/i);
  });

  it("says 1st, 2nd, 3rd, 11th, 22nd", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 103, 111].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "103rd", "111th"]);
  });

  it("picks the one thing to do now", () => {
    const c = toSummary(raw) as ContestSummary;
    expect(contestStep(null)).toBe("none");
    expect(contestStep({ ...c, state: "upcoming", entry: null })).toBe("wait");
    expect(contestStep({ ...c, entry: null })).toBe("start");
    expect(contestStep({ ...c, entry: { ...c.entry!, finished: false } })).toBe("resume");
    expect(contestStep(c)).toBe("await-results");
    expect(contestStep({ ...c, state: "closed" })).toBe("review");
    expect(contestStep({ ...c, state: "closed", entry: null })).toBe("missed");
  });
});

describe("contest service", () => {
  it("parses a contest and drops malformed ones", () => {
    const c = toSummary(raw);
    expect(c?.entry?.rank).toBe(2);
    expect(c?.state).toBe("open");
    expect(toSummary({ ...raw, id: "not-a-uuid" })).toBeNull();
    expect(toSummary({ ...raw, state: "paused" })).toBeNull();
    expect(toSummary({ ...raw, entry: null })?.entry).toBeNull();
  });

  it("parses a sheet; answers stay null when the database hides them", () => {
    const sheet = toSheet({
      contest: raw,
      questions: [
        { key: "ct-001", number: 1, prompt: "Q", options: [{ id: "a", label: "1" }, { bad: true }], selected: "a", correct: null, correctOptionId: null, solution: null },
        { number: 2 },
      ],
    });
    expect(sheet?.questions).toHaveLength(1);
    expect(sheet?.questions[0].options).toEqual([{ id: "a", label: "1" }]);
    expect(sheet?.questions[0].correctOptionId).toBeNull();
    expect(toSheet({ questions: [] })).toBeNull();
  });

  it("maps database errors to plain language", () => {
    expect(mapContestError({ code: "EC408" }, "x").error?.message).toMatch(/Time's up/);
    expect(mapContestError({ code: "EC425" }, "x").error?.message).toMatch(/isn't open/);
    expect(mapContestError({ code: "P0002" }, "x").error?.code).toBe("not_found");
    const consent = mapContestError({ code: "42501", message: "guardian consent is needed" }, "x");
    expect(consent.error).toEqual({ code: "consent_required", message: "Your parent or guardian's consent needs to be recorded first." });
    expect(consent.error?.message).not.toMatch(/academy/i);
    // Any other refusal is not a consent problem.
    expect(mapContestError({ code: "42501", message: "permission denied" }, "x").error?.code).toBe("unauthorized");
  });

  it("refuses callers who aren't signed in or aren't students", async () => {
    expect((await getCurrentContest()).error?.code).toBe("unauthorized");
    expect((await startContest(ID)).error?.code).toBe("unauthorized");
    expect((await answerContest(ID, "ct-001", "a")).error?.code).toBe("unauthorized");
  });
});
