import Link from "next/link";
import { ArrowRight, MessagesSquare, Route } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { RetryLink } from "@/components/student/retry-link";
import { NextSteps } from "@/components/ui/next-steps";
import { BigStat, PageSection } from "@/components/ui/page-section";
import { todaySteps } from "@/lib/student/today";
import type { StudentDashboard } from "@/types/dashboards";

// The student's Home (2026-10-20): what to do today, in order, then how
// you're doing in three numbers, then two places to go. Nothing else.
// A number that couldn't load shows "—" with a retry, and a number that has
// nothing behind it yet says what starts it, never a 0 that reads like a score.
export function StudentHome({ d, nowIso }: { d: StudentDashboard; nowIso: string }) {
  const steps = todaySteps(d, nowIso);
  const stepsFailed = steps.length === 0 && d.stepsIncomplete;
  return (
    <div className="flex flex-col gap-6">
      <PageSection
        headingLevel={1}
        eyebrow="Today"
        title={`Welcome back, ${d.firstName}`}
        intro={steps.length > 0 ? `${steps.length === 1 ? "One step" : `${steps.length} steps`} for today, in order. Do the first one now.` : undefined}
      >
        {stepsFailed ? (
          <RetryErrorState message="We couldn't load today's steps. Please try again." />
        ) : (
          <NextSteps steps={steps} doneText="You're all done for today. Come back tomorrow, or practise anything from the Practice tab." />
        )}
        {!stepsFailed && d.stepsIncomplete && (
          <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-ink-secondary">
            Some of today&apos;s steps couldn&apos;t load. <RetryLink />
          </p>
        )}
      </PageSection>

      <PageSection
        tone="grey"
        eyebrow="Your progress"
        title="How you're doing"
        action={
          <Link href="/student/me" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-accent no-underline hover:underline">
            See everything <ArrowRight aria-hidden="true" size={16} />
          </Link>
        }
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <StreakStat days={d.streakDays} />
          {d.hasAcademy ? <ReviewsStat count={d.summary.reviewedCount} /> : <SolvedStat solved={d.problemsSolved} />}
          <AreasStat readiness={d.readiness} />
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

const NOT_LOADED = "—";

/** A BigStat with one short line under it: what starts the number, or a retry when it failed. */
function HomeStat({ value, label, note, failed = false }: { value: string; label: string; note?: string; failed?: boolean }) {
  return (
    <div className="flex flex-col gap-1">
      <BigStat value={value} label={label} />
      {failed ? (
        <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-ink-secondary">
          Couldn&apos;t load. <RetryLink />
        </p>
      ) : (
        note && <p className="text-[13px] text-ink-secondary">{note}</p>
      )}
    </div>
  );
}

function StreakStat({ days }: { days: number | null }) {
  if (days === null) return <HomeStat value={NOT_LOADED} label="Practice streak" failed />;
  if (days === 0) return <HomeStat value={NOT_LOADED} label="Practice streak" note="Answer one question to start a streak." />;
  return <HomeStat value={days === 1 ? "1 day" : `${days} days`} label="Practice streak" />;
}

function ReviewsStat({ count }: { count: number }) {
  if (count === 0) return <HomeStat value={NOT_LOADED} label="Reviews from your mentor" note="Submit an assessment to get your first review." />;
  return <HomeStat value={String(count)} label={count === 1 ? "Review from your mentor" : "Reviews from your mentor"} />;
}

function SolvedStat({ solved }: { solved: number | null }) {
  if (solved === null) return <HomeStat value={NOT_LOADED} label="Problems solved" failed />;
  if (solved === 0) return <HomeStat value={NOT_LOADED} label="Problems solved" note="Try today's problem in the Practice tab." />;
  return <HomeStat value={String(solved)} label={solved === 1 ? "Problem solved" : "Problems solved"} />;
}

function AreasStat({ readiness }: { readiness: StudentDashboard["readiness"] }) {
  const label = "Areas strong or improving";
  if (!readiness) return <HomeStat value={NOT_LOADED} label={label} failed />;
  const dims = readiness.dimensions;
  if (dims.length === 0 || dims.every((x) => x.state === "not_enough_evidence")) {
    return <HomeStat value={NOT_LOADED} label={label} note="Finish your starting-point check and some practice to see this." />;
  }
  const growing = dims.filter((x) => x.state === "strong" || x.state === "improving").length;
  return <HomeStat value={`${growing} of ${dims.length}`} label={label} />;
}
