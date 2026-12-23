import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AssessmentStatusTag, EvaluationStatusTag } from "@/components/assessments/assessment-tags";
import { CategoryTag } from "@/components/content/content-tags";
import { EmptyState } from "@/components/ui/empty-state";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageHeader } from "@/components/ui/page-header";
import { getStudentAssessments } from "@/lib/server/assessments/service";
import { getActor } from "@/lib/server/auth/guard";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { evaluationStatusOf } from "@/types/assessments";

export const metadata: Metadata = { title: "Assessments" };

// A student with no academy (signed up on their own) has no mentor to open an
// assessment, so the empty state says so honestly and points back to Practice.
export default async function StudentAssessmentsPage() {
  // getActor reuses the profile the layout already read (memoised per request).
  const [result, actor] = await Promise.all([getStudentAssessments(), getActor()]);
  const noAcademy = actor !== null && !actor.profile.academyId;
  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader eyebrow="Me · Assessments" title="Assessments" subtitle="Written assessments from your mentors, and their feedback." />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load your assessments. Please try again."} />
      ) : result.data.length === 0 ? (
        // wrap-anywhere: a long email address must never push the page sideways at 375px.
        <div className="glass-regular rounded-card wrap-anywhere">
          {noAcademy ? (
            <EmptyState
              icon={<ClipboardCheck aria-hidden="true" size={22} />}
              title="Assessments come with an academy"
              description={`You're preparing on your own, so there are no mentor assessments here.${actor.email ? ` If you join an academy, they can add you with ${actor.email}.` : ""}`}
              action={<Link href="/student/practice" className="inline-flex min-h-11 items-center text-[13px] font-medium text-brand-accent underline-offset-4 hover:underline">Keep practising</Link>}
            />
          ) : (
            <EmptyState icon={<ClipboardCheck aria-hidden="true" size={22} />} title="No assessments yet" description="When your mentor opens one for your batch, it appears here." />
          )}
        </div>
      ) : (
        <ListPanel>
          {result.data.map((a) => {
            const ev = a.attempt ? evaluationStatusOf(a.attempt) : null;
            return (
              <ListRow key={a.id} href={`/student/assessments/${a.id}`}>
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink">{a.title}</p>
                  <p className="text-[13px] text-ink-secondary">{a.mentorName ? `${a.mentorName} · ` : ""}{a.questions.length} questions{a.dueAt ? ` · due ${formatIstDay(a.dueAt)}` : ""}</p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-3">
                  <CategoryTag category={a.category} />
                  {ev ? <EvaluationStatusTag status={ev} /> : a.attempt ? <span className="text-[13px] text-ink">Draft saved</span> : <AssessmentStatusTag status={a.status} />}
                </div>
              </ListRow>
            );
          })}
        </ListPanel>
      )}
    </div>
  );
}
