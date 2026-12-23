"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { answerContestAction, finishContestAction } from "@/lib/actions/contests";
import { safeAction } from "@/lib/utils/safe-action";
import { clock, secondsLeft } from "@/lib/contests/format";
import type { ContestSheet } from "@/types/contests";

// The weekly contest attempt (T121): one question at a time, a question map, answers saved as
// they're chosen, and a timer. The server owns the deadline (0047); the timer here only shows it,
// corrected for any difference between this device's clock and the server's.
export function ContestRunner({ sheet, serverNowMs }: { sheet: ContestSheet; serverNowMs: number }) {
  const router = useRouter();
  const { contest, questions } = sheet;
  const deadline = contest.entry?.deadline ?? contest.endsAt;
  const [skew] = useState(() => serverNowMs - Date.now());
  const [left, setLeft] = useState(() => secondsLeft(deadline, serverNowMs));
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((q) => !q.selected)));
  const [picked, setPicked] = useState<Record<string, string>>(() => Object.fromEntries(questions.flatMap((q) => (q.selected ? [[q.key, q.selected]] : []))));
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const finished = useRef(false);

  const q = questions[index];
  const answered = Object.keys(picked).length;
  const total = questions.length;
  const lowTime = left > 0 && left <= 300;

  async function finish() {
    if (finished.current) return;
    finished.current = true;
    setFinishing(true);
    const r = await safeAction(finishContestAction(contest.id));
    if (!r.ok) {
      finished.current = false;
      setFinishing(false);
      setError(r.error?.message ?? "We couldn't finish the contest. Please try again.");
      return;
    }
    router.push("/student/practice/contests");
    router.refresh();
  }

  useEffect(() => {
    const t = setInterval(() => {
      const s = secondsLeft(deadline, Date.now() + skew);
      setLeft(s);
      if (s === 0) {
        clearInterval(t);
        void finish();
      }
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer for the attempt's deadline
  }, [deadline, skew]);

  async function choose(optionId: string) {
    if (!q || left === 0 || finishing) return;
    const before = picked[q.key];
    if (before === optionId) return;
    setPicked((p) => ({ ...p, [q.key]: optionId }));
    setSaving(q.key);
    setError(null);
    const r = await safeAction(answerContestAction(contest.id, q.key, optionId));
    setSaving(null);
    if (!r.ok) {
      setPicked((p) => {
        const next = { ...p };
        if (before) next[q.key] = before;
        else delete next[q.key];
        return next;
      });
      setError(r.error?.message ?? "We couldn't save that answer. Please try again.");
      if (r.error?.message?.startsWith("Time's up")) void finish();
    }
  }

  if (!q) return null;

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-3 rounded-card border border-hairline bg-white px-4 py-3">
        <div className="flex flex-col">
          <span className="eyebrow">Weekly contest #{contest.number}</span>
          <span className="text-[14px] text-ink-secondary">
            {answered} of {total} answered
          </span>
        </div>
        <div role="timer" aria-live="off" data-low={lowTime || undefined} className="contest-timer flex items-center gap-2 rounded-control px-3 py-1.5 font-[family-name:var(--font-label)] text-[18px] font-medium tabular-nums">
          <Clock aria-hidden="true" size={16} />
          <span aria-label={`${Math.ceil(left / 60)} minutes left`}>{clock(left)}</span>
          {lowTime && <span className="text-[12px] font-sans">left</span>}
        </div>
      </div>

      <section aria-labelledby="contest-question" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white p-5 sm:p-8">
        <p className="eyebrow">
          Question {index + 1} of {total}
        </p>
        <h1 id="contest-question" className="text-[20px] leading-snug font-bold text-ink sm:text-[22px]">
          {q.prompt}
        </h1>
        <fieldset className="flex flex-col gap-2.5" disabled={left === 0 || finishing}>
          <legend className="sr-only">Options for question {index + 1}</legend>
          {q.options.map((o) => {
            const isSelected = picked[q.key] === o.id;
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={isSelected}
                data-selected={isSelected}
                onClick={() => choose(o.id)}
                className="mcq-option problem-option glass-thin row-hover-tint flex min-h-11 items-center justify-between gap-3 rounded-control px-4 py-2.5 text-left text-[15px] text-ink"
              >
                <span>{o.label}</span>
                {isSelected && <span className="text-[13px] text-ink-secondary">{saving === q.key ? "Saving…" : "Saved"}</span>}
              </button>
            );
          })}
        </fieldset>
        <div aria-live="polite">
          {error && (
            <p role="alert" className="text-[14px] text-danger-text">
              {error}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
          <Button type="button" variant="outline" size="lg" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
            <ArrowLeft aria-hidden="true" /> Previous
          </Button>
          {index < total - 1 ? (
            <Button type="button" size="lg" onClick={() => setIndex((i) => i + 1)}>
              Next <ArrowRight aria-hidden="true" />
            </Button>
          ) : (
            <Button type="button" size="lg" onClick={() => setConfirming(true)} disabled={finishing}>
              Finish contest
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="contest-map" className="flex flex-col gap-3 rounded-panel bg-surface-base p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="contest-map" className="text-[16px] font-semibold text-ink">
            Question map
          </h2>
          <span className="text-[13px] text-ink-secondary">Answered questions are filled in. You can change any answer until you finish.</span>
        </div>
        <ol className="grid grid-cols-5 gap-2 sm:grid-cols-10">
          {questions.map((x, i) => {
            const done = Boolean(picked[x.key]);
            return (
              <li key={x.key}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-current={i === index ? "step" : undefined}
                  aria-label={`Question ${i + 1}, ${done ? "answered" : "not answered"}`}
                  data-answered={done || undefined}
                  data-current={i === index || undefined}
                  className="contest-map-btn flex h-11 w-full items-center justify-center rounded-control border text-[14px] font-medium"
                >
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
        {confirming ? (
          <div role="alertdialog" aria-labelledby="finish-q" className="flex flex-col gap-3 rounded-card border border-hairline bg-white p-4">
            <p id="finish-q" className="text-[15px] font-semibold text-ink">
              Finish now? You&apos;ve answered {answered} of {total}.
            </p>
            <p className="text-[13px] text-ink-secondary">You can&apos;t change answers after finishing. Unanswered questions score zero.</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="lg" onClick={finish} disabled={finishing}>
                {finishing ? "Finishing…" : "Yes, finish"}
              </Button>
              <Button type="button" size="lg" variant="outline" onClick={() => setConfirming(false)} disabled={finishing}>
                Keep going
              </Button>
            </div>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="min-h-11 self-start text-[14px] font-medium text-brand-accent hover:underline">
            Finish early
          </button>
        )}
      </section>
    </div>
  );
}
