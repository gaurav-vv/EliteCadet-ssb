import Link from "next/link";
import { ProblemStatusIcon } from "@/components/problems/problem-badges";
import { PageSection } from "@/components/ui/page-section";
import { duration, istDateTime, ordinal } from "@/lib/contests/format";
import type { ContestSheet } from "@/types/contests";

// A closed contest (T121): every question with the student's answer, the correct one and the
// worked solution. Anyone signed in can review a closed contest.
export function ContestReview({ sheet }: { sheet: ContestSheet }) {
  const { contest: c, questions } = sheet;
  const e = c.entry;
  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/student/practice/contests" className="-mb-3 self-start text-xs text-brand-accent hover:underline">
        ← Weekly contest
      </Link>
      <PageSection
        headingLevel={1}
        eyebrow="Review"
        title={`Weekly contest #${c.number}`}
        intro={
          e?.finished && e.score !== null
            ? `You scored ${e.score} of ${c.questionCount}${e.rank ? `, ${ordinal(e.rank)} of ${c.participants}` : ""}${e.seconds !== null ? `, in ${duration(e.seconds)}` : ""}. Go through the ones you missed first.`
            : `Closed ${istDateTime(c.endsAt)} IST. You didn't take part — try each question before reading its solution.`
        }
      >
        <ol className="flex flex-col gap-4">
          {questions.map((q) => {
            const status = q.selected ? (q.correct ? "solved" : "tried") : null;
            return (
              <li key={q.key} className="flex flex-col gap-3 rounded-card border border-hairline bg-white p-5">
                <div className="flex items-start gap-3">
                  {e && <ProblemStatusIcon status={status} />}
                  <p className="text-[16px] font-medium text-ink">
                    <span className="text-ink-secondary">{q.number}.</span> {q.prompt}
                  </p>
                </div>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((o) => {
                    const isAnswer = o.id === q.correctOptionId;
                    const isWrongPick = o.id === q.selected && !isAnswer;
                    return (
                      <li
                        key={o.id}
                        data-correct={isAnswer || undefined}
                        data-incorrect={isWrongPick || undefined}
                        className="mcq-option problem-option glass-thin flex min-h-11 items-center justify-between gap-3 rounded-control px-4 py-2 text-[15px] text-ink"
                      >
                        <span>{o.label}</span>
                        {isAnswer && <span className="text-[13px] font-medium text-success-text">{o.id === q.selected ? "Your answer · correct" : "Correct answer"}</span>}
                        {isWrongPick && <span className="text-[13px] font-medium text-danger-text">Your answer</span>}
                      </li>
                    );
                  })}
                </ul>
                {e && !q.selected && <p className="text-[13px] text-ink-secondary">Not answered.</p>}
                {q.solution && q.solution.length > 0 && (
                  <details className="rounded-control bg-surface-base px-4 py-3">
                    <summary className="cursor-pointer text-[14px] font-medium text-ink">Worked solution</summary>
                    {q.topic && <p className="mt-2 text-[13px] text-ink-secondary">{q.topic}</p>}
                    <ol className="mt-2 list-decimal pl-5 text-[14px] text-ink">
                      {q.solution.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ol>
                  </details>
                )}
              </li>
            );
          })}
        </ol>
      </PageSection>
    </div>
  );
}
