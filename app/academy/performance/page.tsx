import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import {
  Fact,
  ProgressHeader,
  Row,
  Rows,
  StatsPanel,
  Warm,
} from "@/components/academy/progress/progress-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { getAcademyPerformance } from "@/lib/server/progress/service";

export const metadata: Metadata = { title: "Performance" };

const pct = (v: number | null) => (v === null ? "—" : `${v}%`);

// Academy-wide view (specs.md §8a.4d): per-batch averages and the students who
// need attention, each with the rule that flagged them. Scoped to the admin's
// own academy on the server and by RLS.
export default async function AcademyPerformancePage() {
  const result = await getAcademyPerformance(new Date().toISOString());
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <ProgressHeader
        title="Performance"
        sub="Mentor-reviewed scores and marked attendance across your batches."
        current="/academy/performance"
      />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load performance. Please try again."
          }
        />
      ) : (
        <>
          <StatsPanel
            label="Academy summary"
            items={[
              {
                value: pct(result.data.academy.avgScorePct),
                label: "Average score",
              },
              {
                value: String(result.data.academy.reviewedCount),
                label: "Reviewed",
              },
              {
                value: pct(result.data.academy.attendancePct),
                label: "Attendance",
              },
              {
                value: String(result.data.academy.contentCompleted),
                label: "Library read",
              },
            ]}
          />
          <Section id="attention" eyebrow="Attention" title="Needs attention">
            {result.data.attention.length === 0 ? (
              <p className="text-[15px] text-ink-secondary">
                No one is flagged right now. Students appear here for low
                scores, no recent submissions or low attendance.
              </p>
            ) : (
              <Rows>
                {result.data.attention.map((s) => (
                  <Row
                    key={s.studentId}
                    title={s.name}
                    sub={s.batchName ?? "No batch"}
                    href={`/academy/students/${s.studentId}`}
                  >
                    <Warm>{s.reason}</Warm>
                  </Row>
                ))}
              </Rows>
            )}
          </Section>
          <Section id="batches" eyebrow="Batches" title="By batch">
            {result.data.batches.length === 0 ? (
              <p className="text-[15px] text-ink-secondary">
                No active batches. Create a batch and add students to see its
                performance.
              </p>
            ) : (
              <Rows>
                {result.data.batches.map((b) => (
                  <Row
                    key={b.batchId}
                    title={b.batchName}
                    sub={`${b.students} ${b.students === 1 ? "student" : "students"}`}
                    href={`/academy/batches/${b.batchId}`}
                  >
                    <Fact label="Avg score" value={pct(b.avgScorePct)} />
                    <Fact label="Attendance" value={pct(b.attendancePct)} />
                    <Fact label="Reviewed" value={b.reviewedCount} />
                    <Fact label="Practice done" value={b.practiceDone} />
                  </Row>
                ))}
              </Rows>
            )}
          </Section>
        </>
      )}
    </div>
  );
}
