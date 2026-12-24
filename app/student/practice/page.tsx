import type { Metadata } from "next";
import { PracticeCentre } from "@/components/practice/practice-centre";
import { openAssessments } from "@/lib/practice/centre";
import { istDay } from "@/lib/problems/catalog";
import { getStudentAssessments } from "@/lib/server/assessments/service";
import { getCurrentContest } from "@/lib/server/contests/service";
import { getMyDiagnosticOverview } from "@/lib/server/diagnostic/service";
import { getMyJourneyProgress } from "@/lib/server/practice/journey-progress";
import { getMyStreak } from "@/lib/server/practice/service";
import { getMyProblemStats, getProblemList } from "@/lib/server/problems/service";

export const metadata: Metadata = { title: "Practice" };

// The practice centre (T120, redesigned T123): what to practise next, the five SSB days, timed
// tests, the problem set, and the mentor's assessments and the diagnostic. Each block loads on
// its own, so one failure (say, the problem set) never hides the rest of the page.
export default async function PracticePage() {
  const nowIso = new Date().toISOString();
  const [journey, streak, problems, stats, contest, assessments, diagnostic] = await Promise.all([
    getMyJourneyProgress(),
    getMyStreak(nowIso),
    getProblemList(),
    getMyProblemStats(),
    getCurrentContest(),
    getStudentAssessments(),
    getMyDiagnosticOverview(nowIso),
  ]);
  return (
    <PracticeCentre
      journey={journey.ok ? journey.data : undefined}
      journeyError={journey.error?.message}
      streak={typeof streak === "number" ? streak : null}
      problems={problems.ok ? problems.data : undefined}
      problemsError={problems.error?.message}
      stats={stats.ok ? stats.data : undefined}
      today={istDay(nowIso)}
      contest={contest.ok ? contest.data : undefined}
      assessments={assessments.ok && assessments.data ? openAssessments(assessments.data) : undefined}
      diagnostic={diagnostic.ok && diagnostic.data ? { takenAt: diagnostic.data.baseline?.submittedAt ?? null, nextAllowedAt: diagnostic.data.nextAllowedAt } : undefined}
      nowMs={Date.parse(nowIso)}
    />
  );
}
