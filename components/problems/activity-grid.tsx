import { cn } from "cn";

// Last 12 weeks of problem-set activity, one square per IST day (oldest first,
// filled column by column). The summary sentence carries the meaning; the
// squares are a visual aid with a per-day title.
export function ActivityGrid({ days }: { days: { day: string; count: number }[] }) {
  const active = days.filter((d) => d.count > 0).length;
  const total = days.reduce((n, d) => n + d.count, 0);
  const level = (n: number) => (n === 0 ? 0 : n < 3 ? 1 : n < 8 ? 2 : 3);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-[15px] text-ink-secondary">
        {active === 0 ? "No answers in the last 12 weeks yet." : `${total} ${total === 1 ? "answer" : "answers"} on ${active} ${active === 1 ? "day" : "days"} in the last 12 weeks.`} Each square is a day; darker means more answers.
      </p>
      <div aria-hidden="true" className="grid w-fit max-w-full grid-flow-col grid-rows-7 gap-1 overflow-x-auto">
        {days.map((d) => (
          <span
            key={d.day}
            title={`${d.day}: ${d.count} ${d.count === 1 ? "answer" : "answers"}`}
            className={cn(
              "size-3 rounded-[2px] sm:size-3.5",
              ["bg-(--rule)", "bg-brand-accent/30", "bg-brand-accent/60", "bg-brand-accent"][level(d.count)],
            )}
          />
        ))}
      </div>
    </div>
  );
}
