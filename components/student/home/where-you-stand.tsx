import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { ArrowRight } from "lucide-react";
import { RadarChart } from "@/components/charts/radar-chart";
import { RetryLink } from "@/components/student/retry-link";
import { Button } from "@/components/ui/button";
import type { ReadinessProfile, ReadinessState } from "@/types/readiness";
import type { RoadmapFocus } from "@/types/roadmap";

const STATE_WORDS: Record<ReadinessState, string> = { strong: "Strong", improving: "Improving", developing: "Developing", needs_attention: "Needs attention", not_enough_evidence: "Not enough evidence" };
const LEGEND: ReadinessState[] = ["strong", "improving", "developing", "needs_attention", "not_enough_evidence"];

// How the student stands in each readiness area (FR-DASH-02): a radar of the areas, the one area with
// the most to gain first, then every area with its state in words. A guide for what to practise,
// never an SSB result.
export function WhereYouStand({ readiness, focus }: { readiness: ReadinessProfile | null; focus: RoadmapFocus | null }) {
  const dims = readiness?.dimensions ?? [];
  const noEvidence = dims.length === 0 || dims.every((d) => d.state === "not_enough_evidence");
  return (
    <section aria-labelledby="stand-title" className="flex flex-col gap-6 rounded-panel border border-hairline bg-white p-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-xl flex-col gap-1.5">
          <p className="eyebrow">Your preparation</p>
          <h2 id="stand-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
            Where you stand
          </h2>
          <p className="text-[15px] text-ink-secondary">From your practice and your mentor&apos;s reviews. A guide for what to practise, not an SSB result. The further out a point, the stronger the area.</p>
        </div>
        <Link href="/student/progress" className="inline-flex min-h-11 shrink-0 items-center gap-1 text-[15px] font-semibold whitespace-nowrap text-brand-accent no-underline hover:underline">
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
        <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:gap-10">
          <div className="flex flex-col items-center gap-3">
            <RadarChart dims={dims.map((d) => ({ name: d.name, state: d.state }))} />
            <ul className="flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-[13px] text-ink-secondary">
              {LEGEND.map((s) => (
                <li key={s} className="state-tag text-[13px]! font-normal!" data-state={s}>
                  <span className="text-ink-secondary">{STATE_WORDS[s]}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex flex-col gap-4">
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
            <ul className="flex flex-col">
              {dims.map((d, i) => (
                <li key={`${d.id}-${i}`} className="flex items-center justify-between gap-3 border-t border-(--rule) py-3 first:border-t-0">
                  <span className="text-[15px] font-semibold text-ink">{d.name}</span>
                  <span className="state-tag" data-state={d.state}>
                    {STATE_WORDS[d.state]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}
