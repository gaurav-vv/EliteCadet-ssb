"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Info } from "lucide-react";
import { DifficultyPips, ProblemStatusLabel } from "@/components/problems/problem-badges";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { tagLabel } from "@/lib/problems/catalog";
import { revealSolutionAction, submitProblemAction } from "@/lib/actions/problems";
import { safeAction } from "@/lib/utils/safe-action";
import type { ProblemDetail, ProblemStatus } from "@/types/problems";
import "@/styles/t123-practice.css";

const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

type Outcome = { kind: "none" } | { kind: "wrong" } | { kind: "correct" };

const LETTERS = "ABCDEFGH";

// Answer one problem. The correct option and the solution arrive from the
// server only after a correct answer or "Show solution" (0046), so nothing
// here can give the answer away. A failed request keeps the choice selected
// and retries with the same request key, so it is never counted twice.
// The question and the answer sit side by side on wide screens (T123); both
// live here so the status line updates as soon as an answer is checked.
export function ProblemSolver({ problem, acceptance = null }: { problem: ProblemDetail; acceptance?: number | null }) {
  const alreadyOpen = problem.correctOptionId !== null;
  const [selected, setSelected] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome>({ kind: "none" });
  const [tries, setTries] = useState(problem.tries);
  const [status, setStatus] = useState<ProblemStatus>(problem.status);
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
    setStatus((was) => result.data?.status ?? (was ?? "tried"));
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
  const subtitle = [problem.tags.map(tagLabel).join(" · "), problem.topic].filter(Boolean).join(" · ");

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-6">
      <section aria-labelledby="problem-title" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-5 sm:p-8">
        <div className="flex flex-col gap-2">
          <p className="eyebrow">Step 2 · Practise · Problem set</p>
          <h1 id="problem-title" className="text-[26px] leading-tight font-bold text-ink sm:text-[32px]">
            Problem {problem.number}
          </h1>
          {subtitle && <p className="text-[15px] text-ink-secondary">{subtitle}</p>}
        </div>
        <p className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-(--rule) py-3 text-[14px] text-ink">
          <DifficultyPips difficulty={problem.difficulty} />
          <ProblemStatusLabel status={status} />
          <span className="text-ink-secondary">{tries === 1 ? "1 try so far" : `${tries} tries so far`}</span>
          {acceptance !== null && <span className="text-ink-secondary">Solved by {acceptance}% of students who tried</span>}
        </p>
        <p className="text-[18px] leading-relaxed text-ink sm:text-[19px]">{problem.prompt}</p>
        <p className="text-[13px] leading-normal text-ink-secondary">EliteCadet practice question, written to the OIR format. Not an official SSB item.</p>
      </section>

      <section aria-labelledby="answer-heading" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">Your answer</p>
          <h2 id="answer-heading" className="text-[20px] font-bold text-ink sm:text-[22px]">
            Choose one option
          </h2>
        </div>
        <fieldset className="flex flex-col gap-2.5" disabled={busy !== null}>
          <legend className="sr-only">Choose one answer</legend>
          {problem.options.map((option, k) => {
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
                className="fm-option"
              >
                <span aria-hidden="true" className="fm-option-letter">
                  {LETTERS[k] ?? k + 1}
                </span>
                <span className="fm-option-label flex-1">{option.label}</span>
                {isCorrect && <span className="fm-option-tag">Correct answer</span>}
                {isWrongPick && <span className="fm-option-tag">Not this one</span>}
              </button>
            );
          })}
        </fieldset>

        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Button type="button" size="primary" disabled={!selected || busy !== null} onClick={submit}>
            {busy === "submit" ? "Checking…" : "Submit answer"}
          </Button>
          {!showAnswer && tries > 0 && (
            <Button type="button" size="primary" variant="outline" disabled={busy !== null} onClick={reveal}>
              {busy === "reveal" ? "Opening…" : "Show solution"}
            </Button>
          )}
        </div>

        <div aria-live="polite" className="flex flex-col gap-2">
          {outcome.kind === "correct" && (
            <p className="fm-callout flex items-start gap-2.5 px-3.5 py-3 text-[16px] leading-normal font-semibold" data-tone="good">
              <CheckCircle2 aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
              {afterSolution ? "Correct. This counts as solved after the solution, so it isn't on the leaderboard." : "Correct. Solved without opening the solution."}
            </p>
          )}
          {outcome.kind === "wrong" && (
            <p className="fm-callout flex items-start gap-2.5 px-3.5 py-3 text-[16px] leading-normal font-semibold text-ink">
              <Info aria-hidden="true" size={20} className="mt-0.5 shrink-0" />
              Not quite. Try another option, or open the solution.
            </p>
          )}
          {outcome.kind === "none" && solvedNow && <p className="text-[14px] text-ink-secondary">You&apos;ve solved this one. You can answer it again for practice.</p>}
          {error && (
            <p role="alert" className="text-[14px] text-danger-text">
              {error}
            </p>
          )}
        </div>

        {showAnswer && (
          <section aria-labelledby="solution-heading" className="flex flex-col gap-3 border-t border-ink pt-5">
            <p className="label-muted">Worked solution</p>
            <h2 id="solution-heading" className="text-[20px] font-bold text-ink">
              How to get there
            </h2>
            <ol className="ruled flex flex-col">
              {answer.solution.map((step, i) => (
                <li key={i} className="flex gap-3.5 py-2.5 text-[15px] leading-relaxed text-ink">
                  <StepCircle n={i + 1} size="sm" />
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        <nav aria-label="Previous and next problem" className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-3.5">
          {problem.prevKey ? (
            <Link href={`/student/practice/problems/${problem.prevKey}`} className="inline-flex min-h-11 items-center text-[15px] text-brand-accent no-underline hover:underline">
              ← Previous problem
            </Link>
          ) : (
            <span />
          )}
          {problem.nextKey && (
            <Link href={`/student/practice/problems/${problem.nextKey}`} className="inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
              Next problem →
            </Link>
          )}
        </nav>
      </section>
    </div>
  );
}
