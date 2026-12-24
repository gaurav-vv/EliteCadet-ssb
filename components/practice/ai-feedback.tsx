import { Clock, Info, UserCheck } from "lucide-react";
import { RetryFeedback } from "@/components/practice/ai-feedback-retry";
import { AiReviewForm } from "@/components/practice/ai-review-form";
import { StillPreparing } from "@/components/practice/pending-refresh";
import { StepCircle } from "@/components/ui/step-circle";
import type { AiFeedbackViewState } from "@/lib/server/ai/feedback";
import type { AiConfidence, AiEvaluation, AiRating, AiReviewVerdict } from "@/types/ai";
import "@/styles/t123-practice.css";

// One way to show an AI practice evaluation everywhere (student and mentor),
// in the Field Manual look (T123): numbered, ruled steps and plain words.
// Always labelled as AI-assisted feedback, never an SSB result, and ratings
// are words with a dot whose shape also carries the rating — never a score
// or a percentage.

const RATING: Record<AiRating, string> = { strong: "Strong", developing: "Developing", needs_attention: "Needs attention" };
// Filled dot = strong, thick ring = developing, thin ring = needs attention (styles/t123-practice.css).
const RATING_TONE: Record<AiRating, "done" | "between" | "todo"> = { strong: "done", developing: "between", needs_attention: "todo" };
const VERDICT: Record<AiReviewVerdict, string> = { agree: "Agrees with this feedback", partly: "Agrees in part", disagree: "Sees it differently" };

const PANEL = "flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8";

function RatingMark({ rating, label }: { rating: AiRating; label: string }) {
  return (
    <span className="fm-status text-[15px]" data-tone={RATING_TONE[rating] === "todo" ? "between" : RATING_TONE[rating]}>
      <span aria-hidden="true" className="fm-dot" data-tone={RATING_TONE[rating]} />
      {label}
    </span>
  );
}

// The mentor's view sits above the AI's and is final where they differ.
function MentorReview({ e, audience }: { e: AiEvaluation; audience: "student" | "mentor" }) {
  const r = e.review;
  if (!r) return null;
  return (
    <section aria-labelledby="mentor-review-heading" className={PANEL}>
      <p className="label-muted flex items-center gap-2">
        <UserCheck aria-hidden="true" size={15} />
        Reviewed by a person
      </p>
      <h2 id="mentor-review-heading" className="text-[20px] font-bold text-ink sm:text-[22px]">
        {audience === "student" ? "Your mentor's view" : "Mentor review"}
      </h2>
      <p className="text-[15px] font-semibold text-ink">
        {r.mentorName ?? "Your mentor"}: {VERDICT[r.verdict]}
      </p>
      <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{r.note}</p>
      {r.overrides.length > 0 && <p className="text-[13px] text-ink-secondary">Where your mentor corrected a rating below, theirs is the one that counts.</p>}
    </section>
  );
}

const CONFIDENCE: Record<AiConfidence, string> = { high: "High confidence", medium: "Medium confidence", low: "Low confidence — based on little evidence" };

function Notice() {
  return (
    <p className="flex items-start gap-3 rounded-card border border-hairline bg-white px-4 py-3.5 text-[14px] leading-normal text-ink-secondary">
      <Info aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
      <span>
        <strong className="font-semibold text-ink">AI-assisted feedback.</strong> It describes patterns in these practice answers to help you prepare. It is not an SSB assessment and says nothing about selection.
      </span>
    </p>
  );
}

const label = (part?: string) => (part ? `AI-assisted feedback · ${part}` : "AI-assisted feedback");

function Evaluation({ e, audience, reviewable, part, title }: { e: AiEvaluation; audience: "student" | "mentor"; reviewable: boolean; part?: string; title: string }) {
  const steps: [string, string][] = [
    ["What we noticed", e.feedback.observation],
    ["Where it shows", e.feedback.evidence],
    ["Why it matters", e.feedback.impact],
    [audience === "student" ? "One thing to change" : "Suggested change", e.feedback.improvementAction],
    ["Practise next", e.feedback.recommendedPractice],
  ];
  return (
    <div className="flex flex-col gap-6">
      <MentorReview e={e} audience={audience} />
      <Notice />
      <section aria-labelledby="ai-feedback-heading" className={PANEL}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="label-muted">{label(part)}</p>
          <span className="text-[13px] text-ink-secondary">{CONFIDENCE[e.overallConfidence]}</span>
        </div>
        <h2 id="ai-feedback-heading" className="text-[21px] font-bold text-ink sm:text-[24px]">
          {title}
        </h2>
        <ol className="ruled flex flex-col">
          {steps.map(([heading, text], i) => (
            <li key={heading} className="flex gap-4 py-3.5">
              <StepCircle n={i + 1} size="sm" />
              <div className="flex min-w-0 flex-col gap-1">
                <p className="label-muted">{heading}</p>
                <p className="text-[16px] leading-relaxed text-ink">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section aria-labelledby="ai-patterns-heading" className={PANEL}>
        <p className="label-muted">
          AI-assisted · {e.dimensions.length} {e.dimensions.length === 1 ? "pattern" : "patterns"}
        </p>
        <h2 id="ai-patterns-heading" className="text-[21px] font-bold text-ink sm:text-[24px]">
          Observed practice patterns
        </h2>
        <ul className="ruled flex flex-col">
          {e.dimensions.map((d) => {
            const o = e.review?.overrides.find((x) => x.dimension === d.id);
            return (
              <li key={d.id} className="flex flex-col gap-2 py-4">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <span className="text-[17px] font-semibold text-ink">{d.name}</span>
                  {o ? (
                    <span className="flex flex-wrap items-center gap-3">
                      <RatingMark rating={o.rating} label={`Mentor: ${RATING[o.rating]}`} />
                      <span className="text-[13px] text-ink-secondary line-through decoration-ink-secondary/50">AI: {RATING[d.rating]}</span>
                    </span>
                  ) : (
                    <RatingMark rating={d.rating} label={RATING[d.rating]} />
                  )}
                </div>
                {o && <p className="text-[14px] text-ink">Mentor: {o.reason}</p>}
                <p className="text-[15px] leading-relaxed text-ink">{d.note}</p>
                {d.evidence.length > 0 && (
                  <ul className="flex flex-col gap-1 border-l-2 border-hairline pl-3">
                    {d.evidence.map((q) => (
                      <li key={q} className="text-[14px] text-ink-secondary italic">“{q}”</li>
                    ))}
                  </ul>
                )}
                <span className="text-[13px] text-ink-secondary">{CONFIDENCE[d.confidence]}</span>
              </li>
            );
          })}
        </ul>
      </section>
      {reviewable && <AiReviewForm evaluation={e} />}
    </div>
  );
}

/** A feedback state that isn't an evaluation yet: label, heading, one line, optional action. */
function StatePanel({ icon, part, title, text, action, status }: { icon: React.ReactNode; part?: string; title: string; text: string; action?: React.ReactNode; status?: boolean }) {
  return (
    <section role={status ? "status" : undefined} className={`${PANEL} items-start`}>
      <span className="text-ink-secondary">{icon}</span>
      <p className="label-muted">{label(part)}</p>
      <h2 className="text-[20px] font-bold text-ink sm:text-[22px]">{title}</h2>
      <p className="text-[15px] leading-relaxed text-ink-secondary">{text}</p>
      {action}
    </section>
  );
}

// Feedback that failed for good. The student can ask again (up to 3 times per
// attempt, 0050) when the read knew which job it was; the answers are always saved.
function Unavailable({ state, audience, part }: { state: Extract<AiFeedbackViewState, { status: "unavailable" }>; audience: "student" | "mentor"; part?: string }) {
  const retry = audience === "student" && "retry" in state ? state.retry : null;
  if (retry && retry.triesLeft > 0) {
    return (
      <StatePanel
        icon={<Info aria-hidden="true" size={22} />}
        part={part}
        title="We couldn't prepare feedback this time"
        text="Your answers are saved. Tap Try again and we'll prepare it again."
        action={<RetryFeedback jobId={retry.jobId} triesLeft={retry.triesLeft} />}
      />
    );
  }
  const description =
    audience === "mentor"
      ? "The answers are saved; review them yourself below."
      : retry
        ? "Your answers are saved. We tried several times and couldn't prepare it. Keep practising: each new attempt gets its own feedback."
        : "Your answers are saved. Keep practising: each new attempt gets its own feedback.";
  return <StatePanel icon={<Info aria-hidden="true" size={22} />} part={part} title="AI feedback isn't available for this attempt" text={description} />;
}

/**
 * `reviewable`: the viewer is the student's mentor and may review the AI's evaluation.
 * `part`: which part of the attempt was evaluated, shown in the label ("Written part").
 * `title`: the feedback heading; defaults to "What to work on next".
 */
export function AiFeedbackView({
  state,
  audience = "student",
  reviewable = false,
  part,
  title = "What to work on next",
}: {
  state: AiFeedbackViewState;
  audience?: "student" | "mentor";
  reviewable?: boolean;
  part?: string;
  title?: string;
}) {
  switch (state.status) {
    case "ready":
      return <Evaluation e={state.evaluation} audience={audience} reviewable={reviewable && audience === "mentor"} part={part} title={title} />;
    case "pending":
      return (
        <StatePanel
          status
          icon={<Clock aria-hidden="true" size={22} />}
          part={part}
          title="Feedback is being prepared"
          text={audience === "student" ? "Your answers are saved. This usually takes a minute; you'll get a notification when it's ready." : "The student's answers are saved; AI feedback is on its way."}
          action={<StillPreparing />}
        />
      );
    case "unavailable":
      return <Unavailable state={state} audience={audience} part={part} />;
    default:
      return <StatePanel icon={<Info aria-hidden="true" size={22} />} part={part} title="No feedback for this attempt" text="Nothing was written, so there was nothing to evaluate." />;
  }
}
