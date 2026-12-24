import { cn } from "cn";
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

const PIPS: Record<ProblemDifficulty, string> = { easy: "■□□", medium: "■■□", hard: "■■■" };

/** Field Manual difficulty (T123): filled pips as a shape cue, always with the word. */
export function DifficultyPips({ difficulty }: { difficulty: ProblemDifficulty | null }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {difficulty && (
        <span aria-hidden="true" className="font-[family-name:var(--font-label)] tracking-[1px]">
          {PIPS[difficulty]}
        </span>
      )}
      {difficulty ? DIFFICULTY_LABEL[difficulty] : "Unrated"}
    </span>
  );
}

/**
 * Field Manual status (T123): a dot whose shape says the state (filled = solved,
 * thick ring = tried, thin ring = not tried) next to the word. Needs
 * styles/t123-practice.css on the page.
 */
export function ProblemStatusLabel({ status, className }: { status: ProblemStatus; className?: string }) {
  const tone = status === "solved" || status === "solved_after_solution" ? "done" : status === "tried" ? "between" : "todo";
  return (
    <span className={cn("fm-status", className)} data-tone={tone}>
      <span aria-hidden="true" className="fm-dot" data-tone={tone} />
      {status ? STATUS_LABEL[status] : "Not tried"}
    </span>
  );
}
