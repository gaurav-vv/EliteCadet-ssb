import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import {
  Fact,
  ProgressHeader,
  Row,
  Rows,
} from "@/components/academy/progress/progress-parts";
import { AssessmentStatusTag } from "@/components/assessments/assessment-tags";
import { getAcademyAssessments } from "@/lib/server/assessments/service";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { CONTENT_CATEGORIES } from "@/types/content";

export const metadata: Metadata = { title: "Assessments" };

export default async function AcademyAssessmentsPage() {
  const result = await getAcademyAssessments();
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <ProgressHeader
        title="Assessments"
        sub="Assessments your mentors have set, with submission and review progress."
        current="/academy/assessments"
      />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load assessments. Please try again."
          }
        />
      ) : result.data.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white px-6 py-10 text-center">
          <p className="text-[18px] font-bold text-ink">No assessments yet</p>
          <p className="mt-1 text-[15px] text-ink-secondary">
            Your mentors&apos; assessments appear here.
          </p>
        </div>
      ) : (
        <section
          aria-label="Assessments"
          className="rounded-panel border border-hairline bg-white px-4 py-2 sm:px-7"
        >
          <Rows>
            {result.data.map((a) => (
              <Row
                key={a.id}
                title={a.title}
                sub={`${a.batchName ?? "Batch"} · ${a.mentorName ?? "Mentor"}`}
              >
                <span>{CONTENT_CATEGORIES[a.category]}</span>
                <AssessmentStatusTag status={a.status} />
                <span>
                  {a.dueAt ? `Due ${formatIstDay(a.dueAt)}` : "No due date"}
                </span>
                <Fact label="Submitted" value={a.submitted} />
                <Fact
                  label="Reviewed"
                  value={`${a.reviewed} / ${a.submitted}`}
                />
              </Row>
            ))}
          </Rows>
        </section>
      )}
    </div>
  );
}
