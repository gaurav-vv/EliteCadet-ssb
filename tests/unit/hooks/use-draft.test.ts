// Pure parts of the device-draft hooks (audit item 4): the clock never gives
// back time on a reload, and drafts are keyed per user and per test.
import { beforeEach, describe, expect, it } from "vitest";
import { advancePhases, clearDraft, draftKey, readDraft, secondsLeftFrom, writeDraft } from "@/hooks/use-draft";

const T0 = Date.UTC(2026, 11, 24, 10, 0, 0);

describe("secondsLeftFrom", () => {
  it("counts down from the start time, never below zero", () => {
    expect(secondsLeftFrom(T0, 900, T0)).toBe(900);
    expect(secondsLeftFrom(T0, 900, T0 + 61_500)).toBe(839);
    expect(secondsLeftFrom(T0, 900, T0 + 3_600_000)).toBe(0);
  });

  it("ignores a clock that moved backwards", () => {
    expect(secondsLeftFrom(T0, 900, T0 - 5_000)).toBe(900);
  });
});

describe("advancePhases", () => {
  // TAT-style: 30 s view, then 240 s writing, for two pictures.
  const durations = [30, 240, 30, 240];

  it("stays in the current phase while it has time left", () => {
    expect(advancePhases(durations, 1, T0, T0 + 100_000)).toEqual({ index: 1, startedAt: T0, secondsLeft: 140, finished: false });
  });

  it("moves on through phases that ran out while away", () => {
    // Writing for picture 1 ended at +240 s; picture 2's view ended at +270 s.
    expect(advancePhases(durations, 1, T0, T0 + 280_000)).toEqual({ index: 3, startedAt: T0 + 270_000, secondsLeft: 230, finished: false });
  });

  it("reports the test finished when every phase is over", () => {
    expect(advancePhases(durations, 0, T0, T0 + 10_000_000).finished).toBe(true);
  });
});

describe("draft storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("keys drafts by test and user, so a shared phone never mixes students", () => {
    expect(draftKey("test", "wat", "user-a")).not.toBe(draftKey("test", "wat", "user-b"));
    expect(draftKey("test", "wat", undefined)).toBe("ec-draft:v1:test:wat:-");
  });

  it("writes, reads and clears a draft", () => {
    const key = draftKey("test", "srt", "u1");
    writeDraft(key, { answers: { a: "Help the man" } }, "local");
    expect(readDraft<{ answers: Record<string, string> }>(key, "local")).toEqual({ answers: { a: "Help the man" } });
    expect(readDraft(key, "session")).toBeNull();
    clearDraft(key, "local");
    expect(readDraft(key, "local")).toBeNull();
  });

  it("treats a corrupt draft as no draft", () => {
    window.localStorage.setItem("ec-draft:v1:x", "{not json");
    expect(readDraft("ec-draft:v1:x", "local")).toBeNull();
  });
});
