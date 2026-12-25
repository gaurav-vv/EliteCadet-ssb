"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { Textarea } from "@/components/ui/textarea";
import { QuestionGuidance } from "@/components/practice/question-guidance";
import { SelfReviewChecklist } from "@/components/practice/self-review-checklist";
import { addPatch, hasPending, restoreFailed, takePatch, type PendingPatches } from "@/components/practice/pending-patches";
import { useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { saveAnswerAction } from "@/lib/actions/practice";
import type { AnswerPatch, SavedPracticeAnswer } from "@/types/practice";
import type { GuidedPracticeItem, McqItem } from "@/types/ssb-journey";
import { safeAction } from "@/lib/utils/safe-action";

interface BankPracticeRunnerProps {
  /** The practice bank (0014) these items belong to. */
  slug: string;
  /** Override where answers go (the PIQ page keeps them on the device); defaults to the student's account. */
  onSave?: (key: string, patch: AnswerPatch) => Promise<{ ok: boolean; error?: { message: string } }>;
  /** Shown under the answer box when saving somewhere other than the account. */
  saveNote?: string;
  backHref: string;
  backLabel: string;
  /** Page heading. When given, the runner renders the page's PageHeader (h1); pages with their own h1 leave it out. */
  title?: string;
  /** Small label above the title, e.g. "Practice · Day 2". */
  eyebrow?: string;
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
}

const SAVE_DELAY_MS = 900;
const UNSAVED_MESSAGE = "Leave this page? Your latest answer hasn't been saved yet.";

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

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
  description,
  itemNoun = "question",
  next,
  context,
  mcqItems,
  responseItems,
  initialAnswers,
  selfReview,
  actions,
}: BankPracticeRunnerProps) {
  const items = mcqItems ?? responseItems ?? [];
  const isMcq = mcqItems !== undefined;
  // "Continue" picks up at the first item not yet done.
  const [index, setIndex] = useState(() => {
    const first = items.findIndex((i) => !initialAnswers[i.id]?.done);
    return first === -1 ? 0 : first;
  });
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

  return (
    <div className="flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-3">
        <Link href={backHref} className="text-xs text-brand-accent hover:underline">
          ← {backLabel}
        </Link>
        {title && <PageHeader eyebrow={eyebrow} title={title} subtitle={description} />}
        {context && <p className="text-[13px] leading-relaxed text-ink-secondary">{context}</p>}
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>

      <div className="flex items-center justify-between text-sm text-ink-secondary">
        <span>
          {noun} {index + 1} of {items.length}
        </span>
        <span>
          {doneCount} of {items.length} done
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-hairline" aria-hidden="true">
        <div className="h-full rounded-full bg-brand-accent transition-[width]" style={{ width: `${items.length > 0 ? (doneCount / items.length) * 100 : 0}%` }} />
      </div>

      <div className="glass-regular flex flex-col gap-4 px-6 py-8">
        <p id={`bank-prompt-${item.id}`} className="text-center text-ink">
          {item.prompt}
        </p>
        {guidance && <QuestionGuidance guidance={guidance} />}

        {mcqItem ? (
          <div className="flex flex-col gap-2">
            <fieldset className="flex flex-col gap-2" aria-labelledby={`bank-prompt-${item.id}`}>
              {mcqItem.options.map((option) => {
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
                    className="mcq-option problem-option glass-thin row-hover-tint flex min-h-11 items-center justify-between gap-3 rounded-control px-4 py-2.5 text-left text-sm text-ink"
                  >
                    <span>{option.label}</span>
                    {revealed && isCorrect && <span className="shrink-0 text-[13px] font-medium text-success-text">{isSelected ? "Your answer · correct" : "Correct answer"}</span>}
                    {revealed && isSelected && !isCorrect && <span className="shrink-0 text-[13px] font-medium text-danger-text">Your answer</span>}
                  </button>
                );
              })}
            </fieldset>
            {!revealed && (
              <Button type="button" size="sm" variant={done ? "outline" : "default"} disabled={!selectedOptionId} onClick={handleMcqCheck} className="mt-2 min-h-11 self-start">
                Check answer
              </Button>
            )}
            <p aria-live="polite" className="text-xs text-ink-secondary">
              {revealed ? (selectedOptionId === mcqItem.correctOptionId ? "Correct." : "Not quite. The right option is marked “Correct answer”.") : ""}
            </p>
            {done && !revealed && <p className="text-xs text-ink-secondary">You&apos;ve answered this one before.</p>}
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <Textarea aria-label="Your answer" placeholder="Type your answer…" value={current?.text ?? ""} onChange={(e) => handleDraftChange(e.target.value)} onBlur={flush} className="min-h-28" />
            {selfReview && selfReview.length > 0 && <SelfReviewChecklist items={selfReview} checked={current?.selfReview ?? []} onChange={handleReviewChange} />}
            {!done && (
              <Button type="button" size="sm" onClick={markCurrentDone} className="min-h-11 self-start">
                Mark as done
              </Button>
            )}
            {done && <p className="text-xs text-success-text">Marked done.</p>}
          </div>
        )}

        {sync.error ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-xs text-danger-text">
            <span>{sync.error}</span>
            <Button type="button" variant="outline" size="sm" onClick={retry} className="min-h-11">
              Retry save
            </Button>
          </div>
        ) : (
          !isMcq && (
            <p className="text-xs text-ink-secondary" aria-live="polite">
              {statusText}
            </p>
          )
        )}
      </div>

      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" size="sm" disabled={index === 0} onClick={() => goTo(index - 1)} className="min-h-11">
          Previous
        </Button>
        {!isLast && (
          <Button type="button" variant={finishedHere ? "default" : "outline"} size="sm" onClick={() => goTo(index + 1)} className="min-h-11">
            Next
          </Button>
        )}
      </div>

      {isLast && finishedHere && (
        <section aria-labelledby="bank-end" className="glass-regular flex flex-col gap-3 rounded-card px-6 py-6">
          <h2 id="bank-end" className="text-[20px] font-semibold text-ink">
            {doneCount === items.length ? `All ${items.length} done` : `That was the last ${itemNoun}`}
          </h2>
          <p className="text-sm text-ink-secondary">
            {doneCount === items.length
              ? "Well done for working through every one. Your answers are kept, so you can come back and improve them any time."
              : `You've done ${doneCount} of ${items.length}. You can go back to the ones you skipped, or move on and return later.`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild className="min-h-11">
              <Link href={next?.href ?? backHref}>{next ? next.label : `Back to ${backLabel}`}</Link>
            </Button>
            {next && (
              <Button asChild variant="outline" className="min-h-11">
                <Link href={backHref}>Back to {backLabel}</Link>
              </Button>
            )}
            {firstNotDone !== -1 && firstNotDone !== index && (
              <Button type="button" variant="ghost" className="min-h-11" onClick={() => goTo(firstNotDone)}>
                Go to {itemNoun} {firstNotDone + 1}
              </Button>
            )}
          </div>
        </section>
      )}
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
