import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { NextSteps } from "@/components/ui/next-steps";
import { BigStat, PageSection } from "@/components/ui/page-section";
import { mentorSteps } from "@/lib/mentor/today";
import { formatIstTimeRange } from "@/lib/server/sessions/validation";
import type { MentorDashboard } from "@/types/dashboards";

// The mentor's Home (2026-10-20): what needs you today, in order, then your
// batches in three numbers and who is flagged. Only this mentor's batches
// (specs.md §8a.4e).
export function MentorHome({ d, openQuestions }: { d: MentorDashboard; openQuestions: number }) {
  const steps = mentorSteps(d, openQuestions, formatIstTimeRange);
  return (
    <div className="flex flex-col gap-6">
      <PageSection
        headingLevel={1}
        eyebrow="Today"
        title={`Welcome back, ${d.firstName}`}
        intro={steps.length > 0 ? `${steps.length === 1 ? "One thing needs" : `${steps.length} things need`} you today, in order. Start with the first.` : undefined}
      >
        {d.menteeCount === 0 ? (
          <div className="rounded-card bg-surface-base">
            <EmptyState icon={<Users aria-hidden="true" size={22} />} title="You're not on a batch yet" description="Your academy admin assigns mentors to batches; those students appear here." />
          </div>
        ) : (
          <NextSteps steps={steps} doneText="Nothing needs you right now. Reviews, questions and sessions will show up here." />
        )}
      </PageSection>

      <PageSection
        tone="grey"
        eyebrow="Your batches"
        title="How your mentees are doing"
        action={
          <Link href="/mentor/mentees" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-accent no-underline hover:underline">
            All mentees <ArrowRight aria-hidden="true" size={16} />
          </Link>
        }
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <BigStat value={String(d.menteeCount)} label={d.menteeCount === 1 ? "Mentee" : "Mentees"} />
          <BigStat value={String(d.sessionsNext7Days)} label="Sessions in the next 7 days" />
          <BigStat value={d.avgScorePct === null ? "—" : `${d.avgScorePct}%`} label="Average reviewed score" />
        </div>
        {d.attention.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="text-[15px] font-semibold text-ink">Flagged for a look</h3>
            <ListPanel>
              {d.attention.map((a) => (
                <ListRow key={a.studentId} href={`/mentor/mentees/${a.studentId}`}>
                  <span className="min-w-0 truncate text-sm text-ink">{a.name}</span>
                  <StatusBadge label={a.reason} tone="warning" className="whitespace-normal" />
                </ListRow>
              ))}
            </ListPanel>
          </div>
        )}
      </PageSection>
    </div>
  );
}
