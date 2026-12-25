// Pre-session briefing (T107, FR-MENT-01). Facts are gathered by the database
// (0023 briefing_facts); the AI summary is optional and always labelled.

export type BriefingStatus = "preparing" | "ready" | "unavailable";
export type Level = "strong" | "developing" | "needs_attention";

export interface BriefingFacts {
  student: { firstName: string; entryScheme: string | null; targetSsbDate: string | null; selfReportedStage: string | null; dailyStudyMinutes: number | null };
  mentorReviews: { assessment: string; category: string; scorePct: number | null; reviewedOn: string | null; areasToImprove: string | null; ratings: { dimension: string; rating: Level; recommendation: string }[] }[];
  aiPracticeFeedback: { practice: string; on: string | null; ratings: { dimension: string; rating: Level }[]; suggestedAction: string | null }[];
  activity28d: { practiceQuestions: number; timedTests: number; aiInterviews: number; lessonsAndLibrary: number; sessionsAttended: number; sessionsMissed: number };
  lastActiveOn: string | null;
  diagnostic: { kind: string; on: string | null; knowledge: { correct: number; total: number } | null; reasoning: { correct: number; total: number } | null } | null;
  awaitingMentorReview: number;
}

export interface BriefingSummary {
  overview: string;
  focusPoints: { point: string; evidence: string }[];
  questions: string[];
}

export interface Briefing {
  id: string;
  studentId: string;
  studentName: string;
  status: BriefingStatus;
  facts: BriefingFacts;
  summary: BriefingSummary | null;
  label: string;
  createdAt: string;
}

export interface BriefingRosterRow {
  studentId: string;
  name: string;
  briefingId: string | null;
  status: BriefingStatus | null;
  createdAt: string | null;
}
