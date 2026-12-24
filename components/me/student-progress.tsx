import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BlockHead, panel } from "@/components/me/me-header";
import { ScoreTrendPanel } from "@/components/me/score-trend-panel";
import { CONFIDENCE_LABEL, ReadinessStateTag } from "@/components/me/state-dot";
import { Button } from "@/components/ui/button";
import { NextSteps } from "@/components/ui/next-steps";
import { StepCircle } from "@/components/ui/step-circle";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { CONTENT_CATEGORIES } from "@/types/content";
import type { ProgressSummary, Recommendation, StudentProgress } from "@/types/progress";
import type { ReadinessProfile } from "@/types/readiness";
import "@/styles/t123-me.css";

const pct = (v: number | null) => (v === null ? null : `${v}%`);

// The student's own progress page (T123, Field Manual). Every number comes
// from real evidence; nothing here is a selection prediction. Mentor and
// academy pages keep their own views (components/progress/*).
export function StudentProgressView({
  progress,
  recommendations,
  readiness,
  noAcademy,
}: {
  progress: StudentProgress;
  recommendations: Recommendation[];
  readiness: ReadinessProfile | null;
  noAcademy: boolean;
}) {
  const { trend, categories, strength, weakArea, recentFeedback, summary } = progress;
  const emptyHint = noAcademy
    ? "Scores come from mentor-reviewed assessments, which come with an academy. Your practice still counts — every attempt adds evidence below."
    : "Submit an assessment — your trend starts once your mentor reviews it.";
  const hasSteps = recommendations.length > 0;
  const noScores = trend.length === 0;

  return (
    <div className="flex flex-col gap-6 lg:gap-8">
      {hasSteps || noScores ? (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 lg:gap-8">
          <div className="lg:col-span-2">{hasSteps ? <NextStepsPanel steps={recommendations} /> : <NoScoresFirst hint={emptyHint} noAcademy={noAcademy} />}</div>
          <AtAGlance summary={summary} />
        </div>
      ) : (
        <AtAGlance summary={summary} wide />
      )}

      {readiness ? <ReadinessPanel profile={readiness} noAcademy={noAcademy} /> : <RetryErrorState message="We couldn't load your readiness profile. Your work is saved. Please try again." />}

      {noScores ? (
        hasSteps && (
          <section aria-labelledby="trend-empty" className={panel("gap-3 px-4 py-5 sm:p-8")}>
            <BlockHead id="trend-empty" label="Score trend · Mentor-reviewed" title="No reviewed scores yet" intro={emptyHint} size="sm" />
          </section>
        )
      ) : (
        <>
          <ScoreTrendPanel points={trend} rows={trend.map((p) => ({ id: p.assessmentId, title: p.title, when: formatIstDay(p.reviewedAt), score: `${p.score}/${p.maxScore} (${p.scorePct}%)` }))} />
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2 lg:gap-8">
            <section aria-labelledby="by-area" className={panel("gap-4 px-4 py-5 sm:p-8")}>
              <BlockHead
                id="by-area"
                label="By area"
                title="Average reviewed score"
                intro={strength && weakArea ? `Strongest: ${CONTENT_CATEGORIES[strength.category]} · Needs work: ${CONTENT_CATEGORIES[weakArea.category]}` : "Strengths and weak areas appear once two areas are reviewed."}
                size="sm"
              />
              <ul className="flex flex-col gap-4">
                {categories.map((c) => (
                  <li key={c.category} className="flex flex-col gap-1.5 text-[15px] text-ink sm:grid sm:grid-cols-[130px_minmax(0,1fr)_48px] sm:items-center sm:gap-3.5">
                    <span className="flex justify-between gap-3">
                      <span>{CONTENT_CATEGORIES[c.category]}</span>
                      <span className="font-semibold sm:hidden">{c.avgPct}%</span>
                    </span>
                    <span aria-hidden="true" className="me-bar sm:h-2">
                      <span style={{ width: `${Math.max(c.avgPct, 2)}%` }} />
                    </span>
                    <span className="hidden text-right font-semibold sm:inline">{c.avgPct}%</span>
                  </li>
                ))}
              </ul>
            </section>

            <section aria-labelledby="mentor-feedback" className={panel("gap-3 px-4 py-5 sm:p-8")}>
              <BlockHead id="mentor-feedback" label="From your mentor" title="Recent written feedback" size="sm" />
              {recentFeedback.length === 0 ? (
                <p className="border-t border-(--rule) pt-3 text-[15px] text-ink-secondary">No written feedback yet.</p>
              ) : (
                recentFeedback.map((f) => (
                  <article key={f.assessmentId} className="flex flex-col gap-1.5 border-t border-(--rule) pt-3.5 text-[15px] leading-normal">
                    <h3 className="text-[16px] font-semibold text-ink">
                      {f.title} · {formatIstDay(f.reviewedAt)}
                    </h3>
                    {f.strengths && (
                      <p className="text-ink-secondary">
                        <span className="font-semibold text-ink">Strengths:</span> {f.strengths}
                      </p>
                    )}
                    {f.improvementAreas && (
                      <p className="text-ink-secondary">
                        <span className="font-semibold text-ink">Work on:</span> {f.improvementAreas}
                      </p>
                    )}
                  </article>
                ))
              )}
            </section>
          </div>
        </>
      )}

      {noAcademy && (
        <section aria-labelledby="join-academy" className={panel("gap-2 px-4 py-5 sm:p-7")}>
          <h2 id="join-academy" className="label-muted">
            Want mentor reviews?
          </h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">Mentor-reviewed scores, the score trend and written feedback appear here once you study with an academy on EliteCadet.</p>
        </section>
      )}
    </div>
  );
}

function NextStepsPanel({ steps }: { steps: Recommendation[] }) {
  return (
    <section aria-labelledby="progress-next" className={panel("gap-4 px-4 py-5 sm:p-8")}>
      <BlockHead id="progress-next" label="Next steps · From your evidence" title="What to work on now" />
      <NextSteps steps={steps.map((r, i) => ({ title: r.title, why: r.reason, href: r.href, action: i === 0 ? "Start" : "Open" }))} doneText="Nothing to work on right now." />
    </section>
  );
}

/** No reviewed scores and nothing else to do first: this card is the screen's one next step. */
function NoScoresFirst({ hint, noAcademy }: { hint: string; noAcademy: boolean }) {
  return (
    <section aria-labelledby="no-scores" className="do-first flex flex-col gap-2.5 rounded-panel px-4 py-5 sm:flex-row sm:gap-5 sm:p-8">
      <div className="flex items-center gap-3 sm:items-start">
        <StepCircle n={1} tone="first" />
        <p className="eyebrow sm:hidden">Do this first · {noAcademy ? "Practise" : "Assessments"}</p>
      </div>
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow hidden sm:block">Do this first · {noAcademy ? "Practise" : "Assessments"}</p>
        <h2 id="no-scores" className="text-[20px] font-bold text-ink sm:text-[24px]">
          No reviewed scores yet
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">{hint}</p>
        <Button asChild size="primary" className="mt-1 min-h-12 w-full no-underline sm:w-fit">
          <Link href={noAcademy ? "/student/practice" : "/student/assessments"}>
            {noAcademy ? "Go to Practice" : "Go to Assessments"} <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </Button>
      </div>
    </section>
  );
}

function Value({ v }: { v: string | number | null }) {
  if (v === null) {
    return (
      <span className="font-[family-name:var(--font-serif)] text-[22px] font-bold text-ink sm:text-[24px]">
        <span aria-hidden="true">—</span>
        <span className="sr-only">None yet</span>
      </span>
    );
  }
  return <span className="font-[family-name:var(--font-serif)] text-[22px] font-bold text-ink sm:text-[24px]">{v}</span>;
}

function AtAGlance({ summary, wide = false }: { summary: ProgressSummary; wide?: boolean }) {
  const items: { short: string; long: string; v: string | number | null }[] = [
    { short: "Reviewed average", long: "Mentor-reviewed average", v: pct(summary.avgScorePct) },
    { short: "Reviewed", long: "Assessments reviewed", v: summary.reviewedCount },
    { short: "Attendance", long: "Session attendance", v: pct(summary.attendancePct) },
    { short: "Library read", long: "Library items read", v: summary.contentCompleted },
  ];
  // Phone (and the wide form): a 2 × 2 grid of figures; beside the next steps on a wide screen: a ruled list.
  const grid = (
    <dl className={wide ? "grid grid-cols-2 lg:grid-cols-4" : "grid grid-cols-2 lg:hidden"}>
      {items.map((it, i) => (
        <div key={it.long} className={`flex flex-col gap-1 p-4 sm:p-6 ${i % 2 === 0 ? "border-r border-(--rule)" : ""} ${i < 2 ? "border-b border-(--rule)" : ""} ${wide ? "lg:border-b-0 lg:[&:not(:last-child)]:border-r" : ""}`}>
          <dt className="text-[13px] text-ink-secondary sm:text-[14px]">{wide ? it.long : it.short}</dt>
          <dd>
            <Value v={it.v} />
          </dd>
        </div>
      ))}
    </dl>
  );
  return (
    <section aria-labelledby="at-a-glance" className={panel("overflow-hidden")}>
      <h2 id="at-a-glance" className={wide ? "sr-only" : "label-muted sr-only lg:not-sr-only lg:px-7 lg:pt-7 lg:pb-2"}>
        At a glance
      </h2>
      {grid}
      {!wide && (
        <dl className="ruled hidden flex-col px-7 pb-3 lg:flex">
          {items.map((it) => (
            <div key={it.long} className="flex items-baseline justify-between gap-3 py-3.5">
              <dt className="text-[15px] text-ink-secondary">{it.long}</dt>
              <dd>
                <Value v={it.v} />
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

function ReadinessPanel({ profile, noAcademy }: { profile: ReadinessProfile; noAcademy: boolean }) {
  const dims = profile.dimensions;
  return (
    <section aria-labelledby="readiness-heading" className={panel("gap-3 px-4 pt-5 pb-2 sm:gap-5 sm:p-8")}>
      <BlockHead
        id="readiness-heading"
        label={`Readiness profile · ${dims.length === 1 ? "1 area" : `${dims.length} areas`}`}
        title="Where your preparation stands"
        intro={
          noAcademy
            ? "From your AI practice feedback so far. A preparation guide, not a score or an SSB result."
            : "Each area comes from real evidence. It is a preparation guide — never one number, a score or an SSB result."
        }
      />
      {dims.length === 0 ? (
        <p className="border-t border-(--rule) py-3 text-[15px] text-ink-secondary">Not enough evidence yet. Finish your starting-point check and some practice to see this.</p>
      ) : (
        <>
          <div aria-hidden="true" className="label-muted hidden grid-cols-[170px_200px_minmax(0,1fr)_minmax(0,1fr)] gap-6 border-b border-ink pb-2.5 lg:grid">
            <span>Area</span>
            <span>State</span>
            <span>Evidence</span>
            <span>Next</span>
          </div>
          <ul className="lg:-mt-5">
            {dims.map((d) => {
              const conf = d.state !== "not_enough_evidence" ? CONFIDENCE_LABEL[d.confidence] : null;
              const evidence = d.evidence.join(" ");
              return (
                <li key={d.id} className="border-t border-(--rule) lg:border-t-0 lg:border-b">
                  <details className="group lg:hidden">
                    <summary className="flex min-h-[54px] cursor-pointer list-none items-center gap-2.5 [&::-webkit-details-marker]:hidden">
                      <span className="flex-1 text-[16px] font-semibold text-ink">{d.name}</span>
                      <ReadinessStateTag state={d.state} muted />
                      <ChevronDown aria-hidden="true" size={16} className="shrink-0 text-ink-secondary transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="flex flex-col gap-2 pb-4 text-[14px] leading-normal">
                      {conf && <span className="label-muted">{conf}</span>}
                      {evidence && <span className="text-ink-secondary">{evidence}</span>}
                      {d.next && (
                        <span className="text-ink">
                          <span className="font-semibold">Next:</span> {d.next}
                        </span>
                      )}
                      {!conf && !evidence && !d.next && <span className="text-ink-secondary">No evidence yet.</span>}
                    </div>
                  </details>
                  <div className="hidden grid-cols-[170px_200px_minmax(0,1fr)_minmax(0,1fr)] gap-6 py-4.5 text-[15px] leading-normal lg:grid">
                    <span className="font-semibold text-ink">{d.name}</span>
                    <span className="flex flex-col gap-0.5">
                      <ReadinessStateTag state={d.state} muted />
                      {conf && <span className="text-[13px] text-ink-secondary">{conf}</span>}
                    </span>
                    <span className="text-ink-secondary">{evidence || "—"}</span>
                    <span className="text-ink">{d.next ?? "—"}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="py-2 text-[13px] text-ink-secondary sm:py-0 sm:text-[14px]">States come from fixed rules, not AI. A mentor&apos;s review counts for more than AI practice feedback.</p>
        </>
      )}
    </section>
  );
}

