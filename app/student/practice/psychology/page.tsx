import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FeedbackStatus } from "@/components/psychology/feedback-status";
import { dottedTitle, shortTitle, testMeta } from "@/components/psychology/test-copy";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { getMyPsychologyHistory } from "@/lib/server/ai/feedback";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { PSYCHOLOGY_ACTIVITIES } from "@/lib/practice/activities";
import { timingFor } from "@/lib/practice/config";
import { getBankCounts, getBankTimings } from "@/lib/server/practice/service";

export const metadata: Metadata = { title: "Psychology" };

const HISTORY_LABELS = { ready: "Feedback ready", pending: "Feedback coming", unavailable: "No AI feedback" } as const;

export default async function PsychologyPage() {
  // Item counts are the banks' real counts (0014), never a fixed figure.
  const slugs = PSYCHOLOGY_ACTIVITIES.map((a) => a.testType);
  const [counts, timings, history] = await Promise.all([getBankCounts(slugs), getBankTimings(slugs), getMyPsychologyHistory(10)]);
  const recent = history.ok && history.data ? history.data : [];

  // The one filled button: the first test, in SSB order, with no recent attempt.
  const tried = new Set(recent.map((a) => a.test));
  const nextTest = PSYCHOLOGY_ACTIVITIES.find((a) => !tried.has(a.testType))?.testType ?? PSYCHOLOGY_ACTIVITIES[0].testType;

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <Link href="/student/practice" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
        ← Practice centre
      </Link>
      <header className="flex max-w-[760px] flex-col gap-2 sm:gap-2.5">
        <p className="eyebrow">Step 2 · Practise · Day 2 of 5</p>
        <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">Psychology tests</h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Four tests in the same format as the SSB. Read a test&apos;s instructions before you start: its timer can&apos;t be paused.
        </p>
      </header>

      <div className="grid gap-5 sm:gap-8 lg:grid-cols-3 lg:items-start">
        <section aria-labelledby="psych-tests" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-3 sm:p-8 lg:col-span-2">
          <p className="label-muted">In SSB order · {PSYCHOLOGY_ACTIVITIES.length} tests</p>
          <h2 id="psych-tests" className="text-[21px] font-bold text-ink sm:text-[24px]">
            Choose a test
          </h2>
          <ol className="ruled flex flex-col">
            {PSYCHOLOGY_ACTIVITIES.map((activity, i) => {
              const short = shortTitle(activity.title);
              const primary = activity.testType === nextTest;
              return (
                <li key={activity.testType} className="flex flex-col gap-3 py-[18px] sm:flex-row sm:items-start sm:gap-[18px] sm:px-1 sm:py-[22px]">
                  <div className="flex min-w-0 flex-1 gap-3.5 sm:gap-[18px]">
                    <StepCircle n={i + 1} />
                    <div className="flex min-w-0 flex-col gap-1.5">
                      <p className="label-muted">{testMeta(activity.testType, counts[activity.testType] ?? 0, timingFor(activity.testType, timings[activity.testType]))}</p>
                      <p className="text-[17px] font-semibold text-ink sm:text-[18px]">{dottedTitle(activity.title)}</p>
                      <p className="text-[15px] leading-normal text-ink-secondary">{activity.description}</p>
                    </div>
                  </div>
                  <Button asChild size="primary" variant={primary ? "default" : "outline"} className="ml-[50px] w-fit no-underline sm:ml-0">
                    <Link href={`/student/practice/psychology/${activity.testType}`}>Open {short}</Link>
                  </Button>
                </li>
              );
            })}
          </ol>
        </section>

        <section aria-labelledby="psych-rules" className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-3 sm:p-7">
          <p className="label-muted">Before you start</p>
          <h2 id="psych-rules" className="text-[20px] font-bold text-ink">
            How the tests run
          </h2>
          <ul className="ruled flex flex-col text-[15px] leading-normal text-ink">
            <li className="py-3">The timer starts when you press Start and can&apos;t be paused.</li>
            <li className="py-3">Answers are kept on this device as you go. After a reload you pick up where you stopped — the timer keeps running.</li>
            <li className="pt-3 lg:pb-0">When you send your answers you get AI-assisted feedback on the patterns in them. Your mentor can see it too.</li>
          </ul>
        </section>
      </div>

      {recent.length > 0 && (
        <section aria-labelledby="psych-recent" className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:gap-3 sm:p-8">
          <p className="label-muted">History · Last 10</p>
          <h2 id="psych-recent" className="text-[20px] font-bold text-ink sm:text-[24px]">
            Your recent tests
          </h2>
          <p className="text-[15px] text-ink-secondary">Open one to read its feedback and your answers.</p>
          <ul className="ruled flex flex-col">
            {recent.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/student/practice/psychology/results/${a.id}`}
                  className="flex min-h-[72px] items-center gap-3 text-ink no-underline hover:bg-(--tint-selected) sm:min-h-16 sm:gap-6 sm:px-1"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-6">
                    <span className="text-[16px] font-semibold sm:w-16">{shortTitle(a.title)}</span>
                    <span className="text-[14px] text-ink-secondary sm:text-[15px]">
                      {formatIstDay(a.submittedAt)} · {a.answered} of {a.total} answered
                    </span>
                  </span>
                  <FeedbackStatus status={a.feedback} labels={HISTORY_LABELS} />
                  <ArrowRight aria-hidden="true" size={16} className="shrink-0 text-ink-secondary" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
