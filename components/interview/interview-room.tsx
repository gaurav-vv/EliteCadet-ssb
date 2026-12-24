"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { TimeAnnouncer } from "@/components/ui/time-announcer";
import { draftKey, secondsLeftFrom, useDraftWriter, useStoredDraft } from "@/hooks/use-draft";
import { useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, Clock, Hourglass } from "lucide-react";
import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useCountdown } from "@/hooks/use-countdown";
import { answerTurnAction, skipWaitAction } from "@/lib/actions/interview";
import type { FollowUpType, InterviewTurn, InterviewView } from "@/types/interview";
import { safeAction } from "@/lib/utils/safe-action";
import { StepCircle } from "@/components/ui/step-circle";
import "@/styles/t123-gto-interview.css";

const FOLLOW_UP: Record<FollowUpType, string> = {
  clarification: "Follow-up: asks you to make your last answer clearer",
  evidence: "Follow-up: asks for a real example",
  depth: "Follow-up: goes deeper into your last answer",
  consistency: "Follow-up: checks this fits what you said earlier",
  reflection: "Follow-up: asks what you learned",
};
const MOCK_SECONDS = 120;
const SKIP_AFTER_MS = 45_000;

function Timer({ seconds, onExpire }: { seconds: number; onExpire: () => void }) {
  const left = useCountdown(seconds, onExpire);
  return (
    <span className="inline-flex min-h-11 items-center gap-1.5 rounded-control border border-ink px-3 text-[15px] text-ink">
      <Clock aria-hidden="true" size={16} />
      <span aria-live="off" className="font-[family-name:var(--font-label)] font-medium tabular-nums">
        {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")} left
      </span>
      <TimeAnnouncer secondsLeft={left} totalSeconds={MOCK_SECONDS} />
    </span>
  );
}

/** The answer being typed, kept on this device until it is sent (audit item 4). */
interface TurnDraft {
  v: 1;
  text: string;
  /** Mock mode: when this question's clock started (ms), so a reload doesn't restart it. */
  startedAt: number;
}

function isTurnDraft(value: unknown): value is TurnDraft {
  return typeof value === "object" && value !== null && (value as TurnDraft).v === 1 && typeof (value as TurnDraft).text === "string" && typeof (value as TurnDraft).startedAt === "number";
}

function Answering({ view, turn }: { view: InterviewView; turn: InterviewTurn }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  // Set once the device draft has been read: the text to restore and the clock's start.
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [timerSeconds, setTimerSeconds] = useState(MOCK_SECONDS);
  const fieldId = useId();
  // The session id is the student's own, so this key never shows one student's draft to another.
  const key = draftKey("interview", view.id, turn.id);
  const stored = useStoredDraft<TurnDraft>(key, "local", isTurnDraft);
  const writer = useDraftWriter<TurnDraft>(key, "local");
  const isMock = view.mode === "mock";

  useLeavePageGuard(isMock && !sent);

  useEffect(() => {
    if (!stored.ready || startedAt !== null) return;
    const now = Date.now();
    const start = stored.draft?.startedAt ?? now;
    /* eslint-disable react-hooks/set-state-in-effect -- one-time restore from device storage, not derived state */
    if (stored.draft) setText(stored.draft.text);
    setTimerSeconds(secondsLeftFrom(start, MOCK_SECONDS, now));
    setStartedAt(start);
    /* eslint-enable react-hooks/set-state-in-effect */
    if (!stored.draft) writer.save({ v: 1, text: "", startedAt: start });
  }, [stored.ready, stored.draft, startedAt, writer]);

  function change(value: string) {
    setText(value);
    writer.save({ v: 1, text: value, startedAt: startedAt ?? Date.now() });
  }

  async function submit(answer: string) {
    if (pending) return;
    setPending(true);
    setError(null);
    writer.flush();
    const result = await safeAction(answerTurnAction(view.id, turn.id, answer));
    setPending(false);
    if (result.ok) {
      setSent(true);
      writer.clear();
      router.refresh();
    } else setError(result.error?.message ?? "We couldn't save your answer. It's still here — please try again.");
  }

  const showWhy = view.mode === "guided" && turn.followUpType;
  return (
    <section aria-labelledby="current-question" className="gi-current flex flex-col gap-3.5 px-4 py-5 sm:gap-[18px] sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="eyebrow">
          Question {turn.seq} of {view.maxQuestions}
        </p>
        {isMock && startedAt !== null && <Timer key={turn.id} seconds={timerSeconds} onExpire={() => void submit(text)} />}
      </div>
      <h2 id="current-question" className="text-[21px] leading-[1.4] font-bold text-ink sm:text-[26px]">
        {turn.question}
      </h2>
      {showWhy && <p className="label-muted">{FOLLOW_UP[turn.followUpType!]}</p>}
      <div className="flex flex-col gap-2">
        <label htmlFor={fieldId} className="text-[15px] font-semibold text-ink">
          Your answer
        </label>
        <Textarea id={fieldId} value={text} onChange={(e) => change(e.target.value)} maxLength={3000} className="gi-input min-h-32 px-3.5 py-3 text-[16px] leading-normal md:text-[16px]" placeholder="Type your answer…" />
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
        <Button type="button" size="primary" onClick={() => void submit(text)} disabled={pending || (view.mode !== "mock" && !text.trim())} className="w-full sm:w-fit">
          {pending ? "Saving…" : turn.seq === view.maxQuestions ? "Finish interview" : "Answer"}
        </Button>
        <span className="flex justify-between gap-3 text-[13px] text-ink-secondary sm:flex-1 sm:text-[14px]">
          <span className="sm:order-2 sm:flex-1 sm:text-right">Kept on this device until you send it.</span>
          <span className="sm:order-1">{text.length} / 3000</span>
        </span>
      </div>
    </section>
  );
}

function Waiting({ view }: { view: InterviewView }) {
  const router = useRouter();
  const [canSkip, setCanSkip] = useState(false);
  const [pending, setPending] = useState(false);
  // After a while, offer to continue with a question from the bank instead.
  useEffect(() => {
    const waited = view.waitingSince ? Date.now() - Date.parse(view.waitingSince) : 0;
    const id = setTimeout(() => setCanSkip(true), Math.max(0, SKIP_AFTER_MS - waited));
    return () => clearTimeout(id);
  }, [view.waitingSince]);

  async function skip() {
    setPending(true);
    await safeAction(skipWaitAction(view.id));
    setPending(false);
    router.refresh();
  }
  return (
    <div role="status" className="flex flex-col items-stretch gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:items-start sm:gap-3.5 sm:p-8">
      <PendingRefresh active intervalMs={2500} />
      <p className="flex items-center gap-2.5 text-[17px] font-semibold text-ink sm:text-[18px]">
        <Hourglass aria-hidden="true" size={20} className="shrink-0" />
        The interviewer is reading your answer
      </p>
      <p className="text-[15px] leading-normal text-ink-secondary">Your answer is saved. The next question is being prepared from what you wrote.</p>
      {canSkip && (
        <>
          <p className="text-[15px] leading-normal text-ink-secondary">Taking too long? Carry on with a question from the question bank instead.</p>
          <Button type="button" size="primary" variant="outline" onClick={skip} disabled={pending}>
            Skip to the next question
          </Button>
        </>
      )}
    </div>
  );
}

/** The answered questions, one ruled row each. `title` adds the panel's small heading. */
/** `bare`: just the rows, for use inside another panel. */
export function Transcript({ turns, showReasons, title, bare = false }: { turns: InterviewTurn[]; showReasons: boolean; title?: string; bare?: boolean }) {
  const headingId = useId();
  const done = turns.filter((t) => t.answeredAt);
  if (done.length === 0) return null;
  const list = (
    <ol className="ruled flex flex-col" aria-label={title ? undefined : "Interview so far"}>
      {done.map((t) => (
        <li key={t.id} className="flex flex-col gap-1.5 py-4">
          <p className="text-[15px] leading-snug font-semibold text-ink">
            {t.seq}. {t.question}
          </p>
          {showReasons && t.followUpType && <p className="label-muted">{FOLLOW_UP[t.followUpType]}</p>}
          {t.answer?.trim() ? <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink-secondary">{t.answer}</p> : <p className="text-[15px] text-ink-secondary italic">No answer</p>}
        </li>
      ))}
    </ol>
  );
  if (bare) return list;
  return (
    <section aria-labelledby={title ? headingId : undefined} className="flex flex-col rounded-panel border border-hairline bg-white px-4 pt-4 pb-1 sm:px-8 sm:pt-7">
      {title && (
        <h2 id={headingId} className="label-muted">
          {title}
        </h2>
      )}
      {list}
    </section>
  );
}

type StepState = "done" | "now" | "next";

function stepItems(view: InterviewView) {
  const answered = new Set(view.turns.filter((t) => t.answeredAt).map((t) => t.seq));
  const current = view.turns[view.turns.length - 1];
  const now = current && !current.answeredAt ? current.seq : null;
  return Array.from({ length: view.maxQuestions }, (_, i) => {
    const n = i + 1;
    const state: StepState = answered.has(n) ? "done" : n === now ? "now" : "next";
    return { n, state, label: state === "done" ? "Answered" : state === "now" ? "Now" : "" };
  });
}

/** Phone: which question you are on, as a strip of numbered boxes. */
function StepStrip({ view }: { view: InterviewView }) {
  return (
    <ol aria-label="Questions" className="flex gap-2 lg:hidden">
      {stepItems(view).map((s) => (
        <li key={s.n} aria-current={s.state === "now" ? "step" : undefined} data-state={s.state} className="gi-step-box flex-1">
          <span aria-hidden="true">{s.n}</span>
          <span className="sr-only">
            Question {s.n}
            {s.label ? `, ${s.label.toLowerCase()}` : ""}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Wide screens: the same, as a numbered list beside the questions. */
function StepAside({ view, startedOn }: { view: InterviewView; startedOn?: string }) {
  const kind = { guided: "Guided", topic: "Topic", mock: "Mock interview" }[view.mode];
  return (
    <aside aria-labelledby="interview-steps" className="hidden flex-col gap-2 rounded-panel border border-hairline bg-white p-7 lg:flex">
      <h2 id="interview-steps" className="text-[20px] font-bold text-ink">
        This interview
      </h2>
      <p className="mb-1.5 text-[14px] text-ink-secondary">
        {kind} · {view.maxQuestions} questions{startedOn ? ` · started ${startedOn}` : ""}
      </p>
      <ol className="flex flex-col">
        {stepItems(view).map((s) => (
          <li key={s.n} aria-current={s.state === "now" ? "step" : undefined} className="flex min-h-12 items-center gap-3.5 border-b border-(--rule)">
            <StepCircle n={s.n} size="sm" tone={s.state === "done" ? "done" : s.state === "now" ? "default" : "muted"} />
            <span className="flex-1 text-[15px] text-ink">Question {s.n}</span>
            <span className="text-[14px] text-ink-secondary">{s.label}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[14px] leading-normal text-ink-secondary">Feedback comes at the end, marked as AI-assisted. It is practice guidance only and says nothing about selection.</p>
    </aside>
  );
}

/** `startedOn`: the day the interview started, already formatted for display. */
export function InterviewRoom({ view, startedOn }: { view: InterviewView; startedOn?: string }) {
  const current = view.turns[view.turns.length - 1];
  const open = view.status === "active" && current && !current.answeredAt;
  if (view.status === "completed") {
    const answered = view.turns.filter((t) => t.answeredAt).length;
    return (
      <div className="flex max-w-3xl flex-col gap-5 sm:gap-6">
        <PendingRefresh active={view.feedback.status === "pending"} />
        <AiFeedbackView state={view.feedback} />
        {answered > 0 && (
          <details className="gi-details rounded-panel border border-hairline bg-white">
            <summary className="flex min-h-14 items-center justify-between gap-3 px-4 text-[16px] font-semibold text-ink sm:px-6">
              Your answers · {answered} {answered === 1 ? "question" : "questions"}
              <ChevronDown aria-hidden="true" size={18} className="gi-chevron shrink-0 text-ink-secondary" />
            </summary>
            <div className="border-t border-(--rule) px-4 sm:px-6">
              <Transcript turns={view.turns} showReasons bare />
            </div>
          </details>
        )}
        <Button asChild size="primary" className="w-full no-underline sm:w-fit">
          <Link href="/student/practice/interview/ai">
            Start another interview
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </Button>
      </div>
    );
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-3 lg:gap-8">
      <div className="flex min-w-0 flex-col gap-5 sm:gap-6 lg:col-span-2">
        <StepStrip view={view} />
        <Transcript turns={view.turns} showReasons={view.mode !== "mock"} title="The interview so far" />
        {open && <Answering key={current.id} view={view} turn={current} />}
        {!open && <Waiting view={view} />}
      </div>
      <StepAside view={view} startedOn={startedOn} />
    </div>
  );
}
