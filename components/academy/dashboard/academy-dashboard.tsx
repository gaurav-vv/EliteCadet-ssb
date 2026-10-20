import { BatchPerformance } from "@/components/academy/dashboard/batch-performance";
import { RecentActivity } from "@/components/academy/dashboard/recent-activity";
import { StudentPerformanceChart } from "@/components/academy/dashboard/student-performance-chart";
import { UpcomingSessions } from "@/components/academy/dashboard/upcoming-sessions";
import { NextSteps } from "@/components/ui/next-steps";
import { BigStat, PageSection } from "@/components/ui/page-section";
import type { DashboardMetric, DashboardTask } from "@/types/academy";
import type { AcademyDashboard as AcademyDashboardData } from "@/types/dashboards";

interface AcademyDashboardProps {
  data: AcademyDashboardData;
  view: { metrics: DashboardMetric[]; tasks: DashboardTask[] };
  adminFirstName: string;
}

// The academy admin's Home (2026-10-20, AGENTS.md §7.0): what needs attention,
// in order, then the academy in five numbers, this week, and the trend.
// Every value comes from lib/server/dashboards (real rows).
export function AcademyDashboard({ data, view, adminFirstName }: AcademyDashboardProps) {
  const steps = view.tasks.slice(0, 3).map((t) => ({ title: t.title, why: t.description, href: t.href }));
  return (
    <div className="flex flex-col gap-6">
      <PageSection
        headingLevel={1}
        eyebrow={data.academyName}
        title={`Welcome back, ${adminFirstName}`}
        intro={steps.length > 0 ? `${steps.length === 1 ? "One thing needs" : `${steps.length} things need`} attention, most urgent first.` : undefined}
      >
        <NextSteps steps={steps} doneText="Nothing needs attention right now. Flagged students, waiting reviews and unassigned batches show up here." />
      </PageSection>

      <PageSection tone="grey" eyebrow="At a glance" title="Your academy">
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-5">
          {view.metrics.map((m) => (
            <div key={m.id} className="flex flex-col gap-1">
              <BigStat value={m.value} label={m.label} />
              <span className="text-[12px] text-ink-secondary">{m.detail}</span>
            </div>
          ))}
        </div>
      </PageSection>

      <PageSection eyebrow="This week" title="Sessions and activity">
        <div className="grid gap-6 md:grid-cols-2">
          <UpcomingSessions sessions={data.upcomingSessions} />
          <RecentActivity activity={data.recentActivity} />
        </div>
      </PageSection>

      <PageSection tone="grey" eyebrow="Trend" title="How students are scoring">
        <div className="grid gap-6 md:grid-cols-2">
          <StudentPerformanceChart data={data.monthlyScores} />
          <BatchPerformance batches={data.batches} />
        </div>
      </PageSection>
    </div>
  );
}
