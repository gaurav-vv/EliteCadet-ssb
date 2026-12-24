import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { EvaluationStatusTag } from "@/components/assessments/assessment-tags";
import { ReviewedFeedback } from "@/components/mentor/assessments/reviewed-feedback";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { FeedbackForm } from "@/components/mentor/assessments/feedback-form";
import { getAttemptForReview } from "@/lib/server/assessments/service";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { evaluationStatusOf } from "@/types/assessments";

export const metadata: Metadata = { title: "Evaluate" };

// A submitted attempt in a batch this mentor teaches; anything else is "not found".
export default async function EvaluatePage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = await params;
  const result = await getAttemptForReview(attemptId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data)
    return (
      <div className="field-manual">
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this submission. Please try again."
          }
        />
      </div>
    );
  const { assessment: a, attempt: t } = result.data;
  const f = t.feedback;

  const first = (t.studentName ?? "Student").split(" ")[0];
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/evaluations"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ Review submissions
      </Link>
      <div className="flex flex-col gap-3">
        <p className="eyebrow">Evaluations</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          {t.studentName ?? "Student"}
        </h1>
        <div className="flex flex-wrap items-center gap-3 text-[14.5px] text-ink-secondary">
          <EvaluationStatusTag status={evaluationStatusOf(t) ?? "pending"} />
          <span>
            {a.title} · {a.batchName}
            {t.submittedAt ? ` · submitted ${formatIstDay(t.submittedAt)}` : ""}
          </span>
        </div>
      </div>
      <Section id="answers" eyebrow="Answers" title={`What ${first} wrote`}>
        <ol aria-label="Answers">
          {a.questions.map((q, i) => (
            <li
              key={q.id}
              className="flex flex-col gap-2 border-t border-(--rule) py-4"
            >
              <p className="text-[15.5px] font-semibold text-ink">
                {i + 1}. {q.prompt}
              </p>
              <p className="text-[15.5px] leading-relaxed whitespace-pre-wrap text-ink">
                {t.answers.find((x) => x.questionId === q.id)?.answer || (
                  <span className="text-ink-secondary">No answer</span>
                )}
              </p>
            </li>
          ))}
        </ol>
      </Section>
      {f?.status === "reviewed" ? (
        <ReviewedFeedback feedback={f} maxScore={a.maxScore} />
      ) : (
        <FeedbackForm
          attemptId={t.id}
          maxScore={a.maxScore}
          category={a.category}
          initial={{
            score:
              f?.score !== null && f?.score !== undefined
                ? String(f.score)
                : "",
            strengths: f?.strengths ?? "",
            improvementAreas: f?.improvementAreas ?? "",
            comments: f?.comments ?? "",
            dimensions: f?.dimensions ?? [],
          }}
        />
      )}
    </div>
  );
}
