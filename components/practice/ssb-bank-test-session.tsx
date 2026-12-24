"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { StepCircle } from "@/components/ui/step-circle";
import { CarouselRunner, type CarouselProgress } from "@/components/practice/carousel-runner";
import { McqTestRunner } from "@/components/practice/mcq-test-runner";
import { ResumeTestCard } from "@/components/practice/resume-test-card";
import { answeredCount, planResume, useTimedTestDraft } from "@/components/practice/timed-test-draft";
import { newIdempotencyKey } from "@/hooks/use-draft";
import { LEAVE_PAGE_MESSAGE, UNSENT_MESSAGE, useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { submitAttemptAction } from "@/lib/actions/practice";
import { timingLabel, type CarouselTiming } from "@/lib/practice/config";
import type { McqItem, SsbBankItemKind } from "@/types/ssb-journey";
import type { PracticeItem } from "@/types/practice";
import { safeAction } from "@/lib/utils/safe-action";

interface SsbBankTestSessionProps {
  /** The practice bank (0014) this test's items come from. */
  slug: string;
  title: string;
  description: string;
  context?: string;
  backHref: string;
  backLabel: string;
  itemKind: SsbBankItemKind;
  mcqItems?: McqItem[];
  responseItems?: PracticeItem[];
  carouselTiming?: CarouselTiming;
  /** The signed-in student's id, so a draft on a shared phone is theirs alone. */
  ownerId?: string;
}

type SessionPhase = "instructions" | "in_progress" | "submitting" | "submitted" | "error";

type RunStart =
  | { kind: "mcq"; secondsLeft: number; index?: number; answers?: Record<string, string> }
  | { kind: "carousel"; startedAt: number; resume?: { progress: CarouselProgress; secondsLeft: number } };

const SECONDS_PER_MCQ = 45;
const DEFAULT_CAROUSEL: CarouselTiming = { mode: "carousel", responseSeconds: 240 };

// The generic test-mode counterpart to components/practice/practice-session.tsx
// for bank modules that have no existing dedicated route to link out to
// (OIR/OIR Non-verbal Test — mcq; PPDT — response). Response-kind Day 2 tests
// (WAT/TAT/SRT/SDT) already have that dedicated flow and link there via
// `href` instead of using this component.
export function SsbBankTestSession({
  slug,
  title,
  description,
  context,
  backHref,
  backLabel,
  itemKind,
  mcqItems,
  responseItems,
  carouselTiming,
  ownerId,
}: SsbBankTestSessionProps) {
  const [phase, setPhase] = useState<SessionPhase>("instructions");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastAnswers, setLastAnswers] = useState<Record<string, string> | null>(null);
  const [score, setScore] = useState<{ correct: number; total: number } | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [run, setRun] = useState<RunStart | null>(null);
  const idempotencyKey = useRef<string>("");

  const items = mcqItems ?? responseItems ?? [];
  const itemCount = items.length;
  const itemIds = items.map((i) => i.id);
  const mcqSeconds = Math.max(itemCount, 1) * SECONDS_PER_MCQ;
  const timing = carouselTiming ?? DEFAULT_CAROUSEL;
  const saved = useTimedTestDraft(slug, ownerId, itemIds);

  useLeavePageGuard(phase === "in_progress" || phase === "submitting" || phase === "error", phase === "in_progress" ? LEAVE_PAGE_MESSAGE : UNSENT_MESSAGE);

  async function handleDone(answers: Record<string, string>, reason: "finished" | "time_up" = "finished") {
    saved.finish(answers);
    setLastAnswers(answers);
    setTimeUp(reason === "time_up");
    setPhase("submitting");
    setErrorMessage(null);

    // Every item is sent; MCQ is scored on the server, never in the browser.
    const result = await safeAction(submitAttemptAction(
      slug,
      "test",
      idempotencyKey.current,
      items.map((item) => (itemKind === "mcq" ? { key: item.id, ...(answers[item.id] ? { optionId: answers[item.id] } : {}) } : { key: item.id, response: answers[item.id] ?? "" })),
    ));
    if (!result.ok || !result.data) {
      setPhase("error");
      setErrorMessage(result.error?.message ?? "We couldn't submit your test. Please try again.");
      return;
    }
    saved.discard();
    if (result.data.correct !== null) setScore({ correct: result.data.correct, total: result.data.total });
    setPhase("submitted");
  }

  function handleRetry() {
    if (lastAnswers) void handleDone(lastAnswers, timeUp ? "time_up" : "finished");
  }

  function start() {
    saved.discard();
    const startedAt = Date.now();
    idempotencyKey.current = newIdempotencyKey();
    saved.begin({ startedAt, idempotencyKey: idempotencyKey.current });
    setRun(itemKind === "mcq" ? { kind: "mcq", secondsLeft: mcqSeconds } : { kind: "carousel", startedAt });
    setPhase("in_progress");
  }

  function resume() {
    const draft = saved.draft;
    if (!draft) return;
    idempotencyKey.current = draft.idempotencyKey;
    saved.begin(draft);
    const plan = planResume(draft, itemKind === "mcq" ? { mode: "budget", totalSeconds: mcqSeconds } : { mode: "carousel", timing, itemIds }, Date.now());
    if (plan.kind === "submit") {
      void handleDone(plan.answers, draft.status === "finished" ? "finished" : "time_up");
      return;
    }
    setRun(plan.kind === "budget" ? { kind: "mcq", secondsLeft: plan.secondsLeft, index: plan.index, answers: plan.answers } : { kind: "carousel", startedAt: plan.progress.phaseStartedAt, resume: plan });
    setPhase("in_progress");
  }

  if (phase === "instructions") {
    const draft = saved.draft;
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 pb-10">
        <div className="flex flex-col gap-2.5">
          <Link href={backHref} className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline">
            ← {backLabel}
          </Link>
          <p className="eyebrow">Timed test · {backLabel}</p>
          <h1 className="text-[26px] leading-tight font-bold text-ink sm:text-[36px]">{title}</h1>
          <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">{description}</p>
        </div>
        {draft && <ResumeTestCard status={draft.status} answered={answeredCount(draft)} total={itemCount} onResume={resume} onDiscard={saved.discard} />}
        <section aria-labelledby="test-before" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
          <p className="label-muted">Before you start</p>
          <h2 id="test-before" className="text-[21px] font-bold text-ink sm:text-[24px]">
            How this test works
          </h2>
          {context && <p className="text-[15px] leading-relaxed text-ink-secondary">{context}</p>}
          <ol className="ruled flex flex-col">
            {[
              `${itemCount} ${itemCount === 1 ? "item" : "items"}`,
              itemKind === "mcq" ? timingLabel({ mode: "budget", totalSeconds: mcqSeconds }) : timingLabel(timing),
              "The timer starts when you press Start and can't be paused, so read these instructions first.",
              "Your answers are kept on this device as you go. If the page reloads, you can pick up where you left off, but the timer keeps running.",
            ].map((line, i) => (
              <li key={i} className="flex gap-3.5 py-3 text-[15px] leading-normal text-ink">
                <StepCircle n={i + 1} size="sm" />
                <span>{line}</span>
              </li>
            ))}
          </ol>
        </section>
        {!draft && (
          <Button onClick={start} size="primary" className="w-full sm:w-fit">
            Start {title}
          </Button>
        )}
      </div>
    );
  }

  if (phase === "in_progress" && run) {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-10">
        {run.kind === "mcq" ? (
          <McqTestRunner
            items={mcqItems ?? []}
            totalSeconds={run.secondsLeft}
            fullSeconds={mcqSeconds}
            initial={run.index !== undefined && run.answers ? { index: run.index, answers: run.answers } : undefined}
            onProgress={(p) => saved.update({ index: p.index, answers: p.answers })}
            onDone={handleDone}
          />
        ) : (
          <CarouselRunner
            items={responseItems ?? []}
            timing={timing}
            onDone={handleDone}
            startedAt={run.startedAt}
            resume={run.resume}
            onProgress={(p) => saved.update({ index: p.index, answers: p.responses, carousel: p })}
          />
        )}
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
        <h1 className="text-[26px] font-bold text-ink">Submitted</h1>
        {score && (
          <p className="text-[28px] font-bold text-ink">
            {score.correct} / {score.total}
            <span className="sr-only"> correct</span>
          </p>
        )}
        <p className="text-sm text-ink-secondary">
          {score ? `You got ${score.correct} of ${score.total} right. ` : ""}Your {title} responses are saved to your account, and your
          mentor can see them.
        </p>
        <Button asChild size="primary" className="no-underline">
          <Link href={backHref}>Back to {backLabel}</Link>
        </Button>
      </div>
    </div>
  );
}
