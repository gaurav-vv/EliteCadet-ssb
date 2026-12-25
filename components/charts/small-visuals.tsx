import { Check } from "lucide-react";
import { activityWeeks, streakWeek } from "@/lib/practice/centre";
import { leafParts } from "@/lib/student/home-format";
import { cn } from "cn";

// Small visual aids shared by the student Home and Practice. None invents data: each is drawn from
// a number the page already has, and the same number is written in words beside it.

/** The last seven days with the days of the current streak filled. */
export function WeekDots({ streak, today }: { streak: number; today: string }) {
  const week = streakWeek(streak, today);
  return (
    <ol className="flex gap-2" aria-label={streak === 0 ? "No streak yet" : `Practised on each of the last ${Math.min(streak, 7)} days`}>
      {week.map((d) => (
        <li key={d.day} className="flex flex-col items-center gap-1.5">
          <span aria-hidden="true" className={cn("flex size-[26px] items-center justify-center rounded-full", d.on ? "bg-brand-accent text-white" : "border-2 border-hairline")}>
            {d.on && <Check size={13} strokeWidth={3} />}
          </span>
          <span aria-hidden="true" className="label-muted text-[10px]!">
            {d.initial}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** `on` of `total` segments filled. */
export function SegmentBar({ on, total, label }: { on: number; total: number; label: string }) {
  return (
    <div role="img" aria-label={label} className="flex gap-1.5">
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={cn("h-2.5 flex-1 rounded-[3px]", i < on ? "bg-brand-accent" : "bg-(--rule)")} />
      ))}
    </div>
  );
}

/** One block per week left to the SSB, this week first. Hidden beyond 26 weeks, where blocks stop saying anything. */
export function WeeksBar({ daysToTarget }: { daysToTarget: number }) {
  if (daysToTarget < 0) return null;
  const weeks = Math.max(1, Math.ceil(daysToTarget / 7));
  if (weeks > 26) return null;
  return (
    <div className="mt-3">
      <div role="img" aria-label={`${weeks} ${weeks === 1 ? "week" : "weeks"} to go`} className="flex gap-1">
        {Array.from({ length: weeks }, (_, i) => (
          <i key={i} className={cn("h-3.5 flex-1 rounded-[3px]", i === 0 ? "bg-ink" : "bg-(--rule)")} />
        ))}
      </div>
      <p className="mt-1.5 flex justify-between text-[12px] text-ink-secondary">
        <span>This week</span>
        <span>
          {weeks} {weeks === 1 ? "week" : "weeks"} left
        </span>
      </p>
    </div>
  );
}

/** A calendar leaf for a date: month, day, weekday. */
export function CalendarLeaf({ iso }: { iso: string }) {
  const p = leafParts(iso);
  return (
    <span aria-hidden="true" className="flex w-16 shrink-0 flex-col overflow-hidden rounded-card border border-hairline bg-white text-center">
      <span className="bg-brand-accent py-1 font-[family-name:var(--font-label)] text-[11px] tracking-widest text-white">{p.month}</span>
      <span className="pt-1.5 font-[family-name:var(--font-serif)] text-[28px] leading-none font-bold text-ink">{p.day}</span>
      <span className="pb-2 text-[12px] text-ink-secondary">{p.weekday}</span>
    </span>
  );
}

const LEVEL = ["bg-(--rule)", "bg-[#c4d8cb]", "bg-[#79a58b]", "bg-brand-accent"];

/** Problems answered per day over the last few weeks, Monday first; darker means more. */
export function ActivityGrid({ days, today, weeks = 5 }: { days: { day: string; count: number }[]; today: string; weeks?: number }) {
  const cols = activityWeeks(days, today, weeks);
  const active = cols.flat().filter((c) => c.count > 0).length;
  return (
    <div role="img" aria-label={`You answered problems on ${active} of the last ${weeks} weeks' days`} className="flex gap-2">
      <div aria-hidden="true" className="flex flex-col gap-[5px] pr-1">
        {"MTWTFSS".split("").map((d, i) => (
          <span key={i} className="label-muted flex h-[22px] items-center text-[10px]!">
            {d}
          </span>
        ))}
      </div>
      {cols.map((week, w) => (
        <div key={w} aria-hidden="true" className="flex flex-col gap-[5px]">
          {week.map((c) => (
            <i key={c.day} className={cn("size-[22px] rounded-[5px]", c.future ? "bg-transparent" : LEVEL[Math.min(3, c.count)])} />
          ))}
        </div>
      ))}
    </div>
  );
}
