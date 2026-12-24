import { CheckCircle2, Circle, CircleDot } from "lucide-react";
import { StatusTag } from "@/components/ui/status-tag";
import { DIFFICULTY_LABEL, STATUS_LABEL } from "@/lib/problems/catalog";
import type { ProblemDifficulty, ProblemStatus } from "@/types/problems";

const DIFFICULTY_TONE = { easy: "success", medium: "warning", hard: "danger" } as const;

/** Difficulty as a dot + text label (never colour alone, AGENTS.md §7.10). */
export function DifficultyTag({ difficulty }: { difficulty: ProblemDifficulty | null }) {
  if (!difficulty) return <StatusTag label="Unrated" tone="neutral" />;
  return <StatusTag label={DIFFICULTY_LABEL[difficulty]} tone={DIFFICULTY_TONE[difficulty]} />;
}

/** The student's progress on a problem: an icon with a text label for screen readers. */
export function ProblemStatusIcon({ status }: { status: ProblemStatus }) {
  if (status === "solved" || status === "solved_after_solution") {
    return (
      <span className="inline-flex text-success-text" title={STATUS_LABEL[status]}>
        <CheckCircle2 aria-hidden="true" size={18} />
        <span className="sr-only">{STATUS_LABEL[status]}</span>
      </span>
    );
  }
  if (status === "tried") {
    return (
      <span className="inline-flex text-warning-text" title={STATUS_LABEL.tried}>
        <CircleDot aria-hidden="true" size={18} />
        <span className="sr-only">{STATUS_LABEL.tried}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex text-hairline" title="Not tried">
      <Circle aria-hidden="true" size={18} />
      <span className="sr-only">Not tried</span>
    </span>
  );
}
