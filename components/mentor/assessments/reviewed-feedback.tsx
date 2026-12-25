import { MENTOR_DIMENSIONS, MENTOR_RATING_LEVELS } from "@/types/assessments";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import type { FeedbackRecord } from "@/types/assessments";

// A submitted review as its mentor sees it (Field Manual, T123). The shared FeedbackView is the
// student's version and is untouched.
export function ReviewedFeedback({
  feedback,
  maxScore,
}: {
  feedback: FeedbackRecord;
  maxScore: number;
}) {
  const block = (label: string, value: string | null) =>
    value ? (
      <div className="flex flex-col gap-1 border-t border-(--rule) pt-4">
        <span className="label-muted">{label}</span>
        <p className="text-[15.5px] leading-relaxed whitespace-pre-wrap text-ink">
          {value}
        </p>
      </div>
    ) : null;
  return (
    <Section
      id="feedback"
      eyebrow="Mentor feedback"
      title="Your submitted review"
      sub="Locked once submitted. The student can see it."
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        {feedback.score !== null && (
          <p className="text-ink">
            <span className="font-serif text-[44px] leading-none">
              {feedback.score}
            </span>
            <span className="text-[22px] text-ink-secondary">
              {" "}
              / {maxScore}
            </span>
          </p>
        )}
        <p className="text-[14px] text-ink-secondary">
          {feedback.mentorName ?? "Your mentor"}
          {feedback.reviewedAt ? ` · ${formatIstDay(feedback.reviewedAt)}` : ""}
        </p>
      </div>
      {block("Strengths", feedback.strengths)}
      {block("Areas to improve", feedback.improvementAreas)}
      {block("Comments", feedback.comments)}
      {feedback.dimensions.length > 0 && (
        <div className="flex flex-col gap-3 border-t border-(--rule) pt-4">
          <span className="label-muted">Mentor evaluation by area</span>
          <ul className="flex flex-col gap-3">
            {feedback.dimensions.map((d) => (
              <li
                key={d.dimension}
                className="rounded-card border border-hairline px-4 py-3.5"
              >
                <p className="text-[15px] text-ink">
                  <span className="font-semibold">
                    {MENTOR_DIMENSIONS[d.dimension].name}
                  </span>
                  <span className="text-ink-secondary">
                    {" "}
                    · {MENTOR_RATING_LEVELS[d.rating]}
                  </span>
                </p>
                <p className="mt-1 text-[14px] whitespace-pre-wrap text-ink-secondary">
                  <span className="text-ink">Seen: </span>
                  {d.evidence}
                </p>
                <p className="mt-1 text-[14px] whitespace-pre-wrap text-ink-secondary">
                  <span className="text-ink">Next: </span>
                  {d.recommendation}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Section>
  );
}
