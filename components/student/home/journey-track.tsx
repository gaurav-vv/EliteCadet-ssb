import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { ArrowRight, Check } from "lucide-react";
import { RetryLink } from "@/components/student/retry-link";
import { ProgressRing } from "@/components/charts/progress-ring";
import type { JourneyDayProgress, JourneyMission } from "@/types/practice";

type DayState = "done" | "here" | "todo" | "guides";

// Which day the student is on: the day of their next self-paced set, else the first unfinished day.
function currentDay(days: JourneyDayProgress[], mission: JourneyMission): number | null {
  if (mission && mission !== "all-done") return mission.dayNumber;
  return days.find((d) => d.total > 0 && d.done < d.total)?.dayNumber ?? null;
}

function stateOf(d: JourneyDayProgress, here: number | null): DayState {
  if (d.total === 0) return "guides";
  if (d.done >= d.total) return "done";
  return d.dayNumber === here ? "here" : "todo";
}

function countText(d: JourneyDayProgress, state: DayState): string {
  if (state === "guides") return "Guides and tasks";
  if (state === "done") return "All done";
  if (d.done === 0) return "Not started";
  return `${d.done} of ${d.total} questions`;
}

// One day as a ring that fills as the day's questions are answered; a finished day is solid with a tick.
function DayRing({ d, state, size, stroke }: { d: JourneyDayProgress; state: DayState; size: number; stroke: number }) {
  if (state === "done") {
    return (
      <span aria-hidden="true" className="flex shrink-0 items-center justify-center rounded-full bg-brand-accent text-white" style={{ width: size, height: size }}>
        <Check size={size * 0.42} strokeWidth={3} />
      </span>
    );
  }
  const pct = d.total > 0 ? Math.round((d.done / d.total) * 100) : 0;
  return (
    <ProgressRing pct={pct} size={size} stroke={stroke} label={`Day ${d.dayNumber}: ${pct}% done`}>
      <span className={state === "here" ? "text-brand-accent" : ""} style={{ fontSize: size * 0.3 }}>
        {d.dayNumber}
      </span>
    </ProgressRing>
  );
}

// The five SSB days as a track, with how much of each day's self-paced practice is done.
// A rail on desktop, a vertical list on phones. Only counts what the app really records.
export function JourneyTrack({ days, mission }: { days: JourneyDayProgress[] | null; mission: JourneyMission }) {
  if (!days) {
    return (
      <section aria-labelledby="journey-title" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white p-5 sm:p-8">
        <h2 id="journey-title" className="text-[22px] font-bold text-ink">
          Your SSB journey
        </h2>
        <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-secondary">
          We couldn&apos;t load your progress through the five days. <RetryLink />
        </p>
      </section>
    );
  }
  const here = currentDay(days, mission);
  const allDone = days.some((d) => d.total > 0) && days.every((d) => d.total === 0 || d.done >= d.total);
  const intro = here ? `Each ring fills as you answer. You're on Day ${here}.` : allDone ? "Every self-paced part is done. Open any day from Practice to go over it again." : "Each day of the SSB, in order. Start at Day 1.";
  return (
    <section aria-labelledby="journey-title" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-2xl flex-col gap-1.5">
          <p className="eyebrow">Your SSB journey</p>
          <h2 id="journey-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
            The five days, as you&apos;ve practised them
          </h2>
          <p className="text-[15px] text-ink-secondary">{intro}</p>
        </div>
        <Link href="/student/practice" className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          Open Practice <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
      <ol className="journey-track" aria-label="The five SSB days">
        {days.map((d) => {
          const state = stateOf(d, here);
          const count = countText(d, state);
          return (
            <li key={d.dayId}>
              <Link
                href={`/student/practice/${d.dayId}`}
                aria-label={`Day ${d.dayNumber}: ${d.title}. ${count}${state === "here" ? ". You are here" : ""}`}
                aria-current={state === "here" ? "step" : undefined}
                className="grid min-h-11 grid-cols-[44px_1fr_auto] items-center gap-3 py-2.5 no-underline md:flex md:flex-col md:items-center md:gap-2.5 md:px-2 md:text-center"
              >
                <span className="md:hidden">
                  <DayRing d={d} state={state} size={44} stroke={5} />
                </span>
                <span className="hidden bg-white px-1.5 md:block">
                  <DayRing d={d} state={state} size={72} stroke={8} />
                </span>
                <span className="flex flex-col gap-0.5 md:items-center md:gap-2">
                  <span className="hidden label-muted md:block" data-here={state === "here"}>
                    Day {d.dayNumber}
                    {state === "here" ? " · You're here" : ""}
                  </span>
                  <span className={state === "here" || state === "done" ? "text-[15px] font-semibold text-ink" : "text-[15px] text-ink"}>{d.title}</span>
                  {state === "here" && <span className="label-muted text-brand-accent! md:hidden">You&apos;re here</span>}
                </span>
                <span className="hidden text-[13px] text-ink-secondary md:block">{count}</span>
                <span className="text-[13px] text-ink-secondary md:hidden">{state === "here" ? `${d.done} of ${d.total}` : count}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
