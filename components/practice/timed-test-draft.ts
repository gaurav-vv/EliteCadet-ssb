"use client";

import { useCallback, useRef } from "react";
import { draftKey, secondsLeftFrom, useDraftWriter, useStoredDraft } from "@/hooks/use-draft";
import { resumeCarousel, type CarouselProgress } from "@/components/practice/carousel-runner";
import type { CarouselTiming } from "@/lib/practice/config";

// The device draft of a timed test (audit item 4): what was answered, when
// the clock started and the submission key, so a reload resumes the same
// run with the time still running and never files a second attempt.

export interface TimedTestDraft {
  v: 1;
  /** The test's item ids, comma-joined: a draft for a changed bank is ignored. */
  itemIds: string;
  startedAt: number;
  idempotencyKey: string;
  /** "finished": time ran out or the student finished, but the answers weren't confirmed as sent. */
  status: "running" | "finished";
  index: number;
  answers: Record<string, string>;
  carousel?: CarouselProgress;
}

export function isTimedTestDraft(value: unknown, itemIds: string): value is TimedTestDraft {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Partial<TimedTestDraft>;
  return (
    d.v === 1 &&
    d.itemIds === itemIds &&
    typeof d.startedAt === "number" &&
    typeof d.idempotencyKey === "string" &&
    d.idempotencyKey.length > 0 &&
    (d.status === "running" || d.status === "finished") &&
    typeof d.index === "number" &&
    typeof d.answers === "object" &&
    d.answers !== null
  );
}

export function answeredCount(draft: TimedTestDraft): number {
  const answers = draft.carousel ? { ...draft.answers, ...draft.carousel.responses } : draft.answers;
  const typed = Object.values(answers).filter((a) => typeof a === "string" && a.trim()).length;
  return typed + (draft.carousel?.draft.trim() ? 1 : 0);
}

export type ResumePlan =
  | { kind: "submit"; answers: Record<string, string> }
  | { kind: "budget"; secondsLeft: number; index: number; answers: Record<string, string> }
  | { kind: "carousel"; progress: CarouselProgress; secondsLeft: number };

/** What to do with a saved draft at time `now`: carry on with the time left, or send it if time is up. */
export function planResume(draft: TimedTestDraft, test: { mode: "budget"; totalSeconds: number } | { mode: "carousel"; timing: CarouselTiming; itemIds: string[] }, now: number): ResumePlan {
  if (draft.status === "finished") return { kind: "submit", answers: draft.answers };
  if (test.mode === "budget") {
    const secondsLeft = secondsLeftFrom(draft.startedAt, test.totalSeconds, now);
    return secondsLeft > 0 ? { kind: "budget", secondsLeft, index: draft.index, answers: draft.answers } : { kind: "submit", answers: draft.answers };
  }
  const saved: CarouselProgress = draft.carousel ?? { index: 0, phase: test.timing.stimulusSeconds ? "view" : "respond", phaseStartedAt: draft.startedAt, responses: draft.answers, draft: "" };
  const result = resumeCarousel(saved, test.itemIds, test.timing, now);
  return result.finished ? { kind: "submit", answers: result.responses } : { kind: "carousel", progress: result.progress, secondsLeft: result.secondsLeft };
}

/**
 * Reads and writes one timed test's draft. With `ownerId` (the signed-in
 * user's id, from the server page) the draft lives in localStorage under a
 * key that includes it; without, in this tab's sessionStorage only.
 */
export function useTimedTestDraft(testName: string, ownerId: string | undefined, itemIds: string[]) {
  const key = draftKey("test", testName, ownerId);
  const storage = ownerId ? "local" : "session";
  const joined = itemIds.join(",");
  const { ready, draft } = useStoredDraft<TimedTestDraft>(key, storage, (v): v is TimedTestDraft => isTimedTestDraft(v, joined));
  const { save, flush, clear } = useDraftWriter<TimedTestDraft>(key, storage);
  const current = useRef<TimedTestDraft | null>(null);

  const begin = useCallback(
    (seed: Pick<TimedTestDraft, "startedAt" | "idempotencyKey"> & Partial<Pick<TimedTestDraft, "index" | "answers" | "carousel">>) => {
      current.current = { v: 1, itemIds: joined, status: "running", index: 0, answers: {}, ...seed };
      save(current.current);
      flush();
    },
    [joined, save, flush],
  );

  const update = useCallback(
    (patch: Partial<Pick<TimedTestDraft, "index" | "answers" | "carousel">>) => {
      if (!current.current) return;
      current.current = { ...current.current, ...patch };
      save(current.current);
    },
    [save],
  );

  const finish = useCallback(
    (answers: Record<string, string>) => {
      if (!current.current) return;
      current.current = { ...current.current, status: "finished", answers, carousel: undefined };
      save(current.current);
      flush();
    },
    [save, flush],
  );

  const discard = useCallback(() => {
    current.current = null;
    clear();
  }, [clear]);

  return { ready, draft, begin, update, finish, discard };
}
