import Link from "next/link";
import { ArrowRight, MessagesSquare, Route } from "lucide-react";
import { NextSteps } from "@/components/ui/next-steps";
import { BigStat, PageSection } from "@/components/ui/page-section";
import { todaySteps } from "@/lib/student/today";
import type { StudentDashboard } from "@/types/dashboards";

// The student's Home (2026-10-20): what to do today, in order, then how
// you're doing in three numbers, then two places to go. Nothing else.
export function StudentHome({ d, nowIso }: { d: StudentDashboard; nowIso: string }) {
  const steps = todaySteps(d, nowIso);
  const growing = d.readiness ? d.readiness.dimensions.filter((x) => x.state === "strong" || x.state === "improving").length : 0;
  return (
    <div className="flex flex-col gap-6">
      <PageSection headingLevel={1} eyebrow="Today" title={`Welcome back, ${d.firstName}`} intro={steps.length > 0 ? `${steps.length === 1 ? "One step" : `${steps.length} steps`} for today, in order. Do the first one now.` : undefined}>
        <NextSteps steps={steps} doneText="You're all done for today. Come back tomorrow, or practise anything from the Practice tab." />
      </PageSection>

      <PageSection tone="grey" eyebrow="Your progress" title="How you're doing" action={<Link href="/student/me" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-accent no-underline hover:underline">See everything <ArrowRight aria-hidden="true" size={16} /></Link>}>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <BigStat value={d.streakDays === 1 ? "1 day" : `${d.streakDays} days`} label="Practice streak" />
          <BigStat value={String(d.summary.reviewedCount)} label={d.summary.reviewedCount === 1 ? "Review from your mentor" : "Reviews from your mentor"} />
          <BigStat value={`${growing} of 7`} label="Areas strong or improving" />
        </div>
      </PageSection>

      <div className="grid gap-4 sm:grid-cols-2">
        <Link href="/student/mentor" className="flex items-center gap-4 rounded-card border border-hairline bg-white p-5 no-underline hover:bg-surface-base">
          <MessagesSquare aria-hidden="true" size={22} className="shrink-0 text-brand-accent" />
          <span className="flex flex-col">
            <span className="font-semibold text-ink">Ask the AI Mentor</span>
            <span className="text-[13px] text-ink-secondary">Questions about the SSB or your plan.</span>
          </span>
        </Link>
        <Link href="/student/roadmap" className="flex items-center gap-4 rounded-card border border-hairline bg-white p-5 no-underline hover:bg-surface-base">
          <Route aria-hidden="true" size={22} className="shrink-0 text-brand-accent" />
          <span className="flex flex-col">
            <span className="font-semibold text-ink">Your plan</span>
            <span className="text-[13px] text-ink-secondary">Where you are and what comes next.</span>
          </span>
        </Link>
      </div>
    </div>
  );
}
