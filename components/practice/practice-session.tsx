"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { StepCircle } from "@/components/ui/step-circle";
import { CarouselRunner, type CarouselProgress } from "@/components/practice/carousel-runner";
import { BudgetRunner } from "@/components/practice/budget-runner";
import { ProgressRule } from "@/components/practice/progress-rule";
import { ResumeTestCard } from "@/components/practice/resume-test-card";
import { answeredCount, planResume, useTimedTestDraft } from "@/components/practice/timed-test-draft";
import { dottedTitle, ITEM_NOUN, runRules, shortTitle } from "@/components/psychology/test-copy";
import { newIdempotencyKey } from "@/hooks/use-draft";
import { LEAVE_PAGE_MESSAGE, UNSENT_MESSAGE, useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { timingLabel, type TimingConfig } from "@/lib/practice/config";
import { submitAttemptAction } from "@/lib/actions/practice";
import { PSYCHOLOGY_ACTIVITIES, type PsychologyActivity } from "@/lib/practice/activities";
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

/** Where the student is in a running test, for the progress line beside it. */
interface RunPosition {
  index: number;
  answered: number;
}

const filled = (answers: Record<string, string>) => Object.values(answers).filter((a) => typeof a === "string" && a.trim()).length;

const BACK_HREF = "/student/practice/psychology";

export function PracticeSession({ testType, summary, items, timing, ownerId }: PracticeSessionProps) {
  const [phase, setPhase] = useState<SessionPhase>("instructions");
  const [responses, setResponses] = useState<Record<string, string> | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [timeUp, setTimeUp] = useState(false);
  const [run, setRun] = useState<RunStart | null>(null);
  const [position, setPosition] = useState<RunPosition>({ index: 0, answered: 0 });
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
    setPosition({ index: 0, answered: 0 });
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
    setPosition(
      plan.kind === "budget"
        ? { index: plan.index, answered: filled(plan.answers) }
        : { index: plan.progress.index, answered: filled(plan.progress.responses) + (plan.progress.draft.trim() ? 1 : 0) },
    );
    setRun(plan.kind === "budget" ? { kind: "budget", secondsLeft: plan.secondsLeft, index: plan.index, answers: plan.answers } : { kind: "carousel", startedAt: plan.progress.phaseStartedAt, resume: plan });
    setPhase("in_progress");
  }

  const testName = shortTitle(summary.title);
  const noun = ITEM_NOUN[testType];
  const testNumber = PSYCHOLOGY_ACTIVITIES.findIndex((a) => a.testType === testType) + 1;

  if (phase === "instructions") {
    const draft = saved.draft;
    const answered = draft ? answeredCount(draft) : 0;
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 pb-10 sm:gap-7">
        <Link href={BACK_HREF} className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          ← Psychology
        </Link>
        <header className="flex flex-col gap-2">
          <p className="eyebrow">
            Day 2 · Psychology{testNumber > 0 ? ` · Test ${testNumber} of ${PSYCHOLOGY_ACTIVITIES.length}` : ""}
          </p>
          <h1 className="text-[26px] leading-tight font-bold text-ink sm:text-[36px]">{dottedTitle(summary.title)}</h1>
        </header>
        {draft && (
          <div className="flex flex-col gap-2">
            <ResumeTestCard status={draft.status} answered={answered} total={items.length} onResume={resume} onDiscard={saved.discard} />
            {answered > 0 && (
              <p className="text-[13px] text-ink-secondary">
                Start again clears the {answered} saved {answered === 1 ? "answer" : "answers"} on this device.
              </p>
            )}
          </div>
        )}
        <section aria-labelledby="test-rules" className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:gap-2 sm:px-8 sm:pt-7 sm:pb-3">
          <p className="label-muted">Instructions</p>
          <h2 id="test-rules" className="text-[20px] font-bold text-ink sm:text-[22px]">
            {summary.description}
          </h2>
          <ul className="ruled flex flex-col text-[15px] leading-normal text-ink">
            <li className="flex justify-between gap-4 py-3">
              <span className="text-ink-secondary">{noun.many.charAt(0).toUpperCase() + noun.many.slice(1)}</span>
              <span className="font-semibold">{items.length}</span>
            </li>
            <li className="flex justify-between gap-4 py-3">
              <span className="text-ink-secondary">Time</span>
              <span className="text-right font-semibold">{timingLabel(timing)}</span>
            </li>
            <li className="py-3">The timer starts when you press Start and can&apos;t be paused, so read these instructions first.</li>
            <li className="py-3">Your answers are kept on this device as you go. If the page reloads, you can pick up where you left off, but the timer keeps running.</li>
          </ul>
        </section>
        {!draft && (
          <Button size="primary" className="w-full sm:w-fit" onClick={start}>
            Start {testName}
            <ArrowRight aria-hidden="true" />
          </Button>
        )}
      </div>
    );
  }

  if (phase === "in_progress" && run) {
    const total = items.length;
    return (
      <div className="flex flex-col gap-4 pb-10 sm:gap-8">
        <header className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3 sm:gap-6">
            <Link
              href={BACK_HREF}
              aria-label="Leave the test and go back to Psychology"
              className="flex size-11 shrink-0 items-center justify-center rounded-control border border-hairline text-ink"
            >
              <ChevronLeft aria-hidden="true" size={18} />
            </Link>
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="label-muted">Day 2 · Psychology · {testName}</p>
              <h1 className="text-[16px] leading-snug font-bold text-ink sm:text-[19px]">{dottedTitle(summary.title)}</h1>
            </div>
          </div>
          <ProgressRule value={total > 0 ? (position.index / total) * 100 : 0} size="sm" label={`${noun.one.charAt(0).toUpperCase() + noun.one.slice(1)} ${Math.min(position.index + 1, total)} of ${total}`} />
        </header>

        <div className="grid gap-4 sm:gap-8 lg:grid-cols-3 lg:items-start">
          <section aria-label={`${testName} in progress`} className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-6 sm:p-10 lg:col-span-2">
            {timing.mode === "carousel" && run.kind === "carousel" ? (
              <CarouselRunner
                items={items}
                timing={timing}
                noun={noun.one}
                onDone={handleDone}
                startedAt={run.startedAt}
                resume={run.resume}
                onProgress={(p) => {
                  saved.update({ index: p.index, answers: p.responses, carousel: p });
                  setPosition({ index: p.index, answered: filled(p.responses) + (p.draft.trim() ? 1 : 0) });
                }}
              />
            ) : timing.mode === "budget" && run.kind === "budget" ? (
              <BudgetRunner
                items={items}
                noun={noun.one}
                totalSeconds={run.secondsLeft}
                fullSeconds={timing.totalSeconds}
                initial={run.index !== undefined && run.answers ? { index: run.index, responses: run.answers } : undefined}
                onProgress={(p) => {
                  saved.update({ index: p.index, answers: p.responses });
                  setPosition({ index: p.index, answered: filled(p.responses) });
                }}
                onDone={handleDone}
              />
            ) : null}
            <p className="flex items-start gap-2.5 border-t border-(--rule) pt-5 text-[14px] leading-normal text-ink-secondary sm:text-[15px]">
              <Check aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-brand-accent" />
              <span>
                <strong className="font-semibold text-ink">Saved on this device.</strong>{" "}
                {timing.mode === "carousel" ? `The next ${noun.one} opens by itself when the timer ends.` : `You can go back to any ${noun.one} until the time runs out.`}
              </span>
            </p>
          </section>

          <aside aria-labelledby="test-how" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:gap-3 sm:p-7">
            <p className="label-muted">How {testName} runs</p>
            <h2 id="test-how" className="text-[19px] font-bold text-ink sm:text-[20px]">
              Keep writing, don&apos;t stop
            </h2>
            <ol className="ruled flex flex-col">
              {runRules(testType, total, timing).map((rule, i) => (
                <li key={rule} className="flex gap-3 py-3 text-[15px] leading-normal text-ink sm:gap-3.5 sm:py-3.5">
                  <StepCircle n={i + 1} size="sm" />
                  <span>{rule}</span>
                </li>
              ))}
            </ol>
            <div className="mb-3 flex items-center gap-3 border-t border-ink pt-3.5">
              <ProgressRule value={total > 0 ? (position.answered / total) * 100 : 0} label={`${position.answered} of ${total} written`} className="flex-1" />
              <span className="shrink-0 text-[14px] text-ink tabular-nums">
                {position.answered} of {total} written
              </span>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  if (phase === "submitting") {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col items-center justify-center gap-3 rounded-panel border border-hairline bg-white px-6 py-12 text-center">
        <p role="status" className="text-[15px] text-ink-secondary">
          {timeUp ? "Time's up. Submitting your answers…" : "Submitting your answers…"}
        </p>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 pb-10">
        <ErrorState message={errorMessage ?? undefined} onRetry={handleRetry} />
        <p className="text-center text-[13px] text-ink-secondary">
          Your answers are still here and saved on this device. Retrying won&apos;t lose anything or create a duplicate submission.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col pb-10">
      <section aria-labelledby="test-sent" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-5 py-8 sm:px-8">
        <p className="eyebrow">{testName} · Sent</p>
        <h1 id="test-sent" className="text-[26px] font-bold text-ink">
          Submitted
        </h1>
        <p className="text-[15px] leading-normal text-ink-secondary">
          Your {testName} answers are saved. AI-assisted feedback on the patterns in them is being prepared and usually takes a minute; your mentor can see it too.
        </p>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          {attemptId && (
            <Button asChild size="primary" className="no-underline">
              <Link href={`/student/practice/psychology/results/${attemptId}`}>
                See feedback
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          )}
          <Button asChild size="primary" variant="outline" className="no-underline">
            <Link href={BACK_HREF}>Back to Psychology</Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
