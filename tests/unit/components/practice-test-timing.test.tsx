// Group C fixes (audit items 4, 5, 21): pending answer changes per question,
// resuming timed tests with the clock still running, and screen-reader time
// warnings that don't speak every second.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { addPatch, hasPending, restoreFailed, takePatch } from "@/components/practice/pending-patches";
import { resumeCarousel, type CarouselProgress } from "@/components/practice/carousel-runner";
import { answeredCount, isTimedTestDraft, planResume, type TimedTestDraft } from "@/components/practice/timed-test-draft";
import { resumeLecturette, type LecturetteDraft } from "@/components/practice/lecturette-runner";
import { resumeGpe, type GpeDraft } from "@/components/practice/gpe-runner";
import { TimeAnnouncer, timeAnnouncement } from "@/components/ui/time-announcer";
import { isInAppNavigation } from "@/hooks/use-leave-page-guard";

const T0 = Date.UTC(2026, 11, 24, 10, 0, 0);

describe("pending answer patches", () => {
  it("keeps each question's changes apart", () => {
    let p = addPatch({}, "q1", { text: "one" });
    p = addPatch(p, "q2", { text: "two" });
    expect(p).toEqual({ q1: { text: "one" }, q2: { text: "two" } });
  });

  it("merges newer changes for the same question on top", () => {
    const p = addPatch(addPatch({}, "q1", { text: "a" }), "q1", { text: "ab", done: true });
    expect(p.q1).toEqual({ text: "ab", done: true });
  });

  it("puts a failed save back under anything typed since (newer wins)", () => {
    const typedSince = addPatch({}, "q1", { text: "newer" });
    expect(restoreFailed(typedSince, "q1", { text: "older", done: true }).q1).toEqual({ text: "newer", done: true });
  });

  it("takes one question's changes out", () => {
    const { patch, rest } = takePatch(addPatch(addPatch({}, "q1", { text: "a" }), "q2", { done: true }), "q1");
    expect(patch).toEqual({ text: "a" });
    expect(rest).toEqual({ q2: { done: true } });
    expect(hasPending(takePatch(rest, "q2").rest)).toBe(false);
  });
});

describe("resumeCarousel", () => {
  const ids = ["w1", "w2", "w3"];
  const wat = { mode: "carousel" as const, responseSeconds: 15 };
  const saved: CarouselProgress = { index: 1, phase: "respond", phaseStartedAt: T0, responses: { w1: "brave" }, draft: "help" };

  it("continues the same word with the time it has left", () => {
    expect(resumeCarousel(saved, ids, wat, T0 + 5_000)).toEqual({ finished: false, progress: saved, secondsLeft: 10 });
  });

  it("closes words whose time ran out, keeping what was typed", () => {
    const r = resumeCarousel(saved, ids, wat, T0 + 20_000);
    expect(r).toEqual({ finished: false, progress: { index: 2, phase: "respond", phaseStartedAt: T0 + 15_000, responses: { w1: "brave", w2: "help" }, draft: "" }, secondsLeft: 10 });
  });

  it("ends the test when all the time has gone", () => {
    expect(resumeCarousel(saved, ids, wat, T0 + 60_000)).toEqual({ finished: true, responses: { w1: "brave", w2: "help" } });
  });

  it("moves a TAT picture from viewing to writing", () => {
    const tat = { mode: "carousel" as const, stimulusSeconds: 30, responseSeconds: 240 };
    const r = resumeCarousel({ index: 0, phase: "view", phaseStartedAt: T0, responses: {}, draft: "" }, ["p1", "p2"], tat, T0 + 40_000);
    expect(r).toMatchObject({ finished: false, progress: { index: 0, phase: "respond", phaseStartedAt: T0 + 30_000 }, secondsLeft: 230 });
  });
});

describe("planResume (timed tests)", () => {
  const draft: TimedTestDraft = { v: 1, itemIds: "a,b", startedAt: T0, idempotencyKey: "k1", status: "running", index: 1, answers: { a: "x" } };

  it("resumes a budget test with the time left, not a fresh timer", () => {
    expect(planResume(draft, { mode: "budget", totalSeconds: 900 }, T0 + 300_000)).toEqual({ kind: "budget", secondsLeft: 600, index: 1, answers: { a: "x" } });
  });

  it("sends the answers if the time ran out while away", () => {
    expect(planResume(draft, { mode: "budget", totalSeconds: 900 }, T0 + 901_000)).toEqual({ kind: "submit", answers: { a: "x" } });
  });

  it("sends a finished-but-unsent test straight away", () => {
    expect(planResume({ ...draft, status: "finished" }, { mode: "budget", totalSeconds: 900 }, T0)).toEqual({ kind: "submit", answers: { a: "x" } });
  });

  it("ignores a draft for a different set of items", () => {
    expect(isTimedTestDraft(draft, "a,b")).toBe(true);
    expect(isTimedTestDraft(draft, "a,b,c")).toBe(false);
    expect(isTimedTestDraft({ ...draft, idempotencyKey: "" }, "a,b")).toBe(false);
  });

  it("counts answered items, including text typed for the current one", () => {
    expect(answeredCount({ ...draft, answers: { a: "x", b: " " } })).toBe(1);
    expect(answeredCount({ ...draft, carousel: { index: 1, phase: "respond", phaseStartedAt: T0, responses: { a: "x" }, draft: "y" } })).toBe(2);
  });
});

describe("resuming Lecturette and GPE", () => {
  const topic = { key: "lec-m-3", prompt: "Water conservation" };
  const lec: LecturetteDraft = { v: 1, key: "k", topic, phase: "prepare", phaseStartedAt: T0, notes: "n", recap: "", spoken: null };

  it("keeps the preparation clock running", () => {
    expect(resumeLecturette(lec, T0 + 60_000)).toEqual({ phase: "prepare", phaseStartedAt: T0, secondsLeft: 120, spoken: null });
  });

  it("moves to speaking, then to the recap at the hard stop", () => {
    expect(resumeLecturette(lec, T0 + 200_000)).toMatchObject({ phase: "speak", phaseStartedAt: T0 + 180_000, secondsLeft: 190 });
    expect(resumeLecturette(lec, T0 + 1_000_000)).toMatchObject({ phase: "recap", spoken: 210 });
  });

  it("locks a GPE plan when the writing time ran out while away", () => {
    const gpe: GpeDraft = { v: 1, key: "k", scenario: { key: "s1", title: "Flood", body: "..." } as GpeDraft["scenario"], phase: "write", phaseStartedAt: T0, plan: "1. Rescue" };
    expect(resumeGpe(gpe, T0 + 120_000)).toEqual({ phase: "write", phaseStartedAt: T0, secondsLeft: 480 });
    expect(resumeGpe(gpe, T0 + 700_000)).toMatchObject({ phase: "timeup", secondsLeft: null });
  });
});

describe("time announcements", () => {
  it("speaks only at 5 minutes, 1 minute, 10 seconds and the end", () => {
    expect(timeAnnouncement(1800, 1799)).toBeNull();
    expect(timeAnnouncement(1800, 300)).toBe("5 minutes left");
    expect(timeAnnouncement(1800, 200)).toBe("5 minutes left");
    expect(timeAnnouncement(1800, 60)).toBe("1 minute left");
    expect(timeAnnouncement(1800, 10)).toBe("10 seconds left");
    expect(timeAnnouncement(1800, 0)).toBe("Time's up.");
  });

  it("stays quiet on short clocks and when the end is announced elsewhere", () => {
    expect(timeAnnouncement(15, 9)).toBeNull();
    expect(timeAnnouncement(15, 0, false)).toBeNull();
  });

  it("renders a polite live region that is empty until a warning", () => {
    const { rerender } = render(<TimeAnnouncer secondsLeft={240} />);
    expect(screen.getByRole("status")).toHaveTextContent("");
    rerender(<TimeAnnouncer secondsLeft={60} />);
    expect(screen.getByRole("status")).toHaveTextContent("1 minute left");
  });
});

describe("leave-page guard", () => {
  const location = { origin: "http://localhost", pathname: "/student/practice/psychology/wat", search: "" };
  const click = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  const anchor = (href: string, attrs: Record<string, string> = {}) => {
    const a = document.createElement("a");
    a.setAttribute("href", href);
    for (const [k, v] of Object.entries(attrs)) a.setAttribute(k, v);
    return a;
  };

  it("asks before an in-app link such as the bottom tab bar", () => {
    expect(isInAppNavigation(anchor("/student"), click, location)).toBe(true);
  });

  it("leaves new tabs, other sites, hash links and modified clicks alone", () => {
    expect(isInAppNavigation(anchor("/student", { target: "_blank" }), click, location)).toBe(false);
    expect(isInAppNavigation(anchor("https://example.org/"), click, location)).toBe(false);
    expect(isInAppNavigation(anchor("#top"), click, location)).toBe(false);
    expect(isInAppNavigation(anchor("/student"), { ...click, ctrlKey: true }, location)).toBe(false);
  });
});
