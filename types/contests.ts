// Weekly contest (T121, specs.md §8a.4j). Shapes returned by the contest_* database functions
// (0047), after validation in lib/server/contests/service.ts.
import type { ProblemOption } from "@/types/problems";

export type ContestState = "upcoming" | "open" | "closed";

export interface ContestEntry {
  startedAt: string;
  /** When the caller's attempt ends: 30 minutes after the start, or the contest's close. */
  deadline: string;
  finished: boolean;
  answered: number;
  /** Only once finished. */
  score: number | null;
  seconds: number | null;
  rank: number | null;
}

export interface ContestSummary {
  id: string;
  number: number;
  startsAt: string;
  endsAt: string;
  durationSeconds: number;
  questionCount: number;
  state: ContestState;
  /** Students who have finished. */
  participants: number;
  entry: ContestEntry | null;
}

export interface ContestQuestion {
  key: string;
  number: number;
  prompt: string;
  options: ProblemOption[];
  selected: string | null;
  /** The four fields below are null until the contest closes. */
  correct: boolean | null;
  correctOptionId: string | null;
  topic: string | null;
  solution: string[] | null;
}

export interface ContestSheet {
  contest: ContestSummary;
  questions: ContestQuestion[];
}

export interface ContestRankingRow {
  rank: number;
  name: string;
  score: number;
  seconds: number;
  isMe: boolean;
}
