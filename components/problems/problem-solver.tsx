"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { revealSolutionAction, submitProblemAction } from "@/lib/actions/problems";
import { safeAction } from "@/lib/utils/safe-action";
import type { ProblemDetail } from "@/types/problems";

const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

type Outcome = { kind: "none" } | { kind: "wrong" } | { kind: "correct" };

// Answer one problem. The correct option and the solution arrive from the
// server only after a correct answer or "Show solution" (0046), so nothing
// here can give the answer away. A failed request keeps the choice selected
// and retries with the same request key, so it is never counted twice.
export function ProblemSolver({ problem }: { problem: ProblemDetail }) {
  const alreadyOpen = problem.correctOptionId !== null;
  const [selected, setSelected] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome>({ kind: "none" });
  const [tries, setTries] = useState(problem.tries);
  const [answer, setAnswer] = useState<{ correctOptionId: string; solution: string[] } | null>(
    alreadyOpen ? { correctOptionId: problem.correctOptionId as string, solution: problem.solution ?? [] } : null,
  );
  const [afterSolution, setAfterSolution] = useState(problem.status === "solved_after_solution" || (alreadyOpen && problem.status !== "solved"));
  const [busy, setBusy] = useState<"submit" | "reveal" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestKey = useRef(newKey());
  const lastTried = useRef<string | null>(null);

  function choose(id: string) {
    setSelected(id);
    if (outcome.kind === "wrong") setOutcome({ kind: "none" });
    setError(null);
  }

  async function submit() {
    if (!selected || busy) return;
    // A new choice is a new answer; resending the same choice after a failure reuses the key.
    if (lastTried.current !== selected) {
      requestKey.current = newKey();
      lastTried.current = selected;
    }
    setBusy("submit");
    setError(null);
    const result = await safeAction(submitProblemAction(problem.key, selected, requestKey.current));
    setBusy(null);
    if (!result.ok || !result.data) {
      setError(result.error?.message ?? "We couldn't check your answer. Please try again.");
      return;
    }
    lastTried.current = null;
    setTries((n) => n + 1);
    if (result.data.correct) {
      setOutcome({ kind: "correct" });
      if (result.data.correctOptionId) setAnswer({ correctOptionId: result.data.correctOptionId, solution: result.data.solution ?? [] });
      if (result.data.status === "solved_after_solution") setAfterSolution(true);
    } else {
      setOutcome({ kind: "wrong" });
    }
  }

  async function reveal() {
    if (busy) return;
    setBusy("reveal");
    setError(null);
    const result = await safeAction(revealSolutionAction(problem.key));
    setBusy(null);
    if (!result.ok || !result.data) {
      setError(result.error?.message ?? "We couldn't open the solution. Please try again.");
      return;
    }
    setAnswer(result.data);
    if (problem.status !== "solved") setAfterSolution(true);
  }

  const showAnswer = answer !== null;
  const solvedNow = outcome.kind === "correct" || problem.status === "solved" || problem.status === "solved_after_solution";

  return (
    <div className="flex flex-col gap-5">
      <fieldset className="flex flex-col gap-2" disabled={busy !== null}>
        <legend className="sr-only">Choose one answer</legend>
        {problem.options.map((option) => {
          const isSelected = selected === option.id;
          const isCorrect = showAnswer && option.id === answer.correctOptionId;
          const isWrongPick = outcome.kind === "wrong" && isSelected;
          return (
            <button
              key={option.id}
              type="button"
              aria-pressed={isSelected}
              data-selected={isSelected}
              data-correct={isCorrect}
              data-incorrect={isWrongPick}
              onClick={() => choose(option.id)}
              className="mcq-option problem-option glass-thin row-hover-tint flex min-h-11 items-center justify-between gap-3 rounded-control px-4 py-2.5 text-left text-[15px] text-ink"
            >
              <span>{option.label}</span>
              {isCorrect && <span className="text-[13px] font-medium text-success-text">Correct answer</span>}
              {isWrongPick && <span className="text-[13px] font-medium text-danger-text">Not this one</span>}
            </button>
          );
        })}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size="lg" disabled={!selected || busy !== null} onClick={submit}>
          {busy === "submit" ? "Checking…" : "Submit answer"}
        </Button>
        {!showAnswer && tries > 0 && (
          <Button type="button" size="lg" variant="outline" disabled={busy !== null} onClick={reveal}>
            {busy === "reveal" ? "Opening…" : "Show solution"}
          </Button>
        )}
      </div>

      <div aria-live="polite" className="flex flex-col gap-2">
        {outcome.kind === "correct" && (
          <p className="text-[15px] font-semibold text-success-text">{afterSolution ? "Correct. This counts as solved after the solution, so it isn't on the leaderboard." : "Correct — solved."}</p>
        )}
        {outcome.kind === "wrong" && <p className="text-[15px] font-semibold text-danger-text">Not quite. Try another option, or open the solution.</p>}
        {outcome.kind === "none" && solvedNow && <p className="text-[14px] text-ink-secondary">You&apos;ve solved this one. You can answer it again for practice.</p>}
        {error && (
          <p role="alert" className="text-[14px] text-danger-text">
            {error}
          </p>
        )}
      </div>

      {showAnswer && (
        <section aria-labelledby="solution-heading" className="flex flex-col gap-2 rounded-card border border-hairline bg-surface-base p-5">
          <h2 id="solution-heading" className="text-[18px] font-bold text-ink">
            Solution
          </h2>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-[15px] text-ink-secondary">
            {answer.solution.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </section>
      )}

      <nav aria-label="Other problems" className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
        {problem.prevKey ? (
          <Link href={`/student/practice/problems/${problem.prevKey}`} className="text-[14px] text-brand-accent hover:underline">
            ← Previous problem
          </Link>
        ) : (
          <span />
        )}
        {problem.nextKey && (
          <Link href={`/student/practice/problems/${problem.nextKey}`} className="text-[14px] font-medium text-brand-accent hover:underline">
            Next problem →
          </Link>
        )}
      </nav>
    </div>
  );
}
