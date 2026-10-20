import type { Metadata } from "next";
import Link from "next/link";
import { Info } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { LecturetteRunner } from "@/components/practice/lecturette-runner";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageHeader } from "@/components/ui/page-header";
import { getMyPsychologyHistory } from "@/lib/server/ai/feedback";
import { dealLecturetteTopics } from "@/lib/server/practice/lecturette";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Lecturette" };
export const dynamic = "force-dynamic";

const FEEDBACK: Record<string, string> = { ready: "Feedback ready", pending: "Feedback on its way", unavailable: "Feedback unavailable", none: "No feedback" };

export default async function LecturettePage() {
  const [deal, history] = await Promise.all([dealLecturetteTopics(), getMyPsychologyHistory(10, ["lecturette"])]);
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-10">
      <Link href="/student/practice/day-3" className="text-xs text-brand-accent hover:underline">
        ← Day 3 — GTO
      </Link>
      <PageHeader eyebrow="Practice · Day 3" title="Lecturette" subtitle="Pick a topic, prepare for three minutes, then speak aloud for about three minutes." />
      <p className="flex items-start gap-2 rounded-control border border-hairline bg-white px-4 py-3 text-[13px] text-ink-secondary">
        <Info aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
        <span>
          <strong className="text-ink">Practice on your own, then in front of people.</strong> This helps you plan and pace a talk. At the SSB you speak to the whole group, so also rehearse aloud in front of friends or your batch.
        </span>
      </p>
      {!deal.ok || !deal.data ? (
        <RetryErrorState message={deal.error?.message ?? "We couldn't load the topics. Please try again."} />
      ) : deal.data.length === 0 ? (
        <p className="text-sm text-ink-secondary">No topics are available yet.</p>
      ) : (
        <LecturetteRunner topics={deal.data} />
      )}
      {history.ok && history.data && history.data.length > 0 && (
        <section aria-labelledby="lec-history" className="flex flex-col gap-3">
          <h2 id="lec-history" className="text-[18px] font-semibold text-ink">Your recent Lecturettes</h2>
          <ListPanel>
            {history.data.map((h) => (
              <ListRow key={h.id} href={`/student/practice/lecturette/results/${h.id}`}>
                <span className="text-sm text-ink">{formatIstDay(h.submittedAt)}</span>
                <span className="text-[13px] text-ink-secondary">{FEEDBACK[h.feedback] ?? ""}</span>
              </ListRow>
            ))}
          </ListPanel>
        </section>
      )}
    </div>
  );
}
