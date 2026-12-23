"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { CarouselRunner, resumeCarousel, type CarouselProgress } from "@/components/practice/carousel-runner";
import { ResumeTestCard } from "@/components/practice/resume-test-card";
import { draftKey, newIdempotencyKey, useDraftWriter, useStoredDraft } from "@/hooks/use-draft";
import { LEAVE_PAGE_MESSAGE, UNSENT_MESSAGE, useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { QuestionGuidance } from "@/components/practice/question-guidance";
import { SelfReviewChecklist } from "@/components/practice/self-review-checklist";
import { MOCK_SESSIONS } from "@/lib/practice/config";
import { pickMockQuestions } from "@/lib/practice/mock-questions";
import { buildPiqQuestions } from "@/lib/practice/piq-questions";
import { readPiq } from "@/lib/student/piq-storage";
import { saveMockReviewAction, submitAttemptAction } from "@/lib/actions/practice";
import type { MockAttemptRecord } from "@/types/practice";
import type { GuidedPracticeItem } from "@/types/ssb-journey";
import { safeAction } from "@/lib/utils/safe-action";

export type MockKind = "interview" | "conference";

interface MockSessionProps {
  kind: MockKind;
  /** The practice bank (0014) the general questions come from. */
  slug: string;
  /** The student's latest saved run, read on the server. */
  initialLast: MockAttemptRecord | null;
  title: string;
  intro: string;
  tips: string[];
  questions: GuidedPracticeItem[];
  selfReview: string[];
  backHref: string;
  backLabel: string;
}

type Phase = "instructions" | "running" | "review";

/** A run in progress, kept in this tab so a reload can pick it up (audit item 4). */
interface MockDraft {
  v: 1;
  runKey: string;
  questions: GuidedPracticeItem[];
  progress: CarouselProgress;
}

function isMockDraft(value: unknown): value is MockDraft {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Partial<MockDraft>;
  return d.v === 1 && typeof d.runKey === "string" && Array.isArray(d.questions) && d.questions.length > 0 && typeof d.progress === "object" && d.progress !== null;
}

// Timed mock interview / conference (specs.md §6.4b): one question at a time
// on the shared CarouselRunner, then a review screen. Each run and its
// self-review ticks are saved to the student's account (0014); a failed save
// keeps the answers on screen with a retry.
export function MockSession({ kind, slug, initialLast, title, intro, tips, questions, selfReview, backHref, backLabel }: MockSessionProps) {
  const config = MOCK_SESSIONS[kind];
  const [phase, setPhase] = useState<Phase>("instructions");
  const [runQuestions, setRunQuestions] = useState<GuidedPracticeItem[]>([]);
  const [attempt, setAttempt] = useState<MockAttemptRecord | null>(null);
  const [lastAttempt, setLastAttempt] = useState<MockAttemptRecord | null>(initialLast);
  const [runKey, setRunKey] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [resumeAt, setResumeAt] = useState<{ progress: CarouselProgress; secondsLeft: number } | undefined>(undefined);
  const [startedAt, setStartedAt] = useState(0);
  const key = draftKey("mock", kind, slug);
  const stored = useStoredDraft<MockDraft>(key, "session", isMockDraft);
  const writer = useDraftWriter<MockDraft>(key, "session");
  const runRef = useRef<{ runKey: string; questions: GuidedPracticeItem[] } | null>(null);
  const timing = { mode: "carousel" as const, responseSeconds: config.secondsPerQuestion };

  // Until a run is saved to the account, leaving would lose it.
  const unsaved = phase === "running" || (phase === "review" && attempt !== null && !attempt.id && runKey !== "");
  useLeavePageGuard(unsaved, phase === "running" ? LEAVE_PAGE_MESSAGE : UNSENT_MESSAGE);

  function begin(run: { runKey: string; questions: GuidedPracticeItem[] }, progress: CarouselProgress) {
    runRef.current = run;
    writer.save({ v: 1, ...run, progress });
    writer.flush();
  }

  function start() {
    const piq = kind === "interview" ? buildPiqQuestions(readPiq() ?? {}) : [];
    const picked = pickMockQuestions(config, questions, piq);
    const run = { runKey: newIdempotencyKey(), questions: picked };
    const now = Date.now();
    begin(run, { index: 0, phase: "respond", phaseStartedAt: now, responses: {}, draft: "" });
    setRunQuestions(picked);
    setRunKey(run.runKey);
    setStartedAt(now);
    setResumeAt(undefined);
    setSaveError(null);
    setPhase("running");
  }

  function resume() {
    const draft = stored.draft;
    if (!draft) return;
    const run = { runKey: draft.runKey, questions: draft.questions };
    begin(run, draft.progress);
    setRunQuestions(draft.questions);
    setRunKey(draft.runKey);
    setSaveError(null);
    const next = resumeCarousel(draft.progress, draft.questions.map((q) => q.id), timing, Date.now());
    if (next.finished) {
      finishRun(draft.questions, draft.runKey, next.responses);
      return;
    }
    setStartedAt(next.progress.phaseStartedAt);
    setResumeAt(next);
    setPhase("running");
  }

  function recordProgress(progress: CarouselProgress) {
    if (runRef.current) writer.save({ v: 1, ...runRef.current, progress });
  }

  async function save(run: MockAttemptRecord & { runKey: string }) {
    setSaving(true);
    const bankIds = new Set(questions.map((q) => q.id));
    const result = await safeAction(submitAttemptAction(
      slug,
      "mock",
      run.runKey,
      run.questions.map((q) => (bankIds.has(q.id) ? { key: q.id, response: run.answers[q.id] ?? "" } : { prompt: q.prompt, response: run.answers[q.id] ?? "" })),
    ));
    setSaving(false);
    if (!result.ok || !result.data) {
      setSaveError(result.error?.message ?? "We couldn't save this run. Your answers are still here.");
      return;
    }
    const { runKey: _sentKey, ...record } = run;
    void _sentKey;
    const saved = { ...record, id: result.data.id, completedAt: result.data.submittedAt };
    writer.clear();
    runRef.current = null;
    setSaveError(null);
    setAttempt(saved);
    setLastAttempt(saved);
  }

  function finishRun(runQs: GuidedPracticeItem[], key: string, answers: Record<string, string>) {
    const run: MockAttemptRecord = { id: "", completedAt: new Date().toISOString(), questions: runQs, answers, selfReview: {} };
    setAttempt(run);
    setPhase("review");
    void save({ ...run, runKey: key });
  }

  function finish(answers: Record<string, string>) {
    finishRun(runQuestions, runKey, answers);
  }

  function updateSelfReview(questionId: string, checked: string[]) {
    if (!attempt) return;
    const next = { ...attempt, selfReview: { ...attempt.selfReview, [questionId]: checked } };
    setAttempt(next);
    setLastAttempt(next);
    if (next.id) void saveMockReviewAction(next.id, next.selfReview);
  }

  if (phase === "running") {
    return (
      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center py-10">
        <CarouselRunner
          items={runQuestions}
          timing={timing}
          onDone={finish}
          allowEarlyAdvance
          startedAt={startedAt}
          resume={resumeAt}
          onProgress={recordProgress}
        />
      </div>
    );
  }

  if (phase === "review" && attempt) {
    const answered = attempt.questions.filter((q) => attempt.answers[q.id]?.trim()).length;
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 pb-10">
        <Link href={backHref} className="text-xs text-brand-accent hover:underline">
          ← {backLabel}
        </Link>
        <div>
          <h1 className="text-[28px] font-bold text-ink">{title}: review</h1>
          <p className="text-[14px] text-ink-secondary">
            You answered {answered} of {attempt.questions.length} questions. Read each answer against its guidance and
            tick your self-review. {attempt.id ? "Saved to your account; your mentor can read it." : saving ? "Saving…" : ""}
          </p>
        </div>
        {saveError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-danger-text">
            <span>{saveError}</span>
            <Button type="button" variant="outline" size="sm" disabled={saving} onClick={() => void save({ ...attempt, runKey })} className="min-h-11">
              Retry save
            </Button>
          </div>
        )}
        <ol className="flex flex-col gap-4">
          {attempt.questions.map((q, i) => {
            const answer = attempt.answers[q.id]?.trim();
            return (
              <li key={q.id} className="glass-regular flex flex-col gap-3 px-6 py-5">
                <h2 className="text-[15px] font-semibold text-ink">
                  {i + 1}. {q.prompt}
                </h2>
                {answer ? (
                  <p className="text-sm whitespace-pre-wrap text-ink">{answer}</p>
                ) : (
                  <p className="text-sm text-ink-secondary italic">No answer</p>
                )}
                {q.guidance && <QuestionGuidance guidance={q.guidance} />}
                {selfReview.length > 0 && (
                  <SelfReviewChecklist
                    items={selfReview}
                    checked={attempt.selfReview[q.id] ?? []}
                    onChange={(checked) => updateSelfReview(q.id, checked)}
                  />
                )}
              </li>
            );
          })}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => setPhase("instructions")}>
            Try another {title.toLowerCase()}
          </Button>
          <Button asChild variant="outline">
            <Link href={backHref}>Back to {backLabel}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const questionCount = Math.min(config.questionCount, questions.length);
  const minutes = Math.round((config.secondsPerQuestion / 60) * 10) / 10;

  const draft = stored.draft;
  return (
    <div className="mx-auto flex max-w-xl flex-1 flex-col justify-center gap-6 py-10">
      <div>
        <Link href={backHref} className="text-xs text-brand-accent hover:underline">
          ← {backLabel}
        </Link>
        <h1 className="mt-1 text-[28px] font-bold text-ink">{title}</h1>
      </div>
      {draft && (
        <ResumeTestCard
          status="running"
          answered={Object.values({ ...draft.progress.responses, [draft.questions[draft.progress.index]?.id ?? ""]: draft.progress.draft }).filter((a) => a?.trim()).length}
          total={draft.questions.length}
          noun={title.toLowerCase()}
          onResume={resume}
          onDiscard={writer.clear}
        />
      )}
      <div className="glass-regular flex flex-col gap-3 px-6 py-6">
        <p className="text-sm text-ink">{intro}</p>
        <ul className="flex flex-col gap-1.5 text-sm text-ink-secondary">
          <li>
            {questionCount} questions, {minutes} {minutes === 1 ? "minute" : "minutes"} each. This is practice pacing, not
            an official SSB timing.
          </li>
          <li>Press Next question when you&apos;re done, or the next one opens when the timer runs out.</li>
          <li>If the page reloads, you can pick up where you left off in this tab. The timer keeps running.</li>
          {kind === "interview" && (
            <li>
              Up to {config.maxPiqQuestions} questions come from{" "}
              <Link href="/student/practice/interview/piq" className="text-brand-accent hover:underline">
                your PIQ
              </Link>
              , if you&apos;ve filled it in.
            </li>
          )}
          {tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>
      <div className="flex flex-wrap gap-2">
        {!draft && (
          <Button type="button" onClick={start}>
            Start {title.toLowerCase()}
          </Button>
        )}
        {lastAttempt && (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setAttempt(lastAttempt);
              setPhase("review");
            }}
          >
            Review last attempt
          </Button>
        )}
      </div>
    </div>
  );
}
