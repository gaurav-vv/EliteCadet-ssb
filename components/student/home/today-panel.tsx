import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { RetryLink } from "@/components/student/retry-link";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { STEP_VERB, type StepKind, type TodayStep } from "@/lib/student/today";

const FIRST_ACTION: Record<StepKind, string> = { submit: "Open", join: "Join the session", read: "Read it", practise: "Start", do: "Continue" };
const OTHER_ACTION: Record<StepKind, string> = { submit: "Open", join: "Join", read: "Read it", practise: "Open", do: "Open" };

// "What to do next": the first step is the one warm "do this first" card with the screen's single
// filled button; the rest are ruled rows with outline buttons (AGENTS.md §7.0).
export function TodayPanel({ steps, failed, incomplete }: { steps: TodayStep[]; failed: boolean; incomplete: boolean }) {
  return (
    <section aria-labelledby="today-title" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white p-5 sm:p-8">
      <div className="flex flex-col gap-1.5">
        <p className="label-muted">{steps.length > 0 ? `Today · ${steps.length === 1 ? "1 step" : `${steps.length} steps`}` : "Today"}</p>
        <h2 id="today-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          What to do next
        </h2>
      </div>
      {failed ? (
        <RetryErrorState message="We couldn't load today's steps. Please try again." />
      ) : steps.length === 0 ? (
        <p className="rounded-card bg-surface-base px-5 py-4 text-sm text-ink">You&apos;re all done for today. Come back tomorrow, or practise anything from the Practice tab.</p>
      ) : (
        <ol className="flex flex-col">
          {steps.map((s, i) => (i === 0 ? <FirstStep key={s.href} step={s} /> : <OtherStep key={s.href} step={s} n={i + 1} />))}
        </ol>
      )}
      {!failed && incomplete && (
        <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-ink-secondary">
          Some of today&apos;s steps couldn&apos;t load. <RetryLink />
        </p>
      )}
    </section>
  );
}

const isSetup = (s: TodayStep) => s.href === "/student/diagnostic" || s.href === "/onboarding";

function FirstStep({ step }: { step: TodayStep }) {
  const pct = step.progress && step.progress.total > 0 ? Math.round((step.progress.done / step.progress.total) * 100) : null;
  return (
    <li className="do-first flex gap-4 p-5 sm:gap-5 sm:p-7">
      <StepCircle tone="first" size="lg">
        1
      </StepCircle>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <p className="label-warm">Do this first · {step.where ?? (isSetup(step) ? "Set up" : STEP_VERB[step.kind])}</p>
        <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[24px]">{step.title}</p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">{step.why}</p>
        {pct !== null && step.progress && (
          <div className="flex items-center gap-3.5">
            <div className="progress-warm max-w-[360px] flex-1" role="progressbar" aria-label="Progress in this practice set" aria-valuemin={0} aria-valuemax={step.progress.total} aria-valuenow={step.progress.done}>
              <i style={{ width: `${pct}%` }} />
            </div>
            <span className="text-sm font-semibold text-ink">
              {step.progress.done} of {step.progress.total}
            </span>
          </div>
        )}
        <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-2">
          <Button asChild size="primary" className="w-full no-underline sm:w-fit">
            <Link href={step.href}>
              {step.progress ? "Continue" : FIRST_ACTION[step.kind]}
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </Button>
          {step.progress && <span className="text-sm text-ink-secondary">Opens at your first unanswered question</span>}
        </div>
      </div>
    </li>
  );
}

function OtherStep({ step, n }: { step: TodayStep; n: number }) {
  return (
    <li className="border-b border-(--rule) last:border-b-0">
      <div className="flex flex-col gap-3 px-1 py-5 sm:flex-row sm:items-center sm:gap-5 sm:px-2">
        <div className="flex min-w-0 flex-1 gap-4">
          <StepCircle>{n}</StepCircle>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="label-muted">
              Step {n} · {STEP_VERB[step.kind]}
            </p>
            <p className="text-[17px] font-semibold text-ink">{step.title}</p>
            <p className="text-[14px] leading-snug text-ink-secondary">{step.why}</p>
          </div>
        </div>
        <Button asChild size="primary" variant="outline" className="ml-13 w-fit shrink-0 no-underline sm:ml-0 border-brand-accent bg-white text-brand-accent hover:bg-(--tint-selected) hover:text-brand-accent">
          <Link href={step.href}>{OTHER_ACTION[step.kind]}</Link>
        </Button>
      </div>
    </li>
  );
}
