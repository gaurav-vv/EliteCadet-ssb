import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import {
  Fact,
  ProgressHeader,
  Row,
  Rows,
  StatsPanel,
} from "@/components/academy/progress/progress-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { CategoryBars } from "@/components/progress/progress-views";
import { getAcademyDashboard } from "@/lib/server/dashboards/service";

export const metadata: Metadata = { title: "Reports" };

// Same data as the dashboard (lib/server/dashboards), laid out for review.
// Charts only where real points exist; otherwise a plain "not enough data" line.
export default async function ReportsPage() {
  const result = await getAcademyDashboard(new Date().toISOString());
  const sub =
    "Academy-wide numbers from reviewed assessments, marked attendance and submissions.";
  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-5 pb-10">
        <ProgressHeader title="Reports" sub={sub} current="/academy/reports" />
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load reports. Please try again."
          }
        />
      </div>
    );
  }
  const d = result.data;
  const scored = d.scoreBuckets.reduce((s, b) => s + b.count, 0);
  const maxBucket = Math.max(1, ...d.scoreBuckets.map((b) => b.count));

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <ProgressHeader title="Reports" sub={sub} current="/academy/reports" />
      <StatsPanel
        label="Summary"
        items={[
          { value: String(d.totalStudents), label: "Students" },
          {
            value: String(d.activeStudents14Days),
            label: "Submitted, last 14 days",
          },
          {
            value:
              d.summary.avgScorePct === null
                ? "—"
                : `${d.summary.avgScorePct}%`,
            label: "Average score",
          },
          {
            value:
              d.summary.attendancePct === null
                ? "—"
                : `${d.summary.attendancePct}%`,
            label: "Attendance",
          },
        ]}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <Section
          id="scores"
          eyebrow="Scores"
          title="Students by average score"
          sub={
            scored === 0
              ? undefined
              : `${scored} of ${d.totalStudents} students have a reviewed score.`
          }
        >
          {scored === 0 ? (
            <p className="text-[15px] text-ink-secondary">
              Not enough data yet. No student has a reviewed assessment yet.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {d.scoreBuckets.map((b) => (
                <li
                  key={b.label}
                  className="grid grid-cols-[100px_1fr_36px] items-center gap-3 text-[14.5px]"
                >
                  <span className="text-ink">{b.label}</span>
                  <span
                    className="h-2 overflow-hidden rounded-full bg-(--rule)"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full rounded-full bg-brand-accent"
                      style={{ width: `${(b.count / maxBucket) * 100}%` }}
                    />
                  </span>
                  <span className="text-right font-bold text-ink">
                    {b.count}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section id="areas" eyebrow="Areas" title="Scores by area">
          {d.categories.length === 0 ? (
            <p className="text-[15px] text-ink-secondary">
              Not enough data yet. Averages appear once mentors review
              assessments.
            </p>
          ) : (
            <CategoryBars categories={d.categories} />
          )}
        </Section>
      </div>

      <Section id="mentors" eyebrow="Mentors" title="Mentor workload">
        {d.mentors.length === 0 ? (
          <p className="text-[15px] text-ink-secondary">
            No mentors yet. Invite a mentor from Mentors.
          </p>
        ) : (
          <Rows>
            {d.mentors.map((m) => (
              <Row
                key={m.mentorId}
                title={m.name}
                sub={m.invited ? "Not activated yet" : "Active"}
              >
                <Fact label="Batches" value={m.batches} />
                <Fact
                  label="Sessions, next 7 days"
                  value={m.sessionsNext7Days}
                />
                <Fact label="Waiting for review" value={m.pendingReviews} />
              </Row>
            ))}
          </Rows>
        )}
      </Section>
    </div>
  );
}
