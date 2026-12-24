import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronDown, ChevronLeft } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AttemptForm } from "@/components/student/assessments/attempt-form";
import { StudentFeedback } from "@/components/student/assessments/student-feedback";
import { Button } from "@/components/ui/button";
import { getStudentAssessment } from "@/lib/server/assessments/service";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { EVALUATION_STATUSES, evaluationStatusOf, type AssessmentQuestion, type AttemptRecord } from "@/types/assessments";
import { CONTENT_CATEGORIES, type ContentCategory } from "@/types/content";
import "@/styles/t123-sessions.css";

export const metadata: Metadata = { title: "Assessment" };

// Where to practise next for each assessment area (real practice pages only).
const PRACTICE_FOR: Partial<Record<ContentCategory, { label: string; href: string }>> = {
  psychology: { label: "psychology practice", href: "/student/practice/psychology" },
  gto: { label: "GTO practice", href: "/student/practice/gto" },
  interview: { label: "interview practice", href: "/student/practice/interview" },
  communication: { label: "lecturette practice", href: "/student/practice/lecturette" },
};

export default async function StudentAssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getStudentAssessment(id, new Date().toISOString());
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <RetryErrorState message={result.error?.message ?? "We couldn't load this assessment. Please try again."} />
      </div>
    );
  }
  const { assessment: a, attempt: t, open } = result.data;
  const ev = t ? evaluationStatusOf(t) : null;
  const submitted = t?.status === "submitted";
  // Status = dot + words (§7.10); the dot colour is a data attribute in t123-sessions.css.
  const status = ev
    ? { state: ev, label: EVALUATION_STATUSES[ev] }
    : open
      ? { state: "open", label: t ? "Open · draft saved" : "Open" }
      : { state: "closed", label: "Closed" };
  const meta = [`${a.questions.length} ${a.questions.length === 1 ? "question" : "questions"}`, `out of ${a.maxScore}`, a.dueAt ? `due ${formatIstDay(a.dueAt)}` : null, a.mentorName ? `set by ${a.mentorName}` : null].filter(Boolean).join(" · ");
  const practice = PRACTICE_FOR[a.category];
  const mentorFirst = a.mentorName ? a.mentorName.split(" ")[0] : null;

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <BackLink />
      <header className="-mt-2 flex max-w-3xl flex-col gap-2 sm:-mt-3 sm:gap-2.5">
        <p className="eyebrow">Practice · Assessment · {CONTENT_CATEGORIES[a.category]}</p>
        <h1 className="text-[25px] leading-tight font-bold text-ink sm:text-[36px]">{a.title}</h1>
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[15px] text-ink-secondary">
          <span className="inline-flex items-center gap-2 text-ink">
            <span aria-hidden="true" className="sess-dot" data-state={status.state} />
            {status.label}
          </span>
          <span>{meta}</span>
        </div>
        {a.instructions && <p className="mt-1 max-w-[760px] text-[16px] leading-relaxed whitespace-pre-wrap text-ink">{a.instructions}</p>}
      </header>

      {submitted && t ? (
        <div className="flex max-w-3xl flex-col gap-5">
          {t.feedback?.status === "reviewed" ? (
            <>
              <StudentFeedback feedback={t.feedback} maxScore={a.maxScore} />
              {practice && (
                <section aria-labelledby="next-step" className="do-first flex flex-col gap-2.5 rounded-panel p-4 sm:p-7">
                  <p className="eyebrow" data-tone="warm">
                    Do this next
                  </p>
                  <h2 id="next-step" className="text-[18px] font-bold text-ink">
                    Practise {CONTENT_CATEGORIES[a.category]} next
                  </h2>
                  <p className="text-[15px] text-ink-secondary">Use your mentor&apos;s feedback in your next {practice.label}.</p>
                  <Button asChild size="primary" className="w-full no-underline sm:w-fit">
                    <Link href={practice.href}>
                      Go to {practice.label}
                      <ArrowRight aria-hidden="true" size={16} />
                    </Link>
                  </Button>
                </section>
              )}
            </>
          ) : (
            <section role="status" aria-labelledby="submitted" className="flex flex-col items-start gap-3 rounded-panel border border-hairline bg-white px-4 py-6 sm:p-9">
              <p className="eyebrow">Submitted · {ev ? EVALUATION_STATUSES[ev] : "Pending review"}</p>
              <h2 id="submitted" className="text-[23px] font-bold text-ink sm:text-[26px]">
                Submitted. Your mentor will review it.
              </h2>
              <p className="text-[16px] text-ink-secondary">
                Your answers are locked now. {mentorFirst ? `${mentorFirst}'s` : "Your mentor's"} feedback will appear on this page once they&apos;ve reviewed it. We&apos;ll also tell you in Notifications.
              </p>
              <Button asChild variant="outline" size="primary" className="mt-1.5 w-full no-underline sm:w-fit">
                <Link href="/student/assessments">Back to assessments</Link>
              </Button>
            </section>
          )}
          <YourAnswers questions={a.questions} attempt={t} startOpen={t.feedback?.status !== "reviewed"} />
        </div>
      ) : open ? (
        <AttemptForm assessmentId={a.id} questions={a.questions} initial={t?.answers ?? []} />
      ) : (
        <section aria-labelledby="closed" className="flex max-w-3xl flex-col items-start gap-3 rounded-panel border border-hairline bg-white px-4 py-6 sm:p-9">
          <h2 id="closed" className="text-[21px] font-bold text-ink">
            This assessment isn&apos;t open for answers
          </h2>
          <p className="text-[15px] text-ink-secondary">{a.dueAt ? "Its due date has passed." : "Your mentor has closed it."}</p>
          <Button asChild variant="outline" size="primary" className="mt-1 w-full no-underline sm:w-fit">
            <Link href="/student/assessments">Back to assessments</Link>
          </Button>
        </section>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/student/assessments" className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] text-ink-secondary no-underline hover:text-ink">
      <ChevronLeft aria-hidden="true" size={18} />
      Assessments
    </Link>
  );
}

// The submitted answers, folded away under one button (no script needed).
function YourAnswers({ questions, attempt, startOpen }: { questions: AssessmentQuestion[]; attempt: AttemptRecord; startOpen: boolean }) {
  return (
    <details open={startOpen} className="group rounded-panel border border-hairline bg-white">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[16px] font-semibold text-ink sm:px-8 [&::-webkit-details-marker]:hidden">
        <span>Your answers ({questions.length})</span>
        <ChevronDown aria-hidden="true" size={18} className="shrink-0 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <ol className="ruled border-t border-(--rule) px-4 pb-2 sm:px-8">
        {questions.map((q, i) => (
          <li key={q.id} className="flex flex-col gap-1.5 py-3.5">
            <p className="text-[15px] font-semibold text-ink">
              {i + 1}. {q.prompt}
            </p>
            <p className="text-[15px] whitespace-pre-wrap text-ink-secondary">{attempt.answers.find((x) => x.questionId === q.id)?.answer || "No answer"}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}
