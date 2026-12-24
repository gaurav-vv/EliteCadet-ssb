import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Clock, Info } from "lucide-react";
import { cn } from "cn";
import { RetryFeedback } from "@/components/practice/ai-feedback-retry";
import { StillPreparing } from "@/components/practice/pending-refresh";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import type { AiFeedbackViewState } from "@/lib/server/ai/feedback";
import type { AiConfidence, AiEvaluation, AiRating, AiReviewVerdict } from "@/types/ai";

// The student's feedback page for a psychology test or a Lecturette, in the
// Field Manual layout (T123). Always labelled AI-assisted practice feedback,
// never an SSB result; ratings are words with a marker, never a score. The
// mentor's review, when there is one, sits beside the AI's and is final.

const RATING: Record<AiRating, string> = { strong: "Strong", developing: "Developing", needs_attention: "Needs attention" };
const CONFIDENCE: Record<AiConfidence, string> = { high: "High confidence", medium: "Medium confidence", low: "Low confidence — based on little evidence" };
const VERDICT: Record<AiReviewVerdict, string> = { agree: "agrees with this feedback", partly: "agrees in part", disagree: "sees it differently" };

const PANEL = "flex flex-col rounded-panel border border-hairline bg-white";

/** Back link, title and the screen's one filled button ("Practise again"). */
export function ResultHeader({ backHref, backLabel, title, meta, againHref }: { backHref: string; backLabel: string; title: string; meta: string; againHref: string }) {
  return (
    <>
      <Link href={backHref} className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
        ← {backLabel}
      </Link>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="flex min-w-0 flex-col gap-2 sm:gap-2.5">
          <p className="eyebrow">Step 3 · Improve · Your feedback</p>
          <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">{title}</h1>
          <p className="text-[15px] text-ink-secondary sm:text-[17px]">{meta}</p>
        </div>
        <Button asChild size="primary" className="mt-1 w-full shrink-0 no-underline sm:mt-0 sm:w-fit">
          <Link href={againHref}>
            Practise again
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </header>
    </>
  );
}

function RatingMark({ rating }: { rating: AiRating }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "size-[9px] shrink-0 rounded-full",
        rating === "strong" && "bg-brand-accent",
        rating === "developing" && "border-2 border-ink bg-white",
        rating === "needs_attention" && "bg-ink",
      )}
    />
  );
}

function MentorView({ e }: { e: AiEvaluation }) {
  const r = e.review;
  if (!r) return null;
  return (
    <section aria-labelledby="mentor-view" className={cn(PANEL, "order-first gap-2.5 px-4 py-5 sm:p-7 lg:order-none")}>
      <p className="label-muted">Reviewed by a person</p>
      <h2 id="mentor-view" className="text-[20px] font-bold text-ink">
        Your mentor&apos;s view
      </h2>
      <p className="text-[15px] font-semibold text-ink">
        {r.mentorName ?? "Your mentor"} · {VERDICT[r.verdict]}
      </p>
      <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{r.note}</p>
      {r.overrides.length > 0 && <p className="border-t border-(--rule) pt-2.5 text-[13px] leading-normal text-ink-secondary">Where your mentor changed a rating, theirs is the one that counts.</p>}
    </section>
  );
}

function Steps({ e, intro }: { e: AiEvaluation; intro: string }) {
  const steps: [string, string, string][] = [
    ["Observation", "What we noticed", e.feedback.observation],
    ["Evidence", "Where it shows", e.feedback.evidence],
    ["Impact", "Why it matters", e.feedback.impact],
    ["Improvement", "One thing to change", e.feedback.improvementAction],
    ["Practice", "Practise next", e.feedback.recommendedPractice],
  ];
  return (
    <section aria-labelledby="ai-feedback" className={cn(PANEL, "gap-2 px-4 pt-5 pb-1 sm:gap-3 sm:px-8 sm:pt-8 sm:pb-2")}>
      <p className="label-muted flex flex-wrap justify-between gap-x-3">
        <span>AI-assisted feedback</span>
        <span>{CONFIDENCE[e.overallConfidence]}</span>
      </p>
      <h2 id="ai-feedback" className="text-[21px] font-bold text-ink sm:text-[24px]">
        What to work on next
      </h2>
      <p className="text-[15px] text-ink-secondary">{intro}</p>
      <ol className="mt-2 flex flex-col">
        {steps.map(([tag, title, text], i) => (
          <li key={tag} className="flex gap-3.5 border-t border-(--rule) py-4 sm:gap-[18px] sm:py-[18px]">
            <StepCircle n={i + 1} />
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="label-muted">{tag}</p>
              <p className="text-[16px] font-semibold text-ink sm:text-[17px]">{title}</p>
              <p className="text-[15px] leading-relaxed text-ink">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Patterns({ e, title }: { e: AiEvaluation; title: string }) {
  if (e.dimensions.length === 0) return null;
  return (
    <section aria-labelledby="ai-patterns" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <p className="label-muted">
          AI-assisted · {e.dimensions.length} {e.dimensions.length === 1 ? "pattern" : "patterns"}
        </p>
        <h2 id="ai-patterns" className="text-[21px] font-bold text-ink sm:text-[24px]">
          {title}
        </h2>
        <p className="text-[15px] text-ink-secondary">Words, not scores. Each one quotes what it is based on.</p>
      </div>
      <ul className="grid gap-3 sm:gap-4 md:grid-cols-2">
        {e.dimensions.map((d) => {
          const override = e.review?.overrides.find((o) => o.dimension === d.id);
          return (
            <li key={d.id} className="flex flex-col gap-2.5 rounded-card border border-hairline bg-white p-4 sm:p-[22px]">
              <p className="text-[16px] font-semibold text-ink">{d.name}</p>
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-ink">
                  <RatingMark rating={override?.rating ?? d.rating} />
                  {override ? `Mentor: ${RATING[override.rating]}` : RATING[d.rating]}
                </span>
                {override && <span className="text-[13px] text-ink-secondary line-through">AI: {RATING[d.rating]}</span>}
              </p>
              {override && <p className="text-[14px] leading-normal text-ink">Mentor: {override.reason}</p>}
              <p className="text-[14px] leading-normal text-ink">{d.note}</p>
              {d.evidence.length > 0 && (
                <ul className="flex flex-col gap-1 border-l-2 border-hairline pl-3">
                  {d.evidence.map((q) => (
                    <li key={q} className="text-[14px] leading-normal text-ink-secondary italic">
                      “{q}”
                    </li>
                  ))}
                </ul>
              )}
              <span className="text-[13px] text-ink-secondary">{CONFIDENCE[d.confidence]}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function About({ text }: { text: string }) {
  return (
    <section aria-labelledby="about-feedback" className={cn(PANEL, "gap-2.5 px-4 py-5 sm:p-7")}>
      <p className="label-muted">About this feedback</p>
      <h2 id="about-feedback" className="text-[20px] font-bold text-ink">
        Practice help, not a result
      </h2>
      <p className="text-[15px] leading-relaxed text-ink-secondary">{text}</p>
    </section>
  );
}

/** Pending, failed or nothing to evaluate: one card, with the way forward. */
function StateCard({ state }: { state: Exclude<AiFeedbackViewState, { status: "ready" }> }) {
  const retry = state.status === "unavailable" && "retry" in state ? state.retry : null;
  const copy =
    state.status === "pending"
      ? { title: "Feedback is being prepared", text: "Your answers are saved. This usually takes a minute; you'll get a notification when it's ready." }
      : state.status === "none"
        ? { title: "No feedback for this attempt", text: "Nothing was written, so there was nothing to evaluate." }
        : retry && retry.triesLeft > 0
          ? { title: "We couldn't prepare feedback this time", text: "Your answers are saved. Tap Try again and we'll prepare it again." }
          : {
              title: "AI feedback isn't available for this attempt",
              text: retry
                ? "Your answers are saved. We tried several times and couldn't prepare it. Keep practising: each new attempt gets its own feedback."
                : "Your answers are saved. Keep practising: each new attempt gets its own feedback.",
            };
  const Icon = state.status === "pending" ? Clock : Info;
  return (
    <section
      role={state.status === "pending" ? "status" : undefined}
      aria-labelledby="feedback-state"
      className={cn(PANEL, "items-center gap-2.5 px-4 py-6 text-center sm:px-8 sm:py-10")}
    >
      <Icon aria-hidden="true" size={24} className="text-ink-secondary" />
      <p className="label-muted">AI-assisted feedback</p>
      <h2 id="feedback-state" className="text-[20px] leading-snug font-bold text-ink">
        {copy.title}
      </h2>
      <p className="max-w-md text-[15px] leading-normal text-ink-secondary">{copy.text}</p>
      {state.status === "pending" && <StillPreparing />}
      {retry && retry.triesLeft > 0 && <RetryFeedback jobId={retry.jobId} triesLeft={retry.triesLeft} />}
    </section>
  );
}

/** The submitted answers, folded so the feedback stays first. */
export function AnswersFold({ items }: { items: { prompt: string; response: string }[] }) {
  const answered = items.filter((i) => i.response.trim() !== "").length;
  return (
    <details className="group rounded-panel border border-hairline bg-white">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[16px] font-semibold text-ink sm:min-h-16 sm:px-7 sm:text-[17px] [&::-webkit-details-marker]:hidden">
        <span>
          Your answers · {answered} of {items.length} answered
        </span>
        <span aria-hidden="true" className="text-[15px] text-brand-accent">
          <span className="group-open:hidden">Show</span>
          <span className="hidden group-open:inline">Hide</span>
        </span>
      </summary>
      <ol className="flex flex-col px-4 pb-3 sm:px-7 sm:pb-5">
        {items.map((it, i) => (
          <li key={i} className="flex flex-col gap-1 border-t border-(--rule) py-3 sm:grid sm:grid-cols-[minmax(0,14rem)_1fr] sm:gap-4 sm:py-3.5">
            <span className="text-[13px] text-ink-secondary sm:text-[15px]">
              {i + 1}. {it.prompt}
            </span>
            {it.response.trim() ? (
              <span className="text-[15px] leading-normal whitespace-pre-wrap text-ink">{it.response}</span>
            ) : (
              <span className="text-[15px] text-ink-secondary italic">Not answered</span>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}

export function FeedbackReport({
  state,
  intro,
  patternsTitle,
  about,
  main,
  aside,
  notice,
}: {
  state: AiFeedbackViewState;
  /** One line under "What to work on next". */
  intro: string;
  patternsTitle: string;
  /** The "About this feedback" sentence. */
  about: string;
  /** Shown under the feedback (e.g. the answers). */
  main?: ReactNode;
  /** Shown in the side column (e.g. what the student sent). */
  aside?: ReactNode;
  /** While there is no feedback to read: why nothing is lost. */
  notice?: ReactNode;
}) {
  const e = state.status === "ready" ? state.evaluation : null;
  return (
    // On phones both columns flow as one list (display: contents) so the mentor's view can come first.
    <div className="flex flex-col gap-5 sm:gap-8 lg:grid lg:grid-cols-3 lg:items-start">
      <div className="contents lg:col-span-2 lg:flex lg:flex-col lg:gap-8">
        {e ? (
          <>
            <Steps e={e} intro={intro} />
            <Patterns e={e} title={patternsTitle} />
          </>
        ) : (
          <StateCard state={state as Exclude<AiFeedbackViewState, { status: "ready" }>} />
        )}
        {main}
        {!e && notice && <p className="order-last rounded-card border border-hairline bg-white px-4 py-3.5 text-[14px] leading-normal text-ink-secondary lg:order-none">{notice}</p>}
      </div>
      <div className="contents lg:flex lg:flex-col lg:gap-8">
        {e && <MentorView e={e} />}
        {aside}
        {e && <About text={about} />}
      </div>
    </div>
  );
}
