import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import {
  Identity,
  JumpNav,
  PracticeSection,
  ProgressSection,
  ReadinessSection,
  Section,
  RuledRows,
} from "@/components/mentor/mentee/mentee-sections";
import { getMyMentee } from "@/lib/server/academy-people/service";
import { EvaluationStatusTag } from "@/components/assessments/assessment-tags";
import { getMenteeHistory } from "@/lib/server/assessments/service";
import { evaluationStatusOf } from "@/types/assessments";
import { formatDay } from "@/lib/utils/format-date";
import { getMenteeProgress } from "@/lib/server/progress/service";
import { getMenteePractice } from "@/lib/server/practice/service";
import { getMenteeDiscussions } from "@/lib/server/ai/discussion";
import { getMenteeInterviews } from "@/lib/server/ai/interview";
import { getStudentReadiness } from "@/lib/server/readiness/service";

export const metadata: Metadata = { title: "Mentee" };

// Only a student in one of this mentor's batches. Any other id — another
// batch, another academy, or nonexistent — is the same "not found" (specs §7.4).
export default async function MenteeDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [
    result,
    history,
    progress,
    practice,
    interviews,
    discussions,
    readiness,
  ] = await Promise.all([
    getMyMentee(id),
    getMenteeHistory(id),
    getMenteeProgress(id),
    getMenteePractice(id),
    getMenteeInterviews(id, 5),
    getMenteeDiscussions(id, 5),
    getStudentReadiness(id, new Date().toISOString()),
  ]);
  if (!result.ok && result.error?.code === "not_found") notFound();

  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-6">
        <Link
          href="/mentor/mentees"
          className="text-[15px] font-semibold text-ink-secondary no-underline"
        >
          ‹ Mentees
        </Link>
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this student. Please try again."
          }
        />
      </div>
    );
  }

  const { student, mentors } = result.data;
  const name = student.fullName || student.email || "Unnamed student";
  const firstName = name.split(" ")[0];
  const hasAi =
    (discussions.ok && (discussions.data?.length ?? 0) > 0) ||
    (interviews.ok && (interviews.data?.length ?? 0) > 0);
  const hasReadiness = readiness.ok && !!readiness.data;
  const nav = [
    { id: "progress", label: "Progress" },
    ...(hasReadiness ? [{ id: "readiness", label: "Readiness" }] : []),
    { id: "practice", label: "Practice" },
    ...(hasAi
      ? [{ id: "ai-practice", label: "Interviews and discussions" }]
      : []),
    { id: "assessments", label: "Assessments" },
  ];
  const rows = history.data ?? [];

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/mentees"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ Mentees
      </Link>
      <Identity
        name={name}
        email={student.email ?? "No email on file"}
        batch={student.batchName}
        mentors={mentors.map((m) => m.name).join(", ")}
        lastLogin={formatDay(student.lastLoginAt) ?? null}
      />
      <JumpNav items={nav} />

      {progress.ok && progress.data ? (
        <ProgressSection
          progress={progress.data}
          firstName={firstName}
          emptyHint="Their trend starts once you review a submitted assessment."
        />
      ) : (
        <Section
          id="progress"
          eyebrow="Progress"
          title={`How ${firstName} is doing`}
        >
          <RetryErrorState
            message={
              progress.error?.message ??
              "We couldn't load this student's progress. Please try again."
            }
          />
        </Section>
      )}

      {readiness.ok && readiness.data && (
        <ReadinessSection profile={readiness.data} />
      )}

      {practice.ok && practice.data ? (
        <PracticeSection
          studentId={id}
          firstName={firstName}
          answers={practice.data.answers}
          attempts={practice.data.attempts}
        />
      ) : (
        <Section
          id="practice"
          eyebrow="Practice"
          title={`What ${firstName} has practised`}
        >
          <RetryErrorState
            message={
              practice.error?.message ??
              "We couldn't load this student's practice. Please try again."
            }
          />
        </Section>
      )}

      {hasAi && (
        <Section
          id="ai-practice"
          eyebrow="Interviews and discussions"
          title="AI practice sessions"
          sub="Group discussions use simulated participants."
        >
          <RuledRows
            label="AI practice sessions"
            rows={[
              ...(interviews.data ?? []).map((iv) => ({
                id: iv.id,
                href: `/mentor/mentees/${id}/interviews/${iv.id}`,
                title: `${iv.mode === "mock" ? "Mock interview" : iv.mode === "topic" ? "Topic interview" : "Guided interview"}${iv.topic ? ` · ${iv.topic}` : ""}`,
                meta: `${formatDay(iv.createdAt)} · ${iv.answered} of ${iv.maxQuestions} answered${iv.status === "active" ? " · in progress" : ""}`,
                end: "Open →",
              })),
              ...(discussions.data ?? []).map((d) => ({
                id: d.id,
                href: `/mentor/mentees/${id}/discussions/${d.id}`,
                title: `Group discussion: ${d.topic}`,
                meta: `${formatDay(d.createdAt)} · ${d.studentTurns} of ${d.maxTurns} points${d.status === "active" ? " · in progress" : ""}`,
                end: "Open →",
              })),
            ]}
          />
        </Section>
      )}

      <Section
        id="assessments"
        eyebrow="Assessments"
        title="Assessments and evaluations"
      >
        {rows.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 rounded-card border border-hairline px-5 py-8 text-center">
            <p className="text-[17px] font-semibold text-ink">
              No submissions yet
            </p>
            <p className="text-[14.5px] text-ink-secondary">
              Assessments this student submits in your batches appear here.
            </p>
          </div>
        ) : (
          <ul aria-label="Assessments and evaluations">
            {rows.map((t) => (
              <li key={t.id} className="border-t border-(--rule)">
                <Link
                  href={`/mentor/evaluations/${t.id}`}
                  className="flex min-h-11 items-center justify-between gap-4 py-3.5 no-underline hover:bg-(--tint-selected)"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-[15px] font-semibold text-ink">
                      {t.assessmentTitle}
                    </span>
                    <span className="text-[13.5px] text-ink-secondary">
                      {t.feedback?.status === "reviewed" &&
                      t.feedback.score !== null
                        ? `Score ${t.feedback.score} / ${t.maxScore}`
                        : "Not reviewed yet"}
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
