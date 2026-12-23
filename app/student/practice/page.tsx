import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ContinueJourneyCard } from "@/components/practice/continue-journey-card";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { BigStat, PageSection } from "@/components/ui/page-section";
import { SSB_DAYS } from "@/lib/practice/journey";
import { getMyJourneyProgress } from "@/lib/server/practice/journey-progress";

export const metadata: Metadata = { title: "Practice" };

const TIMED = [
  { href: "/student/practice/psychology", title: "Psychology tests", note: "TAT, WAT, SRT and Self Description" },
  { href: "/student/practice/interview/ai", title: "AI interview", note: "Follow-up questions based on your answers" },
  { href: "/student/practice/lecturette", title: "Lecturette", note: "Prepare, then speak for three minutes" },
  { href: "/student/practice/gto", title: "GTO preparation", note: "Group Planning, a group discussion with simulated participants, and what needs outdoor practice" },
];

// Practice, in the order to use it (2026-10-20): pick up where you left off,
// then timed practice with feedback, then the five SSB days.
export default async function PracticePage() {
  const progress = await getMyJourneyProgress();
  const pct = progress.ok && progress.data && progress.data.overall.total > 0 ? Math.round((progress.data.overall.done / progress.data.overall.total) * 100) : 0;
  return (
    <div className="flex flex-col gap-6">
      <PageSection headingLevel={1} eyebrow="Step 2 · Practise" title="Practice" intro="Pick up where you left off. Everything you answer is saved.">
        {!progress.ok || !progress.data ? (
          <RetryErrorState message={progress.error?.message ?? "We couldn't load your progress. Please try again."} />
        ) : (
          <div className="flex flex-col gap-5">
            <ContinueJourneyCard mission={progress.data.mission} />
            <div className="grid grid-cols-2 gap-6 sm:grid-cols-3">
              <BigStat value={`${pct}%`} label="Of the 5-day journey done" />
              <BigStat value={`${progress.data.overall.done} of ${progress.data.overall.total}`} label="Practice questions answered" />
            </div>
          </div>
        )}
      </PageSection>

      <PageSection tone="grey" eyebrow="With feedback" title="Timed practice" intro="Like the real tests, with AI feedback on how you did.">
        <ul className="grid gap-3 sm:grid-cols-2">
          {TIMED.map((p) => (
            <li key={p.href}>
              <Link href={p.href} className="flex h-full items-center justify-between gap-3 rounded-card border border-hairline bg-white p-5 no-underline hover:bg-surface-base">
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold text-ink">{p.title}</span>
                  <span className="text-[13px] text-ink-secondary">{p.note}</span>
                </span>
                <ArrowRight aria-hidden="true" size={16} className="shrink-0 text-ink-secondary" />
              </Link>
            </li>
          ))}
        </ul>
      </PageSection>

      <PageSection eyebrow="The 5 SSB days" title="Day by day" intro="What happens on each day of the SSB, with practice for each task.">
        <ListPanel>
          {SSB_DAYS.map((day) => (
            <ListRow key={day.id} href={`/student/practice/${day.id}`}>
              <span className="flex items-center gap-4">
                <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-base text-[14px] font-bold text-ink">
                  {day.dayNumber}
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-[15px] font-medium text-ink">
                    Day {day.dayNumber} — {day.title}
                  </span>
                  <span className="text-[13px] text-ink-secondary">{day.description}</span>
                </span>
              </span>
            </ListRow>
          ))}
        </ListPanel>
      </PageSection>

      <PageSection tone="grey" eyebrow="Compete" title="Problem set" intro="Original OIR reasoning questions, one at a time, with worked solutions and an optional leaderboard.">
        <Link href="/student/practice/problems" className="flex items-center justify-between gap-3 rounded-card border border-hairline bg-white p-5 no-underline hover:bg-surface-base">
          <span className="flex flex-col gap-0.5">
            <span className="font-semibold text-ink">Open the problem set</span>
            <span className="text-[13px] text-ink-secondary">Easy, medium and hard questions on series, coding, directions and more</span>
          </span>
          <ArrowRight aria-hidden="true" size={16} className="shrink-0 text-ink-secondary" />
        </Link>
      </PageSection>
    </div>
  );
}
