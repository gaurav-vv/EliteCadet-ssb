import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import {
  AssessmentStatusTag,
  EvaluationStatusTag,
} from "@/components/assessments/assessment-tags";
import { CategoryTag } from "@/components/content/content-tags";
import { AssessmentForm } from "@/components/mentor/assessments/assessment-form";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { StepCircle } from "@/components/ui/step-circle";
import { changeAssessmentStatusAction } from "@/lib/actions/assessments";
import { getActor } from "@/lib/server/auth/guard";
import { findMyBatchIds } from "@/lib/server/academy-people/repository";
import { getMentorAssessment } from "@/lib/server/assessments/service";
import { formatIstDay, utcIsoToIst } from "@/lib/server/sessions/validation";
import { evaluationStatusOf } from "@/types/assessments";

export const metadata: Metadata = { title: "Assessment" };

export default async function MentorAssessmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getMentorAssessment(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data)
    return (
      <div className="field-manual">
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this assessment. Please try again."
          }
        />
      </div>
    );
  const { assessment: a, attempts } = result.data;
  const actor = await getActor();
  const batches = actor ? await findMyBatchIds(actor.id) : { data: [] };

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/assessments"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ Assessments
      </Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <p className="eyebrow">Assessments</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            {a.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-[14.5px] text-ink-secondary">
            <AssessmentStatusTag status={a.status} />
            <CategoryTag category={a.category} />
            <span>
              {a.batchName} · {a.questions.length} questions · out of{" "}
              {a.maxScore}
            </span>
            {a.dueAt && <span>· due {formatIstDay(a.dueAt)}</span>}
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {a.status === "draft" && (
            <ConfirmActionDialog
              triggerLabel="Open for answers"
              title="Open this assessment?"
              description="Students in the batch can answer it. Questions can't be changed afterwards."
              confirmLabel="Open for answers"
              action={changeAssessmentStatusAction.bind(
                null,
                a.id,
                "published",
              )}
            />
          )}
          {a.status === "published" && (
            <ConfirmActionDialog
              triggerLabel="Close"
              title="Close this assessment?"
              description="No new answers are accepted. You can still review submissions, and reopen it."
              confirmLabel="Close"
              destructive
              action={changeAssessmentStatusAction.bind(null, a.id, "closed")}
            />
          )}
          {a.status === "closed" && (
            <ConfirmActionDialog
              triggerLabel="Reopen"
              title="Reopen this assessment?"
              description="Students who haven't submitted can answer again until it's closed or due."
              confirmLabel="Reopen"
              action={changeAssessmentStatusAction.bind(
                null,
                a.id,
                "published",
              )}
            />
          )}
        </div>
      </div>

      {a.status === "draft" ? (
        <AssessmentForm
          batches={batches.data ?? []}
          assessmentId={a.id}
          initial={{
            batchId: a.batchId,
            title: a.title,
            instructions: a.instructions ?? "",
            category: a.category,
            questions: a.questions.map((q) => q.prompt),
            maxScore: String(a.maxScore),
            dueDate: a.dueAt ? utcIsoToIst(a.dueAt).date : "",
          }}
        />
      ) : (
        <Section
          id="questions"
          eyebrow="Questions"
          title="What students answer"
          sub={a.instructions ?? undefined}
        >
          <ol aria-label="Questions">
            {a.questions.map((q, i) => (
              <li
                key={q.id}
                className="flex gap-3.5 border-t border-(--rule) py-3.5"
              >
                <StepCircle tone="muted" size="sm">
                  {i + 1}
                </StepCircle>
                <span className="text-[15.5px] leading-relaxed text-ink">
                  {q.prompt}
                </span>
              </li>
            ))}
          </ol>
        </Section>
      )}

      <Section id="submissions" eyebrow="Submissions" title="Who has answered">
        {attempts.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 rounded-card border border-hairline px-5 py-8 text-center">
            <p className="text-[17px] font-semibold text-ink">
              No submissions yet
            </p>
            <p className="text-[14.5px] text-ink-secondary">
              {a.status === "draft"
                ? "Open the assessment so students can answer."
                : "Submitted answers appear here for review."}
            </p>
          </div>
        ) : (
          <ul aria-label="Submissions">
            {attempts.map((t) => (
              <li key={t.id} className="border-t border-(--rule)">
                <Link
                  href={`/mentor/evaluations/${t.id}`}
                  className="flex min-h-11 items-center justify-between gap-4 py-3.5 no-underline hover:bg-(--tint-selected)"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[15.5px] font-semibold text-ink">
                      {t.studentName ?? "Student"}
                    </span>
                    <span className="text-[13.5px] text-ink-secondary">
                      Submitted{" "}
                      {t.submittedAt ? formatIstDay(t.submittedAt) : ""}
                    </span>
                  </span>
                  <EvaluationStatusTag
                    status={evaluationStatusOf(t) ?? "pending"}
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
