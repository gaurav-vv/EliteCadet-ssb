"use client";

import { useState } from "react";
import { useCountdown } from "@/hooks/use-countdown";
import { Button } from "@/components/ui/button";
import { TimeAnnouncer } from "@/components/ui/time-announcer";
import type { McqItem } from "@/types/ssb-journey";

export interface McqTestProgress {
  index: number;
  answers: Record<string, string>;
}

interface McqTestRunnerProps {
  items: McqItem[];
  /** Seconds left on the clock when this runner opens (the full time, or what is left after a resume). */
  totalSeconds: number;
  /** The test's full length, for the screen-reader time warnings after a resume. */
  fullSeconds?: number;
  /** Where to pick up after a reload. */
  initial?: McqTestProgress;
  /** Called after every change, so the session can keep a draft on the device. */
  onProgress?: (progress: McqTestProgress) => void;
  onDone: (answers: Record<string, string>, reason: "finished" | "time_up") => void;
}

// Timed, single-sitting MCQ test — the OIR/OIR Non-verbal Test counterpart to
// budget-runner.tsx's free-text version: one shared countdown across every
// item, free navigation within it, no correctness feedback until submission.
export function McqTestRunner({ items, totalSeconds, fullSeconds, initial, onProgress, onDone }: McqTestRunnerProps) {
  const [index, setIndex] = useState(() => Math.min(initial?.index ?? 0, Math.max(items.length - 1, 0)));
  const [answers, setAnswers] = useState<Record<string, string>>(initial?.answers ?? {});

  const secondsLeft = useCountdown(totalSeconds, () => onDone(answers, "time_up"));
  const item = items[index];

  function selectOption(optionId: string) {
    const next = { ...answers, [item.id]: optionId };
    setAnswers(next);
    onProgress?.({ index, answers: next });
  }

  function move(to: number) {
    setIndex(to);
    onProgress?.({ index: to, answers });
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const promptId = `mcq-prompt-${item.id}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between text-sm text-ink-secondary">
        <span>
          Question {index + 1} of {items.length}
        </span>
        <span aria-live="off" className="tabular-nums">
          {minutes}:{seconds.toString().padStart(2, "0")} left
        </span>
        <TimeAnnouncer secondsLeft={secondsLeft} totalSeconds={fullSeconds} />
      </div>
      <div id={promptId} className="glass-regular px-6 py-6 text-ink">
        {item.prompt}
      </div>
      <fieldset className="flex flex-col gap-2" aria-labelledby={promptId}>
        {item.options.map((option) => {
          const isSelected = answers[item.id] === option.id;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => selectOption(option.id)}
              data-selected={isSelected ? "true" : undefined}
              className="mcq-option problem-option glass-thin row-hover-tint flex min-h-11 items-center justify-between gap-3 rounded-control px-4 py-2.5 text-left text-sm text-ink"
            >
              <span>{option.label}</span>
              {isSelected && <span className="shrink-0 text-[13px] font-medium text-brand-accent">Your answer</span>}
            </button>
          );
        })}
      </fieldset>
      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" size="sm" disabled={index === 0} onClick={() => move(index - 1)} className="min-h-11">
          Previous
        </Button>
        {index + 1 < items.length ? (
          <Button type="button" size="sm" onClick={() => move(index + 1)} className="min-h-11">
            Next
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={() => onDone(answers, "finished")} className="min-h-11">
            Finish now
          </Button>
        )}
      </div>
    </div>
  );
}
