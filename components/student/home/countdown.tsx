import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { WeeksBar } from "@/components/charts/small-visuals";
import { dateWithYear } from "@/lib/student/home-format";

// The SSB countdown beside the greeting. It only counts down to a date the student saved in their
// profile; with none (or a date that has passed) it asks for one instead of showing a made-up number.
export function Countdown({ targetSsbDate, daysToTarget }: { targetSsbDate: string | null; daysToTarget: number | null }) {
  if (targetSsbDate && daysToTarget !== null && daysToTarget >= 0) {
    return (
      <div className="rounded-panel border border-l-4 border-hairline border-l-ink bg-white px-6 py-5">
        <div className="flex items-center gap-5">
          <div className="flex flex-col">
            <span className="font-[family-name:var(--font-serif)] text-[44px] leading-none font-bold text-ink">{daysToTarget === 0 ? "Today" : daysToTarget}</span>
            <span className="text-[13px] text-ink-secondary">{daysToTarget === 0 ? "is your SSB" : daysToTarget === 1 ? "day to go" : "days to go"}</span>
          </div>
          <div className="flex flex-col gap-1 border-l border-(--rule) pl-5">
            <span className="label-muted">Your SSB</span>
            <span className="text-[16px] font-semibold text-ink">{dateWithYear(targetSsbDate)}</span>
            <Link href="/student/profile" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-accent no-underline hover:underline">
              Change date
            </Link>
          </div>
        </div>
        <WeeksBar daysToTarget={daysToTarget} />
      </div>
    );
  }
  const passed = targetSsbDate !== null && daysToTarget !== null && daysToTarget < 0;
  return (
    <div className="flex items-center gap-4 rounded-panel border border-dashed border-ink-secondary/50 bg-white px-5 py-4">
      <p className="text-[14px] leading-snug text-ink-secondary">
        <span className="block font-semibold text-ink">{passed ? "Your SSB date has passed" : "When is your SSB?"}</span>
        {passed ? "Choose a new date to count down to." : "Add the date and we'll count down to it."}
      </p>
      <Link href="/student/profile" className="ml-auto inline-flex min-h-11 items-center text-sm font-semibold whitespace-nowrap text-brand-accent no-underline hover:underline">
        {passed ? "Change date" : "Add date"}
      </Link>
    </div>
  );
}
