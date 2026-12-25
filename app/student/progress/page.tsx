import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ProgressBody, ProgressStats } from "@/components/progress/progress-views";
import { PageHeader } from "@/components/ui/page-header";
import { getActor } from "@/lib/server/auth/guard";
import { getMyProgress } from "@/lib/server/progress/service";
import { ReadinessProfileView } from "@/components/progress/readiness-profile";
import { getMyReadiness } from "@/lib/server/readiness/service";

export const metadata: Metadata = { title: "Progress" };

export default async function ProgressPage() {
  const now = new Date().toISOString();
  // getActor reuses the profile the layout already read (memoised per request).
  const [result, readiness, actor] = await Promise.all([getMyProgress(now), getMyReadiness(now), getActor()]);
  // Mentor-reviewed scores need an academy; a student who signed up on their own is told so.
  const noAcademy = actor !== null && !actor.profile.academyId;
  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader eyebrow="Me · Progress" title="Your progress" subtitle="Built only from real evidence: mentor reviews, AI practice feedback, practice, attendance and what you've read." />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load your progress. Please try again."} />
      ) : (
        <>
          <ProgressStats summary={result.data.summary} />
          {/* A failed readiness load says so (with a retry) instead of the block silently vanishing. */}
          {readiness.ok && readiness.data ? (
            <ReadinessProfileView profile={readiness.data} />
          ) : (
            <RetryErrorState message="We couldn't load your readiness profile. Your work is saved. Please try again." />
          )}
          {result.data.recommendations.length > 0 && (
            <section className="glass-regular rounded-card p-6">
              <h2 className="mb-3 text-[18px] font-semibold text-ink">Next steps</h2>
              <ul className="flex flex-col divide-y divide-hairline">
                {result.data.recommendations.map((r) => (
                  <li key={r.href + r.title}>
                    <Link href={r.href} className="flex min-h-11 items-center justify-between gap-3 py-2 text-[14px]">
                      <span>
                        <span className="block text-ink">{r.title}</span>
                        <span className="block text-[13px] text-ink-secondary">{r.reason}</span>
                      </span>
                      <ArrowRight aria-hidden="true" size={16} className="shrink-0 text-ink-secondary" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <ProgressBody progress={result.data} emptyHint={noAcademy ? "Scores here come from mentor-reviewed assessments, which come with an academy. Your practice still counts, so keep going on the Practice tab." : "Submit an assessment — your trend starts once your mentor reviews it."} />
        </>
      )}
    </div>
  );
}
