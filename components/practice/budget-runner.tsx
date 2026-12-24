"use client";

import { useState } from "react";
import { Timer } from "lucide-react";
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
  /** What one item is called ("situation"), for the "Situation 3 of 60" label. Defaults to "Item". */
  noun?: string;
  /** Called after every change, so the session can keep a draft on the device. */
  onProgress?: (progress: BudgetProgress) => void;
  onDone: (responses: Record<string, string>, reason: "finished" | "time_up") => void;
}

// One shared clock for the whole test (SRT, SDT): the student moves freely
// between items until the time runs out (Field Manual layout, T123).
export function BudgetRunner({ items, totalSeconds, fullSeconds, initial, noun = "item", onProgress, onDone }: BudgetRunnerProps) {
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
  const label = noun.charAt(0).toUpperCase() + noun.slice(1);

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[16px] font-semibold text-ink sm:text-[17px]">
          {label} {index + 1} of {items.length}
        </span>
        <span className="flex min-h-11 items-center gap-2 rounded-control border border-ink px-3 text-ink sm:px-4">
          <Timer aria-hidden="true" size={18} />
          <span aria-live="off" className="font-[family-name:var(--font-label)] text-[17px] font-medium tabular-nums sm:text-[20px]">
            {minutes}:{seconds.toString().padStart(2, "0")} left
          </span>
        </span>
        <TimeAnnouncer secondsLeft={secondsLeft} totalSeconds={fullSeconds} />
      </div>
      <p id={promptId} className="border-y border-ink py-6 text-[17px] leading-relaxed text-ink sm:py-8 sm:text-[19px]">
        {item.prompt}
      </p>
      <Textarea
        aria-label={`Your response to item ${index + 1}`}
        aria-describedby={promptId}
        placeholder="Type your response…"
        value={responses[item.id] ?? ""}
        onChange={(e) => updateResponse(e.target.value)}
        className="min-h-32 text-[17px] leading-normal"
      />
      <div className="flex items-center justify-between gap-3 border-t border-(--rule) pt-5">
        <Button type="button" variant="outline" size="primary" disabled={index === 0} onClick={() => move(index - 1)}>
          Previous
        </Button>
        {index + 1 < items.length ? (
          <Button type="button" size="primary" onClick={() => move(index + 1)}>
            Next
          </Button>
        ) : (
          <Button type="button" size="primary" onClick={() => onDone(responses, "finished")}>
            Finish now
          </Button>
        )}
      </div>
    </div>
  );
}
