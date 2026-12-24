import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { LecturetteRunner } from "@/components/practice/lecturette-runner";
import { FeedbackStatus } from "@/components/psychology/feedback-status";
import { getMyPsychologyHistory } from "@/lib/server/ai/feedback";
import { dealLecturetteTopics } from "@/lib/server/practice/lecturette";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Lecturette" };
export const dynamic = "force-dynamic";

const FEEDBACK = { ready: "Feedback ready", pending: "Feedback on its way", unavailable: "Feedback unavailable", none: "No feedback" } as const;

export default async function LecturettePage() {
  const [deal, history] = await Promise.all([dealLecturetteTopics(), getMyPsychologyHistory(10, ["lecturette"])]);
  const recent = history.ok && history.data ? history.data : [];
  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <Link href="/student/practice/day-3" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
        ← Day 3 · GTO
      </Link>
      <header className="flex max-w-[760px] flex-col gap-2 sm:gap-2.5">
        <p className="eyebrow">Step 2 · Practise · Day 3 of 5</p>
        <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">Lecturette</h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Pick a topic, prepare for three minutes, then speak aloud for about three minutes.</p>
      </header>

      <div className="grid gap-5 sm:gap-8 lg:grid-cols-3 lg:items-start">
        <section aria-label="Lecturette practice" className="flex flex-col rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8 lg:col-span-2">
          {!deal.ok || !deal.data ? (
            <RetryErrorState message={deal.error?.message ?? "We couldn't load the topics. Please try again."} />
          ) : deal.data.length === 0 ? (
            <p className="py-6 text-center text-[15px] text-ink-secondary">No topics are available yet. Check back soon.</p>
          ) : (
            <LecturetteRunner topics={deal.data} />
          )}
        </section>

        <div className="flex flex-col gap-5 sm:gap-8">
          <section aria-labelledby="lec-tip" className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
            <p className="label-muted">Good to know</p>
            <h2 id="lec-tip" className="text-[20px] leading-snug font-bold text-ink">
              Practise alone, then in front of people
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary">
              This helps you plan and pace a talk. At the SSB you speak to the whole group, so also rehearse aloud in front of friends or your batch.
            </p>
          </section>

          {recent.length > 0 && (
            <section aria-labelledby="lec-history" className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:px-7 sm:pt-7 sm:pb-3">
              <p className="label-muted">History</p>
              <h2 id="lec-history" className="text-[20px] font-bold text-ink">
                Your recent Lecturettes
              </h2>
              <ul className="ruled flex flex-col">
                {recent.map((h) => (
                  <li key={h.id}>
                    <Link href={`/student/practice/lecturette/results/${h.id}`} className="flex min-h-16 items-center gap-3 text-ink no-underline hover:bg-(--tint-selected)">
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-[15px] font-semibold">{formatIstDay(h.submittedAt)}</span>
                        <FeedbackStatus status={h.feedback} labels={FEEDBACK} />
                      </span>
                      <ArrowRight aria-hidden="true" size={16} className="shrink-0 text-ink-secondary" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
