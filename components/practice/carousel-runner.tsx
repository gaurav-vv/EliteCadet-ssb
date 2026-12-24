"use client";

import { useRef, useState } from "react";
import { useCountdown } from "@/hooks/use-countdown";
import { advancePhases } from "@/hooks/use-draft";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { TimeAnnouncer } from "@/components/ui/time-announcer";
import type { PracticeItem } from "@/types/practice";
import type { CarouselTiming } from "@/lib/practice/config";

export type CarouselPhase = "view" | "respond";

/** 9 → "0:09". */
const mmss = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.max(0, seconds) % 60).padStart(2, "0")}`;

/** Where a carousel test is, saved as a draft so a reload can resume it. */
export interface CarouselProgress {
  index: number;
  phase: CarouselPhase;
  /** When the current phase started (ms since epoch). */
  phaseStartedAt: number;
  responses: Record<string, string>;
  /** Text typed for the current item, not yet committed. */
  draft: string;
}

export type CarouselResume = { finished: true; responses: Record<string, string> } | { finished: false; progress: CarouselProgress; secondsLeft: number };

function phaseDurations(itemCount: number, timing: CarouselTiming): number[] {
  const perItem = timing.stimulusSeconds ? [timing.stimulusSeconds, timing.responseSeconds] : [timing.responseSeconds];
  return Array.from({ length: itemCount }, () => perItem).flat();
}

/**
 * Moves a saved carousel test forward to `now`: the clock kept running while
 * the student was away, so items whose time ran out are closed (the text
 * typed for the current one is kept) and the test may already be over.
 */
export function resumeCarousel(saved: CarouselProgress, itemIds: string[], timing: CarouselTiming, now: number): CarouselResume {
  const perItem = timing.stimulusSeconds ? 2 : 1;
  const flat = saved.index * perItem + (perItem === 2 && saved.phase === "respond" ? 1 : 0);
  const clock = advancePhases(phaseDurations(itemIds.length, timing), flat, saved.phaseStartedAt, now);
  const index = Math.floor(clock.index / perItem);
  if (index === saved.index && !clock.finished) {
    const phase: CarouselPhase = perItem === 2 && clock.index % 2 === 0 ? "view" : "respond";
    return { finished: false, progress: { ...saved, phase, phaseStartedAt: clock.startedAt }, secondsLeft: clock.secondsLeft };
  }
  const responses = { ...saved.responses, [itemIds[saved.index]]: saved.draft };
  if (clock.finished) return { finished: true, responses };
  const phase: CarouselPhase = perItem === 2 && clock.index % 2 === 0 ? "view" : "respond";
  return { finished: false, progress: { index, phase, phaseStartedAt: clock.startedAt, responses, draft: "" }, secondsLeft: clock.secondsLeft };
}

interface CarouselRunnerProps {
  items: PracticeItem[];
  timing: CarouselTiming;
  onDone: (responses: Record<string, string>, reason: "finished" | "time_up") => void;
  /** Mock interview/conference: lets the student move on before the timer runs out. Timed psychology tests leave this off. */
  allowEarlyAdvance?: boolean;
  /** When the first item's clock started (ms); used for the saved draft. */
  startedAt?: number;
  /** Pick up a saved test (see resumeCarousel). */
  resume?: { progress: CarouselProgress; secondsLeft: number };
  /** Called after every change, so the session can keep a draft on the device. */
  onProgress?: (progress: CarouselProgress) => void;
  /**
   * What one item is called, singular and lower case ("word", "picture"). When given, the step uses the
   * Field Manual test layout (T123): "Word 13 of 30", a "0:09 left for this word" timer box and the prompt
   * in large serif type between two ink rules. Without it the step keeps the plain "Item N of M" layout.
   */
  noun?: string;
}

export function CarouselRunner({ items, timing, onDone, allowEarlyAdvance = false, startedAt, resume, onProgress, noun }: CarouselRunnerProps) {
  const firstPhase: CarouselPhase = timing.stimulusSeconds ? "view" : "respond";
  const [index, setIndex] = useState(resume?.progress.index ?? 0);
  const [phase, setPhase] = useState<CarouselPhase>(resume?.progress.phase ?? firstPhase);
  const [responses, setResponses] = useState<Record<string, string>>(resume?.progress.responses ?? {});
  const [draft, setDraft] = useState(resume?.progress.draft ?? "");
  // A resumed step opens with the time it had left, never a fresh clock.
  const [resumeSeconds, setResumeSeconds] = useState<number | null>(resume?.secondsLeft ?? null);
  const phaseStartedAt = useRef(resume?.progress.phaseStartedAt ?? startedAt ?? 0);

  const item = items[index];

  function report(next: Partial<CarouselProgress>) {
    onProgress?.({ index, phase, phaseStartedAt: phaseStartedAt.current, responses, draft, ...next });
  }

  function commitAndAdvance(reason: "finished" | "time_up") {
    const nextResponses = { ...responses, [item.id]: draft };

    if (index + 1 >= items.length) {
      onDone(nextResponses, reason);
      return;
    }

    phaseStartedAt.current = Date.now();
    setResumeSeconds(null);
    setResponses(nextResponses);
    setDraft("");
    setIndex((i) => i + 1);
    setPhase(firstPhase);
    report({ index: index + 1, phase: firstPhase, phaseStartedAt: phaseStartedAt.current, responses: nextResponses, draft: "" });
  }

  function handleExpire() {
    if (phase === "view") {
      phaseStartedAt.current = Date.now();
      setResumeSeconds(null);
      setPhase("respond");
      report({ phase: "respond", phaseStartedAt: phaseStartedAt.current });
      return;
    }
    commitAndAdvance("time_up");
  }

  function handleDraftChange(value: string) {
    setDraft(value);
    report({ draft: value });
  }

  const fullSeconds = phase === "view" ? (timing.stimulusSeconds ?? 0) : timing.responseSeconds;

  return (
    <CarouselStep
      key={`${item.id}-${phase}`}
      seconds={resumeSeconds ?? fullSeconds}
      fullSeconds={fullSeconds}
      onExpire={handleExpire}
      prompt={item.prompt}
      phase={phase}
      index={index}
      total={items.length}
      draft={draft}
      onDraftChange={handleDraftChange}
      onAdvance={allowEarlyAdvance && phase === "respond" ? () => commitAndAdvance("finished") : undefined}
      noun={noun}
    />
  );
}

interface CarouselStepProps {
  seconds: number;
  fullSeconds: number;
  onExpire: () => void;
  prompt: string;
  phase: CarouselPhase;
  index: number;
  total: number;
  draft: string;
  onDraftChange: (value: string) => void;
  onAdvance?: () => void;
  noun?: string;
}

function CarouselStep({
  seconds,
  fullSeconds,
  onExpire,
  prompt,
  phase,
  index,
  total,
  draft,
  onDraftChange,
  onAdvance,
  noun,
}: CarouselStepProps) {
  const secondsLeft = useCountdown(seconds, onExpire);
  const isLast = index + 1 >= total;

  return (
    <div className="flex flex-col gap-4">
      {noun ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="label-muted">
            {noun.charAt(0).toUpperCase() + noun.slice(1)} {index + 1} of {total}
          </span>
          <span aria-live="off" className="rounded-control border border-hairline px-3 py-1.5 text-[15px] font-semibold text-ink tabular-nums">
            {mmss(secondsLeft)} left for this {noun}
          </span>
          <TimeAnnouncer secondsLeft={secondsLeft} totalSeconds={fullSeconds} announceEnd={phase === "respond" && isLast} />
        </div>
      ) : (
        <div className="flex items-center justify-between text-sm text-ink-secondary">
          <span>
            Item {index + 1} of {total}
          </span>
          <span aria-live="off" className="tabular-nums">
            {secondsLeft}s left
          </span>
          <TimeAnnouncer secondsLeft={secondsLeft} totalSeconds={fullSeconds} announceEnd={phase === "respond" && isLast} />
        </div>
      )}
      {noun ? (
        <p className={`border-y-2 border-ink px-2 py-8 text-center font-[family-name:var(--font-serif)] font-bold text-ink ${prompt.length <= 24 ? "text-[32px] sm:text-[44px]" : "text-[19px] leading-relaxed sm:text-[22px]"}`}>{prompt}</p>
      ) : (
        <div className="glass-regular px-6 py-8 text-center text-ink">{prompt}</div>
      )}
      {phase === "respond" ? (
        <Textarea
          autoFocus
          aria-label={`Your response to item ${index + 1}`}
          placeholder="Type your response…"
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          className="min-h-32"
        />
      ) : (
        <p className="text-center text-sm text-ink-secondary">
          Read the scene. The writing window opens automatically.
        </p>
      )}
      {onAdvance && (
        <Button type="button" size="sm" onClick={onAdvance} className="min-h-11 self-end">
          {isLast ? "Finish" : "Next question"}
        </Button>
      )}
    </div>
  );
}
