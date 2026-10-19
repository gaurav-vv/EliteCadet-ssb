"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { CarouselRunner } from "@/components/practice/carousel-runner";
import { BudgetRunner } from "@/components/practice/budget-runner";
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
}

type SessionPhase = "instructions" | "in_progress" | "submitting" | "submitted" | "error";

function useLeavePageGuard(active: boolean) {
  useEffect(() => {
    if (!active) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [active]);
}

export function PracticeSession({ testType, summary, items, timing }: PracticeSessionProps) {
  const [phase, setPhase] = useState<SessionPhase>("instructions");
  const [responses, setResponses] = useState<Record<string, string> | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [idempotencyKey] = useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
  );

  useLeavePageGuard(phase === "in_progress" || phase === "submitting");

  async function handleDone(finalResponses: Record<string, string>) {
    setResponses(finalResponses);
    setPhase("submitting");
    setErrorMessage(null);

    // Every item is sent (blank if unanswered), so the record shows the whole test.
    const result = await safeAction(submitAttemptAction(
      testType,
      "test",
      idempotencyKey,
      items.map((item) => ({ key: item.id, response: finalResponses[item.id] ?? "" })),
    ));

    if (!result.ok) {
      setPhase("error");
      setErrorMessage(result.error?.message ?? "We couldn't submit your practice. Please try again.");
      return;
    }

    setAttemptId(result.data?.id ?? null);
    setPhase("submitted");
  }

  function handleRetry() {
    if (responses) {
      void handleDone(responses);
    }
  }


  if (phase === "instructions") {
    return (
      <div className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-6 py-10">
        <div>
          <Link href="/student/practice/psychology" className="text-xs text-brand-accent hover:underline">
            ← Psychology
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-ink">{summary.title}</h1>
        </div>
        <div className="glass-regular flex flex-col gap-3 px-6 py-6">
          <p className="text-sm text-ink">{summary.description}</p>
          <ul className="flex flex-col gap-1 text-sm text-ink-secondary">
            <li>{items.length} items</li>
            <li>{timingLabel(timing)}</li>
            <li>Once started, the timer runs automatically — read the instructions fully before you begin.</li>
            <li>Leaving mid-activity will prompt a warning; your progress up to that point is not saved.</li>
          </ul>
        </div>
        <Button onClick={() => setPhase("in_progress")}>Start {summary.title.split(" —")[0]}</Button>
      </div>
    );
  }

  if (phase === "in_progress") {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-10">
        {timing.mode === "carousel" ? (
          <CarouselRunner items={items} timing={timing} onDone={handleDone} />
        ) : (
          <BudgetRunner items={items} totalSeconds={timing.totalSeconds} onDone={handleDone} />
        )}
      </div>
    );
  }

  if (phase === "submitting") {
    return (
      <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-3 py-10 text-center">
        <p className="text-sm text-ink-secondary">Submitting your responses…</p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-4 py-10">
        <ErrorState message={errorMessage ?? undefined} onRetry={handleRetry} />
        <p className="text-center text-xs text-ink-secondary">
          Your responses are still here — retrying won&apos;t lose anything or create a duplicate submission.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 py-10 text-center">
      <div className="glass-regular flex flex-col items-center gap-3 px-8 py-10">
        <h1 className="text-xl font-semibold text-ink">Submitted</h1>
        <p className="text-sm text-ink-secondary">
          Your {summary.title.split(" —")[0]} answers are saved. AI feedback on the patterns in them is being prepared and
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
