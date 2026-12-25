import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { ArrowRight, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { BigStat } from "@/components/ui/page-section";
import { StepCircle } from "@/components/ui/step-circle";
import { mentorSteps } from "@/lib/mentor/today";
import { formatIstTimeRange } from "@/lib/server/sessions/validation";
import type { NextStep } from "@/components/ui/next-steps";
import type { MentorDashboard } from "@/types/dashboards";

// The mentor's Home (Field Manual, T123, owner-approved 2026-12-24): what needs you today, in order,
// then your batches in three numbers and who is flagged. Only this mentor's batches (specs.md §8a.4e).
const actionFor = (href: string) =>
  href.startsWith("/mentor/sessions")
    ? "Open session"
    : href.startsWith("/mentor/evaluations")
      ? "Start reviewing"
      : href.startsWith("/mentor/questions")
        ? "Answer questions"
        : "Open mentees";

export function MentorHome({
  d,
  openQuestions,
}: {
  d: MentorDashboard;
  openQuestions: number;
}) {
  const steps = mentorSteps(d, openQuestions, formatIstTimeRange);
  return (
    <div className="field-manual flex flex-col gap-6 sm:gap-8">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Today</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Welcome back, {d.firstName}
        </h1>
        <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          {d.menteeCount === 0
            ? "Nothing is waiting for you yet."
            : steps.length > 0
              ? `${steps.length === 1 ? "One thing needs" : `${steps.length} things need`} you today, in order. Start with the first.`
              : "Nothing needs you right now. Reviews, questions and sessions will show up here."}
        </p>
      </div>

      {d.menteeCount === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<Users aria-hidden="true" size={22} />}
            title="You're not on a batch yet"
            description="Your academy admin assigns mentors to batches. Those students appear here."
          />
        </div>
      ) : (
        steps.length > 0 && (
          <ol className="flex flex-col gap-3" aria-label="Today's steps">
            {steps.map((s, i) =>
              i === 0 ? (
                <FirstStep key={s.href} step={s} />
              ) : (
                <OtherStep key={s.href} step={s} n={i + 1} />
              ),
            )}
          </ol>
        )
      )}

      {d.menteeCount > 0 && (
        <section
          aria-labelledby="batches-title"
          className="flex flex-col gap-6 rounded-panel border border-hairline bg-white p-5 sm:p-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-col gap-1.5">
              <p className="eyebrow">Your batches</p>
              <h2
                id="batches-title"
                className="text-[22px] font-bold text-ink sm:text-[26px]"
              >
                How your mentees are doing
              </h2>
            </div>
            <Link
              href="/mentor/mentees"
              className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-brand-accent no-underline hover:underline"
            >
              All mentees <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-8">
            <BigStat
              value={String(d.menteeCount)}
              label={d.menteeCount === 1 ? "Mentee" : "Mentees"}
            />
            <BigStat
              value={String(d.sessionsNext7Days)}
              label="Sessions in the next 7 days"
            />
            <BigStat
              value={d.avgScorePct === null ? "—" : `${d.avgScorePct}%`}
              label="Average reviewed score"
            />
          </div>
          {d.attention.length > 0 && (
            <div className="flex flex-col">
              <h3 className="label-muted mb-1">Flagged for a look</h3>
              <ul>
                {d.attention.map((a) => (
                  <li key={a.studentId} className="border-t border-(--rule)">
                    <Link
                      href={`/mentor/mentees/${a.studentId}`}
                      className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3.5 no-underline hover:bg-(--tint-selected)"
                    >
                      <span className="text-[15.5px] font-semibold text-ink">
                        {a.name}
                      </span>
                      <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#a14b05]">
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-full bg-[#a14b05]"
                        />
                        {a.reason}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

function FirstStep({ step }: { step: NextStep }) {
  return (
    <li className="do-first flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
      <div className="flex min-w-0 flex-1 gap-4">
        <StepCircle tone="first" size="lg">
          1
        </StepCircle>
        <div className="flex min-w-0 flex-col gap-1.5">
          <p className="label-warm">1 · Do this first</p>
          <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[23px]">
            {step.title}
          </p>
          <p className="text-[15px] leading-relaxed text-ink-secondary">
            {step.why}
          </p>
        </div>
      </div>
      <Button
        asChild
        size="primary"
        className="w-full no-underline sm:w-fit sm:shrink-0"
      >
        <Link href={step.href}>
          {actionFor(step.href)}
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </Button>
    </li>
  );
}

function OtherStep({ step, n }: { step: NextStep; n: number }) {
  return (
    <li className="flex flex-col gap-3 rounded-card border border-hairline bg-white p-5 sm:flex-row sm:items-center sm:gap-5 sm:px-6">
      <div className="flex min-w-0 flex-1 gap-4">
        <StepCircle>{n}</StepCircle>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-[17px] font-semibold text-ink">{step.title}</p>
          <p className="text-[14.5px] leading-snug text-ink-secondary">
            {step.why}
          </p>
        </div>
      </div>
      <Button
        asChild
        size="primary"
        variant="outline"
        className="w-full border-brand-accent bg-white text-brand-accent no-underline hover:bg-(--tint-selected) hover:text-brand-accent sm:w-fit sm:shrink-0"
      >
        <Link href={step.href}>{actionFor(step.href)}</Link>
      </Button>
    </li>
  );
}
