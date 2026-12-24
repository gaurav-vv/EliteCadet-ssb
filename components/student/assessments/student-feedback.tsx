import { formatIstDay } from "@/lib/server/sessions/validation";
import { MENTOR_DIMENSIONS, MENTOR_RATING_LEVELS, type FeedbackRecord } from "@/types/assessments";
import "@/styles/t123-sessions.css";

// The student's view of reviewed mentor feedback (T123, Field Manual): who
// reviewed it and when, the score, the evaluation by area on ruled rows, then
// strengths / areas to improve / comments. It is the mentor's guidance on
// preparation, never an SSB selection outcome (AGENTS.md §11, specs.md §7.5).
export function StudentFeedback({ feedback, maxScore }: { feedback: FeedbackRecord; maxScore: number }) {
  const name = feedback.mentorName;
  const blocks = [
    { label: "Strengths", value: feedback.strengths },
    { label: "Areas to improve", value: feedback.improvementAreas },
    { label: "Comments", value: feedback.comments },
  ].filter((b): b is { label: string; value: string } => Boolean(b.value));
  return (
    <section aria-labelledby="feedback-heading" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
      <p className="label-muted">
        Mentor feedback{feedback.reviewedAt ? ` · ${formatIstDay(feedback.reviewedAt)}` : ""}
      </p>
      <h2 id="feedback-heading" className="text-[21px] font-bold text-ink sm:text-[24px]">
        {name ? `What ${name.split(" ")[0]} said` : "What your mentor said"}
      </h2>
      <p className="text-[15px] text-ink-secondary">{name ? `Reviewed by ${name}, your mentor.` : "Reviewed by your mentor."}</p>
      {feedback.score !== null && (
        <p className="assess-score flex items-baseline gap-1.5 py-3">
          <span className="font-[family-name:var(--font-serif)] text-[36px] leading-none font-bold text-ink">{feedback.score}</span>
          <span className="text-[17px] text-ink-secondary">/ {maxScore}</span>
          <span className="flex-1" />
          <span className="text-[14px] text-ink-secondary">Score</span>
        </p>
      )}
      {feedback.dimensions.length > 0 && (
        <div className="flex flex-col gap-1 pt-1">
          <p className="label-muted">Mentor evaluation by area</p>
          <ul className="ruled">
            {feedback.dimensions.map((d) => (
              <li key={d.dimension} className="flex flex-col gap-1.5 py-3.5">
                <p className="text-[16px] text-ink">
                  <span className="font-semibold">{MENTOR_DIMENSIONS[d.dimension].name}</span>
                  <span className="text-ink-secondary"> · {MENTOR_RATING_LEVELS[d.rating]}</span>
                </p>
                <p className="text-[15px] whitespace-pre-wrap text-ink-secondary">
                  <span className="font-semibold text-ink">Seen: </span>
                  {d.evidence}
                </p>
                <p className="text-[15px] whitespace-pre-wrap text-ink-secondary">
                  <span className="font-semibold text-ink">Next: </span>
                  {d.recommendation}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {blocks.map((b) => (
        <div key={b.label} className="flex flex-col gap-1.5 border-t border-(--rule) pt-3.5">
          <p className="label-muted">{b.label}</p>
          <p className="text-[15px] whitespace-pre-wrap text-ink">{b.value}</p>
        </div>
      ))}
      <p className="mt-1 text-[13px] text-ink-secondary">Feedback from your mentor to guide your preparation. It isn&apos;t an SSB result.</p>
    </section>
  );
}
