import Link from "next/link";
import { BlockHead, panel } from "@/components/me/me-header";
import { formatDaysToTarget } from "@/components/me/format";
import { ReadinessStateTag } from "@/components/me/state-dot";
import { NextSteps } from "@/components/ui/next-steps";
import type { Roadmap, RoadmapStageId } from "@/types/roadmap";
import "@/styles/t123-me.css";

const ORDER: RoadmapStageId[] = ["exploration", "foundation", "core_preparation", "advanced_practice", "mock_readiness", "final_revision"];
const LABEL: Record<RoadmapStageId, string> = { exploration: "Exploration", foundation: "Foundation", core_preparation: "Core preparation", advanced_practice: "Advanced practice", mock_readiness: "Mock readiness", final_revision: "Final revision" };

// The student's plan (T105), in the Field Manual layout (T123). On a phone
// today's steps come first; on a wide screen the stage leads. Each block
// keeps its reason: the stage's explanation, every step's "Why", every focus
// area's evidence.
export function RoadmapView({ roadmap }: { roadmap: Roadmap }) {
  const at = ORDER.indexOf(roadmap.stage.id);
  const days = formatDaysToTarget(roadmap.daysToTarget);
  const totalMinutes = roadmap.weekPlan.reduce((sum, w) => sum + w.minutes, 0);
  const steps = roadmap.today.map((a, i) => ({ title: a.title, why: `Why: ${a.reason}`, href: a.href, action: i === 0 ? "Start" : "Open" }));

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      <section aria-labelledby="stage-heading" className={panel("order-2 gap-4 px-4 py-5 sm:gap-6 sm:p-8 lg:order-1")}>
        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-8">
          <BlockHead id="stage-heading" label={at >= 0 ? `Suggested stage · ${at + 1} of ${ORDER.length}` : "Suggested stage"} title={roadmap.stage.label} intro={roadmap.stage.explanation} />
          {(days || roadmap.selfReportedStage) && (
            <dl className="grid shrink-0 grid-cols-2 border-y border-(--rule) md:flex md:gap-8 md:border-0 md:text-right">
              {days && (
                <div className="flex flex-col gap-0.5 py-3 md:py-0">
                  <dt className="text-[13px] text-ink-secondary md:text-[14px]">SSB date</dt>
                  <dd className="text-[16px] font-semibold text-ink md:font-[family-name:var(--font-serif)] md:text-[22px] md:font-bold">{days}</dd>
                </div>
              )}
              {roadmap.selfReportedStage && (
                <div className={days ? "flex flex-col gap-0.5 border-l border-(--rule) py-3 pl-3.5 md:border-0 md:py-0 md:pl-0" : "flex flex-col gap-0.5 py-3 md:py-0"}>
                  <dt className="text-[13px] text-ink-secondary md:text-[14px]">You said</dt>
                  <dd className="text-[16px] font-semibold text-ink md:pt-1">{roadmap.selfReportedStage}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
        <ol aria-label="Preparation stages" className="flex flex-col gap-1 md:grid md:grid-cols-6 md:gap-0">
          {ORDER.map((id, i) => {
            const state = i < at ? "done" : i === at ? "current" : "next";
            return (
              <li key={id} aria-current={i === at ? "step" : undefined} className="flex min-h-10 items-center gap-3 md:flex-col md:items-stretch md:gap-2.5 md:pr-2">
                <span className="flex items-center">
                  <span aria-hidden="true" className="plan-stage-mark" data-state={state}>
                    {i < at ? "✓" : i + 1}
                  </span>
                  {i < ORDER.length - 1 && <span aria-hidden="true" className="plan-stage-line hidden md:block" data-state={i < at ? "done" : undefined} />}
                </span>
                <span className={i === at ? "flex-1 text-[15px] font-semibold text-ink md:flex-none" : i < at ? "flex-1 text-[15px] text-ink md:flex-none" : "flex-1 text-[15px] text-ink-secondary md:flex-none"}>{LABEL[id]}</span>
                {i <= at && <span className="label-muted">{i < at ? "Done" : "You are here"}</span>}
              </li>
            );
          })}
        </ol>
        <p className="border-t border-(--rule) pt-4 text-[13px] text-ink-secondary sm:text-[14px]">The stage is a suggestion from your evidence; you decide how to prepare. It says nothing about selection.</p>
      </section>

      <div className="contents lg:order-2 lg:grid lg:grid-cols-3 lg:items-start lg:gap-8">
        <section aria-labelledby="today-heading" className={panel("order-1 gap-4 px-4 py-5 sm:p-8 lg:col-span-2")}>
          <BlockHead id="today-heading" label={steps.length > 0 ? `Today · ${steps.length === 1 ? "1 step" : `${steps.length} steps`}` : "Today"} title="What to do today" intro={steps.length > 0 ? "Each step says why it was chosen." : undefined} />
          <NextSteps steps={steps} doneText="Nothing urgent today. Keep your streak going with any practice you like." />
        </section>

        {roadmap.weekPlan.length > 0 && (
          <section aria-labelledby="time-heading" className={panel("order-4 gap-3.5 px-4 py-5 sm:p-7")}>
            <BlockHead id="time-heading" label="Your daily time" title="How to use your daily time" size="sm" />
            <ul>
              {roadmap.weekPlan.map((w) => (
                <li key={w.label} className="flex flex-col gap-2 border-t border-(--rule) py-3.5">
                  <span className="flex justify-between gap-3 text-[15px] text-ink">
                    <span>{w.label}</span>
                    <span className="font-semibold">{w.minutes} min</span>
                  </span>
                  <span aria-hidden="true" className="me-bar">
                    <span style={{ width: `${totalMinutes > 0 ? Math.round((w.minutes / totalMinutes) * 100) : 0}%` }} />
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/student/profile" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
              Change your daily time
            </Link>
          </section>
        )}
      </div>

      {roadmap.focus.length > 0 && (
        <section aria-labelledby="focus-heading" className="order-3 flex flex-col gap-3 sm:gap-4">
          <div className="px-1 sm:px-0">
            <BlockHead
              id="focus-heading"
              label={`This week · ${roadmap.focus.length === 1 ? "1 focus area" : `${roadmap.focus.length} focus areas`}`}
              title="This week's focus"
              intro="Your weakest areas first, from your readiness profile."
            />
          </div>
          <ol className="grid gap-3 md:grid-cols-3 md:gap-6">
            {roadmap.focus.map((f, i) => (
              <li key={f.dimension} className="flex flex-col gap-2 rounded-card border border-hairline bg-white p-4 sm:gap-2.5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[17px] font-semibold text-ink sm:text-[18px]">
                    {i + 1}. {f.name}
                  </span>
                  <ReadinessStateTag state={f.state} />
                </div>
                <p className="text-[14px] leading-normal text-ink-secondary sm:text-[15px]">{f.why}</p>
                <Link href={f.action.href} className="mt-auto inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
                  {f.action.title}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      {roadmap.basedOn.length > 0 && <p className="order-5 text-[13px] text-ink-secondary sm:text-[14px]">Built from {roadmap.basedOn.join(", ")}. It updates whenever new evidence arrives.</p>}
    </div>
  );
}
