// Problem set (T119, specs.md §8a.4i). Shapes returned by the problem_* database
// functions (0046), after validation in lib/server/problems/service.ts.

export type ProblemDifficulty = "easy" | "medium" | "hard";

/** The caller's progress on one problem. */
export type ProblemStatus = "solved" | "solved_after_solution" | "tried" | null;

export interface ProblemSummary {
  key: string;
  number: number;
  prompt: string;
  difficulty: ProblemDifficulty | null;
  tags: string[];
  /** Students who tried / solved it; null until 5 students have tried (privacy). */
  tried: number | null;
  solved: number | null;
  status: ProblemStatus;
}

export interface ProblemOption {
  id: string;
  label: string;
}

export interface ProblemDetail {
  key: string;
  number: number;
  prompt: string;
  options: ProblemOption[];
  difficulty: ProblemDifficulty | null;
  tags: string[];
  topic: string | null;
  status: ProblemStatus;
  tries: number;
  prevKey: string | null;
  nextKey: string | null;
  /** Present only once the caller solved the problem or opened its solution. */
  correctOptionId: string | null;
  solution: string[] | null;
}

export interface ProblemSubmitResult {
  correct: boolean;
  status: ProblemStatus;
  correctOptionId: string | null;
  solution: string[] | null;
}

export interface ProblemReveal {
  correctOptionId: string;
  solution: string[];
}

export interface ProblemStats {
  solved: Record<ProblemDifficulty, number>;
  total: Record<ProblemDifficulty, number>;
  /** Submissions per IST day (YYYY-MM-DD), last 84 days. */
  days: { day: string; count: number }[];
}

export type LeaderboardPeriod = "week" | "all";

export interface LeaderboardRow {
  rank: number;
  name: string;
  solved: number;
  isMe: boolean;
}
