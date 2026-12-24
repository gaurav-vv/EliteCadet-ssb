"use client";

import { useState } from "react";
import { useCountdown } from "@/hooks/use-countdown";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TimeAnnouncer } from "@/components/ui/time-announcer";
import type { PracticeItem } from "@/types/practice";

export interface BudgetProgress {
  index: number;
  responses: Record<string, string>;
}

interface BudgetRunnerProps {
  items: PracticeItem[];
  /** Seconds left on the clock when this runner opens (the full time, or what is left after a resume). */
  totalSeconds: number;
  /** The test's full length, for the screen-reader time warnings after a resume. */
  fullSeconds?: number;
  /** Where to pick up after a reload. */
  initial?: BudgetProgress;
  /** Called after every change, so the session can keep a draft on the device. */
  onProgress?: (progress: BudgetProgress) => void;
  onDone: (responses: Record<string, string>, reason: "finished" | "time_up") => void;
}

export function BudgetRunner({ items, totalSeconds, fullSeconds, initial, onProgress, onDone }: BudgetRunnerProps) {
  const [index, setIndex] = useState(() => Math.min(initial?.index ?? 0, Math.max(items.length - 1, 0)));
  const [responses, setResponses] = useState<Record<string, string>>(initial?.responses ?? {});

  const secondsLeft = useCountdown(totalSeconds, () => onDone(responses, "time_up"));
  const item = items[index];

  function updateResponse(value: string) {
    const next = { ...responses, [item.id]: value };
    setResponses(next);
    onProgress?.({ index, responses: next });
  }

  function move(to: number) {
    setIndex(to);
    onProgress?.({ index: to, responses });
  }

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const promptId = `budget-prompt-${item.id}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between text-sm text-ink-secondary">
        <span>
          Item {index + 1} of {items.length}
        </span>
        <span aria-live="off" className="tabular-nums">
          {minutes}:{seconds.toString().padStart(2, "0")} left
        </span>
        <TimeAnnouncer secondsLeft={secondsLeft} totalSeconds={fullSeconds} />
      </div>
      <div id={promptId} className="glass-regular px-6 py-6 text-ink">
        {item.prompt}
      </div>
      <Textarea
        aria-label={`Your response to item ${index + 1}`}
        aria-describedby={promptId}
        placeholder="Type your response…"
        value={responses[item.id] ?? ""}
        onChange={(e) => updateResponse(e.target.value)}
        className="min-h-28"
      />
      <div className="flex items-center justify-between">
        <Button type="button" variant="outline" size="sm" disabled={index === 0} onClick={() => move(index - 1)} className="min-h-11">
          Previous
        </Button>
        {index + 1 < items.length ? (
          <Button type="button" size="sm" onClick={() => move(index + 1)} className="min-h-11">
            Next
          </Button>
        ) : (
          <Button type="button" size="sm" onClick={() => onDone(responses, "finished")} className="min-h-11">
            Finish now
          </Button>
        )}
      </div>
    </div>
  );
}
