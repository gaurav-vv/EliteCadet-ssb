// Role dashboards (specs.md §8a.4e, Phase 9). Every field comes from a real
// row — no readiness score (status.md Decisions, T088). Mission and streak
// come from saved practice (T083b).

import type { ContestSummary } from "@/types/contests";
import type { AttentionStudent, CategoryAverage, ProgressSummary, Recommendation } from "@/types/progress";
import type { JourneyDayProgress, JourneyMission } from "@/types/practice";
import type { ReadinessProfile } from "@/types/readiness";
import type { RoadmapAction, RoadmapFocus } from "@/types/roadmap";
import type { SessionRecord } from "@/types/sessions";

export interface ActivityEntry {
  id: string;
  title: string;
  detail: string;
  at: string;
  href: string;
}

export interface StudentDashboard {
  firstName: string;
  summary: ProgressSummary;
  nextSession: SessionRecord | null;
  recommendations: Recommendation[];
  recentActivity: ActivityEntry[];
  /** The next self-paced practice bank to work on (Today's Mission). */
  mission: JourneyMission;
  /** Today's Mission from the roadmap (FR-DASH-01), each with its reason. */
  today: RoadmapAction[];
  /** Readiness profile states (FR-DASH-02); null if it couldn't be loaded. */
  readiness: ReadinessProfile | null;
  /** Consecutive IST days with practice, ending today or yesterday; null if it couldn't be loaded. */
  streakDays: number | null;
  /**
   * True when something Today's steps are built from couldn't be loaded, so an empty
   * list must not be shown as "all done" (audit item 11).
   */
  stepsIncomplete: boolean;
  /** Whether the student belongs to an academy (mentor reviews and sessions come with one). */
  hasAcademy: boolean;
  /** Problem-set problems solved; read only for students with no academy, null otherwise or if it failed. */
  problemsSolved: number | null;
  /** This week's contest; null when there is none or it couldn't be loaded. */
  contest: ContestSummary | null;
  /** The student's saved SSB date (YYYY-MM-DD), whole days from today in IST (0 = today, negative = passed); null when no date is saved or preferences couldn't be loaded. */
  targetSsbDate: string | null;
  daysToTarget: number | null;
  /** Progress through each SSB day's self-paced practice; null when the journey couldn't be loaded. */
  journeyDays: JourneyDayProgress[] | null;
  /** The area with the most to gain right now (the plan's first focus area); null when there is none yet. */
  focus: RoadmapFocus | null;
}

export interface MenteeRow {
  studentId: string;
  name: string;
  batchName: string | null;
  avgScorePct: number | null;
  lastScorePct: number | null;
  trend: "up" | "down" | "flat" | null;
}

export interface MentorDashboard {
  firstName: string;
  menteeCount: number;
  sessionsNext7Days: number;
  pendingReviews: number;
  avgScorePct: number | null;
  todaysSessions: SessionRecord[];
  reviewQueue: { attemptId: string; studentName: string; assessmentTitle: string; submittedAt: string }[];
  mentees: MenteeRow[];
  attention: AttentionStudent[];
}

export interface MentorWorkload {
  mentorId: string;
  name: string;
  invited: boolean;
  batches: number;
  sessionsNext7Days: number;
  pendingReviews: number;
}

export interface AcademyDashboard {
  academyName: string;
  totalStudents: number;
  studentsInBatch: number;
  activeBatches: number;
  batchesWithoutMentor: number;
  mentorCount: number;
  pendingInvites: number;
  summary: ProgressSummary;
  pendingReviews: number;
  sessionsNext7Days: number;
  monthlyScores: { month: string; avgPct: number; count: number }[];
  categories: CategoryAverage[];
  scoreBuckets: { label: string; count: number }[];
  batches: { batchId: string; name: string; studentCount: number; avgScorePct: number | null }[];
  attention: AttentionStudent[];
  recentActivity: ActivityEntry[];
  upcomingSessions: SessionRecord[];
  mentors: MentorWorkload[];
  activeStudents14Days: number;
}
