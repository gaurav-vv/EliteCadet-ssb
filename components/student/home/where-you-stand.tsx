import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RetryLink } from "@/components/student/retry-link";
import { Button } from "@/components/ui/button";
import type { ReadinessProfile, ReadinessState } from "@/types/readiness";
import type { RoadmapFocus } from "@/types/roadmap";

const STATE_WORDS: Record<ReadinessState, string> = { strong: "Strong", improving: "Improving", developing: "Developing", needs_attention: "Needs attention", not_enough_evidence: "Not enough evidence" };

// How the student stands in each readiness area (FR-DASH-02): the one area with the most to gain
// first, then every area with its state in words. A guide for what to practise, never an SSB result.
export function WhereYouStand({ readiness, focus }: { readiness: ReadinessProfile | null; focus: RoadmapFocus | null }) {
  const dims = readiness?.dimensions ?? [];
  const noEvidence = dims.length === 0 || dims.every((d) => d.state === "not_enough_evidence");
  return (
    <section aria-labelledby="stand-title" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow">Your preparation</p>
          <h2 id="stand-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
            Where you stand
          </h2>
          <p className="max-w-xl text-[15px] text-ink-secondary">From your practice and your mentor&apos;s reviews. A guide for what to practise, not an SSB result.</p>
        </div>
        <Link href="/student/progress" className="inline-flex min-h-11 shrink-0 whitespace-nowrap items-center gap-1 text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          Full progress <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
      {!readiness ? (
        <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-secondary">
          Couldn&apos;t load. <RetryLink />
        </p>
      ) : noEvidence ? (
        <p className="rounded-card bg-surface-base px-5 py-4 text-[14px] text-ink-secondary">Finish your starting-point check and some practice to see this.</p>
      ) : (
        <>
          {focus && (
            <div className="flex flex-col gap-3 rounded-card bg-surface-base px-5 py-4 sm:flex-row sm:items-center sm:gap-5">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="label-muted">Most to gain · {focus.name}</p>
                <p className="text-[16px] leading-snug font-semibold text-ink">{focus.action.title}</p>
              </div>
              <Button asChild size="primary" variant="outline" className="w-fit shrink-0 no-underline border-brand-accent bg-white text-brand-accent hover:bg-(--tint-selected) hover:text-brand-accent">
                <Link href={focus.action.href}>Start</Link>
              </Button>
            </div>
          )}
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {dims.map((d, i) => (
              <li key={`${d.id}-${i}`} className="flex min-h-24 flex-col justify-between gap-3 rounded-card border border-hairline bg-white p-4">
                <span className="text-[15px] font-semibold text-ink">{d.name}</span>
                <span className="state-tag" data-state={d.state}>
                  {STATE_WORDS[d.state]}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
