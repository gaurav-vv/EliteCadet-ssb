"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { QuestionGuidance } from "@/components/practice/question-guidance";
import { SelfReviewChecklist } from "@/components/practice/self-review-checklist";
import { addPatch, hasPending, restoreFailed, takePatch, type PendingPatches } from "@/components/practice/pending-patches";
import { useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { saveAnswerAction } from "@/lib/actions/practice";
import type { AnswerPatch, SavedPracticeAnswer } from "@/types/practice";
import type { GuidedPracticeItem, McqItem } from "@/types/ssb-journey";
import { safeAction } from "@/lib/utils/safe-action";
import "@/styles/t123-practice.css";

interface BankPracticeRunnerProps {
  /** The practice bank (0014) these items belong to. */
  slug: string;
  /** Override where answers go (the PIQ page keeps them on the device); defaults to the student's account. */
  onSave?: (key: string, patch: AnswerPatch) => Promise<{ ok: boolean; error?: { message: string } }>;
  /** Shown under the answer box when saving somewhere other than the account. */
  saveNote?: string;
  backHref: string;
  backLabel: string;
  /** Page heading. When given, the runner renders the page's h1; pages with their own h1 leave it out. */
  title?: string;
  /** Small label above the title, e.g. "Practice · Day 2". */
  eyebrow?: string;
  /** Where this bank sits in its day, e.g. "Day 1 · Part 2 of 6"; shown on the end card. */
  partLabel?: string;
  /** One plain sentence under the title. */
  description?: string;
  /** What one item is called, singular and lower case ("word", "picture", "situation"). Defaults to "question". */
  itemNoun?: string;
  /** Where to go after the last item: the next module or day. Without it, the end card links back. */
  next?: { href: string; label: string };
  context?: string;
  mcqItems?: McqItem[];
  responseItems?: GuidedPracticeItem[];
  /** The student's saved answers, keyed by item id (read on the server). */
  initialAnswers: Record<string, SavedPracticeAnswer>;
  /** Free-text banks only: checklist shown under each answer, ticks saved with it. */
  selfReview?: string[];
  /** Optional links shown under the back link, e.g. the interview's PIQ and mock modes. */
  actions?: React.ReactNode;
  /** Optional panel shown first in the right-hand column (under the question on a phone). */
  aside?: React.ReactNode;
}

const SAVE_DELAY_MS = 900;
const UNSAVED_MESSAGE = "Leave this page? Your latest answer hasn't been saved yet.";

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const LETTERS = "ABCDEFGH";

// Untimed, self-paced practice: browse freely, answer out of order, revisit.
// Every answer, tick and "done" is saved to the student's account (0014), so
// it follows them across devices and their mentor can read it. Typing is
// saved after a short pause; a failed save keeps the text on screen and
// offers a retry (AGENTS.md §11: never lose input). Unsaved changes are kept
// per question and sent one save at a time per question, so newer text
// always wins and one question's answer is never filed under another.
export function BankPracticeRunner({
  slug,
  onSave,
  saveNote,
  backHref,
  backLabel,
  title,
  eyebrow,
  partLabel,
  description,
  itemNoun = "question",
  next,
  context,
  mcqItems,
  responseItems,
  initialAnswers,
  selfReview,
  actions,
  aside,
}: BankPracticeRunnerProps) {
  const items = mcqItems ?? responseItems ?? [];
  const isMcq = mcqItems !== undefined;
  // "Continue" picks up at the first item not yet done.
  const [startIndex] = useState(() => {
    const first = items.findIndex((i) => !initialAnswers[i.id]?.done);
    return first === -1 ? 0 : first;
  });
  const [index, setIndex] = useState(startIndex);
  // Says where it picked up, until the student moves.
  const [moved, setMoved] = useState(false);
  const resumedAt = !moved && startIndex > 0 ? startIndex : null;
  const [answers, setAnswers] = useState<Record<string, Partial<SavedPracticeAnswer>>>(initialAnswers);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [sync, setSync] = useState<{ busy: boolean; saved: boolean; error: string | null }>({ busy: false, saved: false, error: null });
  const pending = useRef<PendingPatches>({});
  const inFlight = useRef(new Set<string>());
  const lastError = useRef<string | null>(null);
  const everSaved = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLeavePageGuard(sync.busy || sync.error !== null, UNSAVED_MESSAGE);

  function refreshSync() {
    setSync({ busy: inFlight.current.size > 0 || hasPending(pending.current), saved: everSaved.current, error: lastError.current });
  }

  async function send(key: string) {
    const { patch, rest } = takePatch(pending.current, key);
    if (!patch) return;
    pending.current = rest;
    inFlight.current.add(key);
    refreshSync();
    const result = await safeAction(onSave ? onSave(key, patch) : saveAnswerAction(slug, key, patch));
    inFlight.current.delete(key);
    if (result.ok) {
      everSaved.current = true;
      if (!Object.values(pending.current).length) lastError.current = null;
    } else {
      pending.current = restoreFailed(pending.current, key, patch);
      lastError.current = result.error?.message ?? "We couldn't save that. Your answer is still here.";
    }
    // Something newer was typed for this question while it was saving.
    if (result.ok && key in pending.current && !timer.current) void send(key);
    refreshSync();
  }

  function flush() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    for (const key of Object.keys(pending.current)) {
      if (!inFlight.current.has(key)) void send(key);
    }
  }

  // Save any typed text before leaving the page.
  useEffect(() => () => flush(), []); // eslint-disable-line react-hooks/exhaustive-deps -- flush on unmount only

  function patchLocal(key: string, patch: Partial<SavedPracticeAnswer>) {
    setAnswers((a) => ({ ...a, [key]: { ...a[key], ...patch } }));
  }

  function queue(key: string, patch: AnswerPatch, immediate: boolean) {
    pending.current = addPatch(pending.current, key, patch);
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (immediate) flush();
    else timer.current = setTimeout(flush, SAVE_DELAY_MS);
    refreshSync();
  }

  function goTo(nextIndex: number) {
    flush();
    setMoved(true);
    setIndex(nextIndex);
    setSelectedOptionId(null);
    setRevealed(false);
  }

  function retry() {
    lastError.current = null;
    flush();
    refreshSync();
  }

  const item = items[index];
  if (!item) return null;

  const current = answers[item.id];
  const doneCount = items.filter((i) => answers[i.id]?.done).length;
  const mcqItem = isMcq ? (item as McqItem) : null;
  const done = current?.done === true;
  const guidance = isMcq ? undefined : (item as GuidedPracticeItem).guidance;
  const isLast = index + 1 >= items.length;
  // One filled button at a time: the item's own action first, then Next.
  // An item done on an earlier visit counts as finished, so it is never a dead end.
  const finishedHere = isMcq ? revealed || done : done;
  const statusText = saveNote ?? (sync.busy ? "Saving…" : sync.saved ? "Saved to your account." : "Your answer is saved to your account as you type.");
  const noun = capitalise(itemNoun);
  const firstNotDone = items.findIndex((i) => !answers[i.id]?.done);
  const promptId = `bank-prompt-${item.id}`;
  const correctIndex = mcqItem ? mcqItem.options.findIndex((o) => o.id === mcqItem.correctOptionId) : -1;
  const correctOption = mcqItem && correctIndex >= 0 ? `${LETTERS[correctIndex] ?? correctIndex + 1}, ${mcqItem.options[correctIndex].label}` : null;
  const howItWorks = isMcq
    ? ["Pick an option, then check it. You see right or wrong straight away.", "Go in any order with Previous and Next.", `Next time, you start at the first ${itemNoun} you haven't done.`]
    : ["Type your answer; it is saved as you go.", "Mark it as done when you're happy with it.", `Next time, you start at the first ${itemNoun} you haven't done.`];

  return (
    <div className="flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-3">
        <Link href={backHref} className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          ← {backLabel}
        </Link>
        {title && (
          <div className="flex max-w-3xl flex-col gap-2.5">
            {eyebrow && <p className="eyebrow">{eyebrow}</p>}
            <h1 className="text-[26px] leading-tight font-bold text-ink sm:text-[36px]">{title}</h1>
            {description && <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">{description}</p>}
          </div>
        )}
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-2">
          <section aria-labelledby={promptId} className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-3 text-[15px]">
                <span className="font-semibold text-ink">
                  {noun} {index + 1} of {items.length}
                </span>
                <span className="text-ink-secondary">
                  {doneCount} of {items.length} done
                </span>
              </div>
              <div className="fm-track" aria-hidden="true">
                <div className="fm-track-fill transition-[width]" style={{ width: `${items.length > 0 ? (doneCount / items.length) * 100 : 0}%` }} />
              </div>
            </div>
            {resumedAt !== null && index === resumedAt && (
              <p className="fm-callout px-3.5 py-3 text-[15px] text-ink" data-tone="note">
                Picking up at {itemNoun} {resumedAt + 1}, the first one you haven&apos;t done yet.
              </p>
            )}
            <h2 id={promptId} className="text-[20px] leading-normal font-bold text-ink sm:text-[22px]">
              {item.prompt}
            </h2>
            {guidance && <QuestionGuidance guidance={guidance} />}

            {mcqItem ? (
              <div className="flex flex-col gap-4">
                <fieldset className="flex flex-col gap-2.5" aria-labelledby={promptId}>
                  {mcqItem.options.map((option, k) => {
                    const isSelected = selectedOptionId === option.id;
                    const isCorrect = option.id === mcqItem.correctOptionId;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        disabled={revealed}
                        aria-pressed={isSelected}
                        onClick={() => setSelectedOptionId(option.id)}
                        data-selected={isSelected && !revealed ? "true" : undefined}
                        data-correct={revealed && isCorrect ? "true" : undefined}
                        data-incorrect={revealed && isSelected && !isCorrect ? "true" : undefined}
                        className="fm-option"
                      >
                        <span aria-hidden="true" className="fm-option-letter">
                          {LETTERS[k] ?? k + 1}
                        </span>
                        <span className="fm-option-label flex-1">{option.label}</span>
                        {revealed && isCorrect && <span className="fm-option-tag">{isSelected ? "Your answer · correct" : "Correct answer"}</span>}
                        {revealed && isSelected && !isCorrect && <span className="fm-option-tag">Your answer · not correct</span>}
                      </button>
                    );
                  })}
                </fieldset>
                <div aria-live="polite">
                  {revealed &&
                    (selectedOptionId === mcqItem.correctOptionId ? (
                      <p className="flex items-center gap-2.5 text-[17px] font-semibold text-brand-accent">
                        <CheckCircle2 aria-hidden="true" size={20} />
                        Correct. Well done.
                      </p>
                    ) : (
                      <p className="flex items-start gap-2.5 text-[16px] font-semibold text-ink sm:text-[17px]">
                        <Info aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
                        {correctOption ? `Not quite. The right answer is ${correctOption}.` : "Not quite. The right option is marked “Correct answer”."}
                      </p>
                    ))}
                </div>
                {!revealed && (
                  <Button type="button" size="primary" variant={done ? "outline" : "default"} disabled={!selectedOptionId} onClick={handleMcqCheck} className="w-full sm:w-fit">
                    Check answer
                  </Button>
                )}
                {done && !revealed && <p className="text-[14px] text-ink-secondary">You&apos;ve answered this one before.</p>}
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                <Textarea aria-label="Your answer" placeholder="Type your answer…" value={current?.text ?? ""} onChange={(e) => handleDraftChange(e.target.value)} onBlur={flush} className="min-h-32 text-[16px]" />
                {selfReview && selfReview.length > 0 && <SelfReviewChecklist items={selfReview} checked={current?.selfReview ?? []} onChange={handleReviewChange} />}
                {!done && (
                  <Button type="button" size="primary" onClick={markCurrentDone} className="w-full sm:w-fit">
                    Mark as done
                  </Button>
                )}
                {done && (
                  <p className="flex items-center gap-2 text-[15px] font-semibold text-brand-accent">
                    <CheckCircle2 aria-hidden="true" size={18} />
                    Marked done.
                  </p>
                )}
              </div>
            )}

            {sync.error ? (
              <div role="alert" className="flex flex-wrap items-center gap-3 text-[14px] text-danger-text">
                <span>{sync.error}</span>
                <Button type="button" variant="outline" size="primary" onClick={retry}>
                  Retry save
                </Button>
              </div>
            ) : isMcq ? (
              <p className="text-[14px] text-ink-secondary">{saveNote ?? "Every answer is saved to your account, so your mentor can see it too."}</p>
            ) : (
              <p className="text-[14px] text-ink-secondary" aria-live="polite">
                {statusText}
              </p>
            )}
          </section>

          <div className="flex items-center justify-between gap-3">
            <Button type="button" variant="outline" size="primary" disabled={index === 0} onClick={() => goTo(index - 1)}>
              <span aria-hidden="true">←</span>
              Previous
            </Button>
            {!isLast && (
              <Button type="button" variant={finishedHere ? "default" : "outline"} size="primary" onClick={() => goTo(index + 1)}>
                Next
                <span aria-hidden="true">→</span>
              </Button>
            )}
          </div>

          {isLast && finishedHere && (
            <section aria-labelledby="bank-end" className="flex flex-col gap-3 rounded-panel border border-t-[3px] border-hairline border-t-brand-accent bg-white px-4 py-6 sm:p-8">
              <p className="eyebrow">{partLabel ? `${partLabel} · Finished` : "Finished"}</p>
              <h2 id="bank-end" className="text-[22px] font-bold text-ink sm:text-[26px]">
                {doneCount === items.length ? `All ${items.length} done` : `That was the last ${itemNoun}`}
              </h2>
              <p className="text-[15px] leading-relaxed text-ink-secondary sm:text-[16px]">
                {doneCount === items.length
                  ? "Well done for working through every one. Your answers are kept, so you can come back and improve them any time."
                  : `You've done ${doneCount} of ${items.length}. Go back to ${itemNoun} ${firstNotDone + 1}, or move on and return later.`}
              </p>
              <div className="mt-1 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Button asChild size="primary" className="no-underline">
                  <Link href={next?.href ?? backHref}>
                    {next ? next.label : `Back to ${backLabel}`}
                    <ArrowRight aria-hidden="true" size={16} />
                  </Link>
                </Button>
                {next && (
                  <Button asChild variant="outline" size="primary" className="no-underline">
                    <Link href={backHref}>Back to {backLabel}</Link>
                  </Button>
                )}
                {firstNotDone !== -1 && firstNotDone !== index && (
                  <Button type="button" variant="ghost" size="primary" onClick={() => goTo(firstNotDone)}>
                    Go to {itemNoun} {firstNotDone + 1}
                  </Button>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          {aside}
          {context && (
            <section aria-labelledby="bank-about" className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white p-5 sm:p-7">
              <p className="label-muted">{title ? `About ${title}` : "About this practice"}</p>
              <h2 id="bank-about" className="text-[20px] font-bold text-ink">
                Why practise this
              </h2>
              <p className="text-[15px] leading-relaxed text-ink-secondary">{context}</p>
            </section>
          )}
          <section aria-labelledby="bank-how" className="flex flex-col rounded-panel border border-hairline bg-white p-5 sm:p-7">
            <h2 id="bank-how" className="label-muted mb-1.5">
              How it works
            </h2>
            <ul className="ruled flex flex-col">
              {howItWorks.map((line) => (
                <li key={line} className="py-3 text-[15px] leading-normal text-ink">
                  {line}
                </li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );

  function handleDraftChange(text: string) {
    patchLocal(item.id, { text });
    queue(item.id, { text }, false);
  }

  function handleReviewChange(checked: string[]) {
    patchLocal(item.id, { selfReview: checked });
    queue(item.id, { selfReview: checked }, true);
  }

  function markCurrentDone() {
    patchLocal(item.id, { done: true });
    queue(item.id, { done: true }, true);
  }

  function handleMcqCheck() {
    if (!selectedOptionId) return;
    setRevealed(true);
    patchLocal(item.id, { done: true, optionId: selectedOptionId });
    queue(item.id, { optionId: selectedOptionId, done: true }, true);
  }
}
