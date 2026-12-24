"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { draftKey, useDraftWriter, useStoredDraft } from "@/hooks/use-draft";
import { UNSENT_MESSAGE, useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { submitDiagnosticAction } from "@/lib/actions/student";
import type { DiagnosticFormItem, DiagnosticSection } from "@/types/diagnostic";
import { safeAction } from "@/lib/utils/safe-action";
import "@/styles/t123-practice.css";

type Answer = { optionId?: string; response?: string };

/** Answers in progress, kept in this tab so a reload doesn't lose them (audit item 4). */
interface DiagnosticDraft {
  v: 1;
  itemKeys: string;
  index: number;
  answers: Record<string, Answer>;
}

const DRAFT_KEY = draftKey("diagnostic");

const SECTION_LABEL: Record<DiagnosticSection, string> = {
  knowledge: "SSB knowledge · Choose one",
  reasoning: "Reasoning · Choose one",
  communication: "Written · A few sentences",
  situational_reasoning: "Written · A few sentences",
  self_awareness: "Written · A few sentences",
};

// Low-pressure on purpose (PRD §9.3): no timer, every question can be
// skipped, and nothing is marked right or wrong while answering.
export function DiagnosticRunner({ items }: { items: DiagnosticFormItem[] }) {
  const router = useRouter();
  const itemKeys = items.map((i) => i.key).join(",");
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [restored, setRestored] = useState(false);
  const stored = useStoredDraft<DiagnosticDraft>(DRAFT_KEY, "session", (v): v is DiagnosticDraft => typeof v === "object" && v !== null && (v as DiagnosticDraft).v === 1 && (v as DiagnosticDraft).itemKeys === itemKeys);
  const writer = useDraftWriter<DiagnosticDraft>(DRAFT_KEY, "session");
  const answeredCount = Object.values(answers).filter((a) => a.optionId || a.response?.trim()).length;

  useLeavePageGuard(answeredCount > 0 && !sent, UNSENT_MESSAGE);

  // Pick up answers kept in this tab after a reload (device storage is only readable after hydration).
  useEffect(() => {
    if (!stored.ready || restored) return;
    /* eslint-disable react-hooks/set-state-in-effect -- one-time restore from device storage, not derived state */
    setRestored(true);
    if (stored.draft) {
      setAnswers(stored.draft.answers);
      setIndex(Math.min(Math.max(stored.draft.index, 0), items.length - 1));
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [stored.ready, stored.draft, restored, items.length]);

  const item = items[index];
  if (!item) return null;
  const answer = answers[item.key] ?? {};
  const last = index === items.length - 1;

  function remember(nextIndex: number, nextAnswers: Record<string, Answer>) {
    writer.save({ v: 1, itemKeys, index: nextIndex, answers: nextAnswers });
  }

  const setAnswer = (patch: Answer) => {
    const next = { ...answers, [item.key]: { ...answers[item.key], ...patch } };
    setAnswers(next);
    remember(index, next);
  };

  function move(to: number) {
    setIndex(to);
    remember(to, answers);
  }

  async function submit() {
    setPending(true);
    setError(null);
    const result = await safeAction(submitDiagnosticAction(Object.entries(answers).map(([key, v]) => ({ key, ...v }))));
    if (result.ok && result.data) {
      setSent(true);
      writer.clear();
      router.push(`/student/diagnostic/${result.data.id}`);
    } else {
      setPending(false);
      setError(result.error?.message ?? "We couldn't save your diagnostic. Your answers are still here — please try again.");
    }
  }

  return (
    <section aria-labelledby="diag-q" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <span className="text-[15px] font-semibold text-ink">
            Question {index + 1} of {items.length}
          </span>
          <span className="label-muted">{SECTION_LABEL[item.section]}</span>
        </div>
        <div className="fm-track" aria-hidden="true">
          <div className="fm-track-fill" style={{ width: `${((index + 1) / items.length) * 100}%` }} />
        </div>
      </div>
      <h2 id="diag-q" className="text-[20px] leading-normal font-bold text-ink sm:text-[22px]">
        {item.prompt}
      </h2>
      {item.options ? (
        <div role="radiogroup" aria-labelledby="diag-q" className="flex flex-col gap-2.5">
          {item.options.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={answer.optionId === o.id}
              onClick={() => setAnswer({ optionId: o.id })}
              data-selected={answer.optionId === o.id ? "true" : undefined}
              className="fm-option"
            >
              <span aria-hidden="true" className="fm-radio" />
              <span className="flex-1">{o.label}</span>
              {answer.optionId === o.id && <span className="fm-option-tag" data-tone="picked">Your answer</span>}
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label htmlFor="diag-answer" className="text-[15px] font-semibold text-ink">
            Your answer
          </label>
          <Textarea
            id="diag-answer"
            value={answer.response ?? ""}
            onChange={(e) => setAnswer({ response: e.target.value })}
            maxLength={2000}
            placeholder="A few sentences is plenty."
            className="min-h-36 text-[16px] leading-relaxed"
          />
          <span className="text-[14px] text-ink-secondary">Leave it blank to skip.</span>
        </div>
      )}
      {error && (
        <p role="alert" className="text-[14px] text-danger-text">
          {error}
        </p>
      )}
      <div className="flex items-center justify-between gap-3 border-t border-(--rule) pt-5">
        <Button type="button" variant="outline" size="primary" disabled={index === 0 || pending} onClick={() => move(index - 1)}>
          <span aria-hidden="true">←</span>
          Previous
        </Button>
        {last ? (
          <Button type="button" size="primary" disabled={pending} onClick={() => void submit()}>
            {pending ? "Saving…" : "Finish"}
          </Button>
        ) : (
          <Button type="button" size="primary" onClick={() => move(index + 1)}>
            {answer.optionId || answer.response?.trim() ? "Next" : "Skip"}
            <span aria-hidden="true">→</span>
          </Button>
        )}
      </div>
    </section>
  );
}
