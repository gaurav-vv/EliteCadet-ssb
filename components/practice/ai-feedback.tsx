import { Clock, Info, Sparkles, UserCheck } from "lucide-react";
import { RetryFeedback } from "@/components/practice/ai-feedback-retry";
import { AiReviewForm } from "@/components/practice/ai-review-form";
import { StillPreparing } from "@/components/practice/pending-refresh";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import type { AiFeedbackViewState } from "@/lib/server/ai/feedback";
import type { AiConfidence, AiEvaluation, AiRating, AiReviewVerdict } from "@/types/ai";
import type { DashboardTone } from "@/types/academy";

// One way to show an AI practice evaluation everywhere (student and mentor).
// Always labelled as an AI practice evaluation, never an SSB result, and
// ratings are words with a dot — never a score or a percentage.

const RATING: Record<AiRating, { label: string; tone: DashboardTone }> = {
  strong: { label: "Strong", tone: "success" },
  developing: { label: "Developing", tone: "info" },
  needs_attention: { label: "Needs attention", tone: "warning" },
};
const VERDICT: Record<AiReviewVerdict, string> = { agree: "Agrees with this feedback", partly: "Agrees in part", disagree: "Sees it differently" };

// The mentor's view sits above the AI's and is final where they differ.
function MentorReview({ e, audience }: { e: AiEvaluation; audience: "student" | "mentor" }) {
  const r = e.review;
  if (!r) return null;
  return (
    <section aria-labelledby="mentor-review-heading" className="glass-regular flex flex-col gap-2 rounded-card p-6">
      <h2 id="mentor-review-heading" className="flex items-center gap-2 text-[18px] font-semibold text-ink">
        <UserCheck aria-hidden="true" size={18} />
        {audience === "student" ? "Your mentor's view" : "Mentor review"}
      </h2>
      <p className="text-sm font-medium text-ink">
        {r.mentorName ?? "Your mentor"}: {VERDICT[r.verdict]}
      </p>
      <p className="text-sm whitespace-pre-wrap text-ink">{r.note}</p>
      {r.overrides.length > 0 && <p className="text-[12px] text-ink-secondary">Where your mentor corrected a rating below, theirs is the one that counts.</p>}
    </section>
  );
}

const CONFIDENCE: Record<AiConfidence, string> = { high: "High confidence", medium: "Medium confidence", low: "Low confidence — based on little evidence" };

function Notice() {
  return (
    <p className="flex items-start gap-2 rounded-control border border-hairline bg-white px-4 py-3 text-[13px] text-ink-secondary">
      <Info aria-hidden="true" size={16} className="mt-0.5 shrink-0" />
      <span>
        <strong className="text-ink">AI-generated practice evaluation.</strong> It describes patterns in these practice answers to help you prepare. It is not an SSB assessment and says nothing about selection.
      </span>
    </p>
  );
}

function Evaluation({ e, audience, reviewable }: { e: AiEvaluation; audience: "student" | "mentor"; reviewable: boolean }) {
  const steps: [string, string][] = [
    ["What we noticed", e.feedback.observation],
    ["Where it shows", e.feedback.evidence],
    ["Why it matters", e.feedback.impact],
    [audience === "student" ? "One thing to change" : "Suggested change", e.feedback.improvementAction],
    ["Practice next", e.feedback.recommendedPractice],
  ];
  return (
    <div className="flex flex-col gap-6">
      <MentorReview e={e} audience={audience} />
      <Notice />
      <section aria-labelledby="ai-feedback-heading" className="glass-regular flex flex-col gap-4 rounded-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="ai-feedback-heading" className="flex items-center gap-2 text-[18px] font-semibold text-ink">
            <Sparkles aria-hidden="true" size={18} className="text-brand-accent" />
            Feedback
          </h2>
          <span className="text-[12px] text-ink-secondary">{CONFIDENCE[e.overallConfidence]}</span>
        </div>
        <ol className="flex flex-col gap-3">
          {steps.map(([title, text]) => (
            <li key={title}>
              <p className="text-[12px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{title}</p>
              <p className="text-sm text-ink">{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="ai-patterns-heading" className="flex flex-col gap-3">
        <h2 id="ai-patterns-heading" className="text-[18px] font-semibold text-ink">Observed practice patterns</h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {e.dimensions.map((d) => (
            <li key={d.id} className="glass-regular flex flex-col gap-2 rounded-card px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">{d.name}</span>
                {(() => {
                  const o = e.review?.overrides.find((x) => x.dimension === d.id);
                  return o ? (
                    <span className="flex flex-wrap items-center gap-2">
                      <StatusBadge label={`Mentor: ${RATING[o.rating].label}`} tone={RATING[o.rating].tone} />
                      <span className="text-[12px] text-ink-secondary line-through decoration-ink-secondary/50">AI: {RATING[d.rating].label}</span>
                    </span>
                  ) : (
                    <StatusBadge label={RATING[d.rating].label} tone={RATING[d.rating].tone} />
                  );
                })()}
              </div>
              {e.review?.overrides.find((x) => x.dimension === d.id) && <p className="text-[13px] text-ink">Mentor: {e.review.overrides.find((x) => x.dimension === d.id)!.reason}</p>}
              <p className="text-[13px] text-ink">{d.note}</p>
              {d.evidence.length > 0 && (
                <ul className="flex flex-col gap-1 border-l-2 border-hairline pl-3">
                  {d.evidence.map((q) => (
                    <li key={q} className="text-[13px] text-ink-secondary italic">“{q}”</li>
                  ))}
                </ul>
              )}
              <span className="text-[12px] text-ink-secondary">{CONFIDENCE[d.confidence]}</span>
            </li>
          ))}
        </ul>
      </section>
      {reviewable && <AiReviewForm evaluation={e} />}
    </div>
  );
}

// Feedback that failed for good. The student can ask again (up to 3 times per
// attempt, 0050) when the read knew which job it was; the answers are always saved.
function Unavailable({ state, audience }: { state: Extract<AiFeedbackViewState, { status: "unavailable" }>; audience: "student" | "mentor" }) {
  const retry = audience === "student" && "retry" in state ? state.retry : null;
  if (retry && retry.triesLeft > 0) {
    return (
      <div className="glass-regular rounded-card">
        <EmptyState
          icon={<Info aria-hidden="true" size={22} />}
          title="We couldn't prepare feedback this time"
          description="Your answers are saved. Tap Try again and we'll prepare it again."
          action={<RetryFeedback jobId={retry.jobId} triesLeft={retry.triesLeft} />}
        />
      </div>
    );
  }
  const description =
    audience === "mentor"
      ? "The answers are saved; review them yourself below."
      : retry
        ? "Your answers are saved. We tried several times and couldn't prepare it. Keep practising: each new attempt gets its own feedback."
        : "Your answers are saved. Keep practising: each new attempt gets its own feedback.";
  return (
    <div className="glass-regular rounded-card">
      <EmptyState icon={<Info aria-hidden="true" size={22} />} title="AI feedback isn't available for this attempt" description={description} />
    </div>
  );
}

/** `reviewable`: the viewer is the student's mentor and may review the AI's evaluation. */
export function AiFeedbackView({ state, audience = "student", reviewable = false }: { state: AiFeedbackViewState; audience?: "student" | "mentor"; reviewable?: boolean }) {
  switch (state.status) {
    case "ready":
      return <Evaluation e={state.evaluation} audience={audience} reviewable={reviewable && audience === "mentor"} />;
    case "pending":
      return (
        <div className="glass-regular rounded-card" role="status">
          <EmptyState
            icon={<Clock aria-hidden="true" size={22} />}
            title="Feedback is being prepared"
            description={audience === "student" ? "Your answers are saved. This usually takes a minute; you'll get a notification when it's ready." : "The student's answers are saved; AI feedback is on its way."}
            action={<StillPreparing />}
          />
        </div>
      );
    case "unavailable":
      return <Unavailable state={state} audience={audience} />;
    default:
      return (
        <div className="glass-regular rounded-card">
          <EmptyState icon={<Info aria-hidden="true" size={22} />} title="No feedback for this attempt" description="Nothing was written, so there was nothing to evaluate." />
        </div>
      );
  }
}
