import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { StatusTag } from "@/components/ui/status-tag";
import { duration, istDateTime, ordinal } from "@/lib/contests/format";
import type { ContestQuestion, ContestSheet } from "@/types/contests";
import "@/styles/t123-home.css";

// A closed contest (T121, Field Manual layout T123): every question with the student's answer,
// the correct one and the worked solution. Anyone signed in can review a closed contest.
export function ContestReview({ sheet }: { sheet: ContestSheet }) {
  const { contest: c, questions } = sheet;
  const e = c.entry;
  const tookPart = Boolean(e?.finished && e.score !== null);
  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-8">
      <Link href="/student/practice/contests" className="-mb-2 inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline sm:-mb-4">
        <ArrowLeft aria-hidden="true" size={16} /> Weekly contest
      </Link>
      <header className="flex flex-col gap-2.5">
        <p className="eyebrow">Step 2 · Practise · Contest review</p>
        <h1 className="text-[28px] leading-tight font-bold text-ink sm:text-[40px]">Weekly contest #{c.number}</h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          {tookPart && e
            ? `You scored ${e.score} of ${c.questionCount}${e.rank ? `, ${ordinal(e.rank)} of ${c.participants}` : ""}${e.seconds !== null ? `, in ${duration(e.seconds)}` : ""}. Go through the ones you missed first.`
            : `Closed ${istDateTime(c.endsAt)} IST. You didn't take part — try each question before reading its solution.`}
        </p>
      </header>

      <section aria-labelledby="review-questions" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">
            {questions.length} {questions.length === 1 ? "question" : "questions"}
          </p>
          <h2 id="review-questions" className="text-[20px] font-bold text-ink sm:text-[24px]">
            Answers and worked solutions
          </h2>
        </div>
        <ol className="ruled flex flex-col">
          {questions.map((q) => (
            <ReviewItem key={q.key} q={q} showResult={Boolean(e)} />
          ))}
        </ol>
      </section>
      <p className="text-[12px] text-ink-secondary">EliteCadet practice questions, written to the OIR format — not official SSB items.</p>
    </div>
  );
}

function ReviewItem({ q, showResult }: { q: ContestQuestion; showResult: boolean }) {
  return (
    <li className="flex flex-col gap-3 py-5 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="label-muted">Question {q.number}</span>
        {showResult && (q.selected ? q.correct ? <StatusTag label="Correct" tone="success" /> : <StatusTag label="Wrong answer" tone="danger" /> : <StatusTag label="Not answered" tone="neutral" />)}
      </div>
      <p className="text-[17px] leading-relaxed font-semibold text-ink">{q.prompt}</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {q.options.map((o, i) => {
          const isAnswer = o.id === q.correctOptionId;
          const isWrongPick = o.id === q.selected && !isAnswer;
          return (
            <li key={o.id} data-correct={isAnswer || undefined} data-incorrect={isWrongPick || undefined} className="ct-option">
              <span aria-hidden="true" className="ct-letter">
                {String.fromCharCode(65 + i)}
              </span>
              <span className="flex-1">{o.label}</span>
              {isAnswer && <span className="shrink-0 text-[13px] font-semibold text-success-text">{o.id === q.selected ? "Your answer · correct" : "Correct answer"}</span>}
              {isWrongPick && <span className="shrink-0 text-[13px] font-semibold text-danger-text">Your answer</span>}
            </li>
          );
        })}
      </ul>
      {q.solution && q.solution.length > 0 && (
        <details className="rounded-control bg-surface-base px-4 py-3">
          <summary className="flex min-h-11 cursor-pointer items-center text-[15px] font-semibold text-ink">Worked solution</summary>
          {q.topic && <p className="mt-1 text-[13px] text-ink-secondary">{q.topic}</p>}
          <ol className="mt-2 list-decimal pl-5 text-[15px] leading-relaxed text-ink">
            {q.solution.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </details>
      )}
    </li>
  );
}
