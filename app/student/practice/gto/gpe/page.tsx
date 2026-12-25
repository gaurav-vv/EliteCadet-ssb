import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { GpeRunner } from "@/components/practice/gpe-runner";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageHeader } from "@/components/ui/page-header";
import { getMyPsychologyHistory } from "@/lib/server/ai/feedback";
import { getGpeScenarios } from "@/lib/server/practice/gto";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Group Planning Exercise" };

const FEEDBACK: Record<string, string> = { ready: "Feedback ready", pending: "Feedback on its way", unavailable: "Feedback unavailable", none: "No feedback" };

export default async function GpePage() {
  const [scenarios, history] = await Promise.all([getGpeScenarios(), getMyPsychologyHistory(10, ["gpe"])]);
  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/student/practice/gto" className="text-xs text-brand-accent hover:underline">
        ← GTO preparation
      </Link>
      <PageHeader eyebrow="Practice · GTO" title="Group Planning Exercise" subtitle="Five minutes to read the situation, ten to write your own plan. Then feedback on your priorities, resources, timings and clarity." />
      <p className="rounded-control border border-hairline bg-white px-4 py-3 text-[13px] text-ink-secondary">
        At the SSB your written plan is followed by a group discussion to agree one plan. Practise that part with real people — your batch or friends.
      </p>
      {!scenarios.ok || !scenarios.data ? (
        <RetryErrorState message={scenarios.error?.message ?? "We couldn't load the situations. Please try again."} />
      ) : (
        <GpeRunner scenarios={scenarios.data} />
      )}
      {history.ok && history.data && history.data.length > 0 && (
        <section aria-labelledby="gpe-history" className="flex flex-col gap-3">
          <h2 id="gpe-history" className="text-[18px] font-semibold text-ink">Your recent plans</h2>
          <ListPanel>
            {history.data.map((h) => (
              <ListRow key={h.id} href={`/student/practice/gto/gpe/results/${h.id}`}>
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
