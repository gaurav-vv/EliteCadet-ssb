"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { CarouselRunner, type CarouselProgress } from "@/components/practice/carousel-runner";
import { BudgetRunner } from "@/components/practice/budget-runner";
import { ResumeTestCard } from "@/components/practice/resume-test-card";
import { answeredCount, planResume, useTimedTestDraft } from "@/components/practice/timed-test-draft";
import { newIdempotencyKey } from "@/hooks/use-draft";
import { LEAVE_PAGE_MESSAGE, UNSENT_MESSAGE, useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { timingLabel, type TimingConfig } from "@/lib/practice/config";
import { submitAttemptAction } from "@/lib/actions/practice";
import type { PsychologyActivity } from "@/lib/practice/activities";
import type { PracticeItem, PsychologyTestType } from "@/types/practice";
import { safeAction } from "@/lib/utils/safe-action";

interface PracticeSessionProps {
  testType: PsychologyTestType;
  summary: PsychologyActivity;
  items: PracticeItem[];
  /** The bank's timer (a super admin may have changed it from the standard one). */
  timing: TimingConfig;
  /** The signed-in student's id, so a draft on a shared phone is theirs alone. */
  ownerId?: string;
}

type SessionPhase = "instructions" | "in_progress" | "submitting" | "submitted" | "error";

type RunStart =
  | { kind: "budget"; secondsLeft: number; index?: number; answers?: Record<string, string> }
  | { kind: "carousel"; startedAt: number; resume?: { progress: CarouselProgress; secondsLeft: number } };

export function PracticeSession({ testType, summary, items, timing, ownerId }: PracticeSessionProps) {
  const [phase, setPhase] = useState<SessionPhase>("instructions");
  const [responses, setResponses] = useState<Record<string, string> | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [run, setRun] = useState<RunStart | null>(null);
  const idempotencyKey = useRef<string>("");
  const itemIds = items.map((i) => i.id);
  const saved = useTimedTestDraft(testType, ownerId, itemIds);

  useLeavePageGuard(phase === "in_progress" || phase === "submitting" || phase === "error", phase === "in_progress" ? LEAVE_PAGE_MESSAGE : UNSENT_MESSAGE);

  async function handleDone(finalResponses: Record<string, string>, reason: "finished" | "time_up" = "finished") {
    saved.finish(finalResponses);
    setResponses(finalResponses);
    setTimeUp(reason === "time_up");
    setPhase("submitting");
    setErrorMessage(null);

    // Every item is sent (blank if unanswered), so the record shows the whole test.
    const result = await safeAction(submitAttemptAction(
      testType,
      "test",
      idempotencyKey.current,
      items.map((item) => ({ key: item.id, response: finalResponses[item.id] ?? "" })),
    ));

    if (!result.ok) {
      setPhase("error");
      setErrorMessage(result.error?.message ?? "We couldn't submit your practice. Please try again.");
      return;
    }

    saved.discard();
    setAttemptId(result.data?.id ?? null);
    setPhase("submitted");
  }

  function handleRetry() {
    if (responses) {
      void handleDone(responses, timeUp ? "time_up" : "finished");
    }
  }

  function start() {
    saved.discard();
    const startedAt = Date.now();
    idempotencyKey.current = newIdempotencyKey();
    saved.begin({ startedAt, idempotencyKey: idempotencyKey.current });
    setRun(timing.mode === "carousel" ? { kind: "carousel", startedAt } : { kind: "budget", secondsLeft: timing.totalSeconds });
    setPhase("in_progress");
  }

  function resume() {
    const draft = saved.draft;
    if (!draft) return;
    idempotencyKey.current = draft.idempotencyKey;
    saved.begin(draft);
    const plan = planResume(draft, timing.mode === "budget" ? { mode: "budget", totalSeconds: timing.totalSeconds } : { mode: "carousel", timing, itemIds }, Date.now());
    if (plan.kind === "submit") {
      void handleDone(plan.answers, draft.status === "finished" ? "finished" : "time_up");
      return;
    }
    setRun(plan.kind === "budget" ? { kind: "budget", secondsLeft: plan.secondsLeft, index: plan.index, answers: plan.answers } : { kind: "carousel", startedAt: plan.progress.phaseStartedAt, resume: plan });
    setPhase("in_progress");
  }

  const testName = summary.title.split(" —")[0];

  if (phase === "instructions") {
    const draft = saved.draft;
    return (
      <div className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-6 py-10">
        <div>
          <Link href="/student/practice/psychology" className="text-xs text-brand-accent hover:underline">
            ← Psychology
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-ink">{summary.title}</h1>
        </div>
        {draft && <ResumeTestCard status={draft.status} answered={answeredCount(draft)} total={items.length} onResume={resume} onDiscard={saved.discard} />}
        <div className="glass-regular flex flex-col gap-3 px-6 py-6">
          <p className="text-sm text-ink">{summary.description}</p>
          <ul className="flex flex-col gap-1 text-sm text-ink-secondary">
            <li>{items.length} items</li>
            <li>{timingLabel(timing)}</li>
            <li>The timer starts when you press Start and can&apos;t be paused, so read these instructions first.</li>
            <li>Your answers are kept on this device as you go. If the page reloads, you can pick up where you left off, but the timer keeps running.</li>
          </ul>
        </div>
        {!draft && <Button onClick={start}>Start {testName}</Button>}
      </div>
    );
  }

  if (phase === "in_progress" && run) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-10">
        {timing.mode === "carousel" && run.kind === "carousel" ? (
          <CarouselRunner
            items={items}
            timing={timing}
            onDone={handleDone}
            startedAt={run.startedAt}
            resume={run.resume}
            onProgress={(p) => saved.update({ index: p.index, answers: p.responses, carousel: p })}
          />
        ) : timing.mode === "budget" && run.kind === "budget" ? (
          <BudgetRunner
            items={items}
            totalSeconds={run.secondsLeft}
            fullSeconds={timing.totalSeconds}
            initial={run.index !== undefined && run.answers ? { index: run.index, responses: run.answers } : undefined}
            onProgress={(p) => saved.update({ index: p.index, answers: p.responses })}
            onDone={handleDone}
          />
        ) : null}
      </div>
    );
  }

  if (phase === "submitting") {
    return (
      <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
        <p role="status" className="text-sm text-ink-secondary">
          {timeUp ? "Time's up. Submitting your answers…" : "Submitting your answers…"}
        </p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-4 py-10">
        <ErrorState message={errorMessage ?? undefined} onRetry={handleRetry} />
        <p className="text-center text-xs text-ink-secondary">
          Your answers are still here and saved on this device. Retrying won&apos;t lose anything or create a duplicate submission.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 py-10 text-center">
      <div className="glass-regular flex flex-col items-center gap-3 px-8 py-10">
        <h1 className="text-xl font-semibold text-ink">Submitted</h1>
        <p className="text-sm text-ink-secondary">
          Your {testName} answers are saved. AI feedback on the patterns in them is being prepared and
          usually takes a minute; your mentor can see it too.
        </p>
        {attemptId && (
          <Button asChild size="sm">
            <Link href={`/student/practice/psychology/results/${attemptId}`}>See feedback</Link>
          </Button>
        )}
        <Button asChild size="sm" variant="outline">
          <Link href="/student/practice/psychology">Back to Psychology</Link>
        </Button>
      </div>
    </div>
  );
}
