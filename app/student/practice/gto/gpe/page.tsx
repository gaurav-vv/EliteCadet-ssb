import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AttemptStatus, FEEDBACK_STATUS, PageIntro, SectionHead } from "@/components/gto-interview/page-parts";
import { GpeRunner } from "@/components/practice/gpe-runner";
import { getMyPsychologyHistory } from "@/lib/server/ai/feedback";
import { getGpeScenarios } from "@/lib/server/practice/gto";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Group Planning Exercise" };

export default async function GpePage() {
  const [scenarios, history] = await Promise.all([getGpeScenarios(), getMyPsychologyHistory(10, ["gpe"])]);
  const recent =
    history.ok && history.data && history.data.length > 0 ? (
      <section aria-labelledby="gpe-history" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white px-4 pt-5 pb-1.5 sm:gap-4 sm:p-8">
        <SectionHead id="gpe-history" label="History · last 10" title="Your recent plans" />
        <ul className="flex flex-col md:border-t md:border-ink">
          {history.data.map((h) => {
            const s = FEEDBACK_STATUS[h.feedback] ?? FEEDBACK_STATUS.none;
            return (
              <li key={h.id} className="border-t border-(--rule) md:border-t-0 md:border-b md:last:border-b-0">
                <Link href={`/student/practice/gto/gpe/results/${h.id}`} className="row-hover-tint flex min-h-16 items-center gap-2.5 py-2 text-ink no-underline md:grid md:min-h-[60px] md:grid-cols-[minmax(0,1fr)_220px_24px] md:gap-4 md:px-2">
                  <span className="flex min-w-0 flex-1 flex-col gap-1 md:contents">
                    <span className="text-[15px] font-semibold md:text-[16px]">{formatIstDay(h.submittedAt)}</span>
                    <AttemptStatus tone={s.tone} label={s.label} />
                  </span>
                  <span aria-hidden="true" className="text-ink-secondary">
                    →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    ) : null;

  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-7">
      <PageIntro back={{ href: "/student/practice/gto", label: "GTO preparation" }} eyebrow="Step 2 · Practise · Day 3 GTO" title="Group Planning Exercise" intro="Five minutes to read the situation, ten to write your own plan. Then feedback on your priorities, resources, timings and clarity." />
      {!scenarios.ok || !scenarios.data ? (
        <>
          <RetryErrorState message={scenarios.error?.message ?? "We couldn't load the situations. Please try again."} />
          {recent}
        </>
      ) : (
        <GpeRunner scenarios={scenarios.data} history={recent} />
      )}
      <p className="border-t border-hairline pt-3.5 text-[14px] leading-relaxed text-ink-secondary sm:pt-4 sm:text-[15px]">At the SSB your written plan is followed by a group discussion to agree one plan. Practise that part with real people — your batch or friends.</p>
    </div>
  );
}
