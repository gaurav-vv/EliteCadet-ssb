import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import type { TodayStep } from "@/lib/student/today";
import { cn } from "cn";

// "1 → 2 → 3": today's steps in order, the first one highlighted with a
// single clear button (the owner's step-by-step pattern).
export function TodaySteps({ steps }: { steps: TodayStep[] }) {
  if (steps.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-card bg-surface-base px-5 py-4 text-sm text-ink">
        <CheckCircle2 aria-hidden="true" size={20} className="text-brand-accent" />
        You&apos;re all done for today. Come back tomorrow, or practise anything from the Practice tab.
      </div>
    );
  }
  return (
    <ol className="grid gap-4 md:grid-cols-3">
      {steps.map((s, i) => (
        <li key={s.href} className={cn("relative flex flex-col gap-3 rounded-card border p-5", i === 0 ? "border-(--accent-warm) bg-(--accent-warm-bg)" : "border-hairline bg-white")}>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold", i === 0 ? "bg-(--accent-warm) text-white" : "bg-surface-base text-ink")}>
              {i + 1}
            </span>
            <span className="eyebrow">{i === 0 ? `Step ${i + 1} · Start here` : `Step ${i + 1}`}</span>
          </div>
          <p className="text-[16px] font-semibold text-ink">{s.title}</p>
          <p className="text-[13px] text-ink-secondary">{s.why}</p>
          <Link
            href={s.href}
            className={cn(
              "mt-auto inline-flex min-h-11 w-fit items-center gap-2 rounded-button px-4 text-sm font-semibold no-underline",
              i === 0 ? "bg-brand-accent text-white hover:opacity-90" : "border border-hairline text-ink hover:bg-surface-base",
            )}
          >
            {i === 0 ? `Start step ${i + 1}` : "Open"}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </li>
      ))}
    </ol>
  );
}
