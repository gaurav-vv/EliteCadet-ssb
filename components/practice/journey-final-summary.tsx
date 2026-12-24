import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { JourneyProgressRing } from "@/components/practice/journey-progress-ring";
import { StepCircle } from "@/components/ui/step-circle";
import type { BankProgress, JourneyDayProgress } from "@/types/practice";

export function JourneyFinalSummary({ overall, days }: { overall: BankProgress; days: JourneyDayProgress[] }) {
  return (
    <div className="flex flex-col gap-6">
      <div className="rounded-panel border border-hairline bg-white px-5 py-6 sm:px-8">
        <JourneyProgressRing progress={overall} />
      </div>
      <section aria-labelledby="journey-days" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
        <p className="label-muted">Day by day</p>
        <h2 id="journey-days" className="text-[21px] font-bold text-ink sm:text-[24px]">
          The five SSB days
        </h2>
        <ol className="ruled flex flex-col">
          {days.map((day) => {
            const percent = day.total > 0 ? Math.round((day.done / day.total) * 100) : 0;
            const finished = day.total > 0 && day.done >= day.total;
            return (
              <li key={day.dayId}>
                <Link href={`/student/practice/${day.dayId}`} className="group flex gap-4 py-4 text-ink no-underline">
                  <StepCircle n={day.dayNumber} tone={finished ? "done" : "default"} />
                  <span className="flex min-w-0 flex-1 flex-col gap-2">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <span className="text-[16px] font-semibold text-ink group-hover:underline">
                        Day {day.dayNumber} · {day.title}
                      </span>
                      <span className="text-[14px] text-ink-secondary">{day.total > 0 ? `${day.done} of ${day.total} done` : "No practice questions"}</span>
                    </span>
                    {day.total > 0 && (
                      <span aria-hidden="true" className="fm-track block">
                        <span className="fm-track-fill block" style={{ width: `${percent}%` }} />
                      </span>
                    )}
                  </span>
                  <ChevronRight aria-hidden="true" size={18} className="shrink-0 self-center text-ink-secondary" />
                </Link>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
