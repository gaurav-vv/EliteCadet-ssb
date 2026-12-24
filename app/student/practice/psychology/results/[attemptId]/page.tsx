import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { AnswersFold, FeedbackReport, ResultHeader } from "@/components/psychology/feedback-report";
import { nounFor, shortTitle } from "@/components/psychology/test-copy";
import { getMyPsychologyAttempt } from "@/lib/server/ai/feedback";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Practice feedback" };

export default async function PsychologyResultPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const result = await getMyPsychologyAttempt(attemptId);
  if (!result.ok && result.error?.code === "not_found") notFound();

  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-4 pb-10">
        <Link href="/student/practice/psychology" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          ← Psychology
        </Link>
        <RetryErrorState message={result.error?.message ?? "We couldn't load this attempt. Please try again."} />
      </div>
    );
  }

  const a = result.data;
  const answered = a.items.filter((i) => i.response.trim() !== "").length;
  const noun = nounFor(a.test);
  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <ResultHeader
        backHref="/student/practice/psychology"
        backLabel="Psychology"
        title={`${shortTitle(a.title)} practice`}
        meta={`Sent ${formatIstDay(a.submittedAt)} · ${answered} of ${a.items.length} ${noun ? `${noun.many} ` : ""}answered`}
        againHref={a.test === "lecturette" ? "/student/practice/lecturette" : a.test === "gpe" ? "/student/practice/gto/gpe" : `/student/practice/psychology/${a.test}`}
      />
      <PendingRefresh active={a.feedback.status === "pending"} />
      <FeedbackReport
        state={a.feedback}
        intro="Read it top to bottom: what we noticed, where, why it matters, then one change to practise."
        patternsTitle="Patterns in your answers"
        about="AI-assisted feedback describes patterns in these practice answers to help you prepare. It is not an SSB assessment and says nothing about selection."
        main={<AnswersFold items={a.items} />}
        notice={
          <>
            <strong className="font-semibold text-ink">Nothing is lost.</strong> Your answers are saved. If feedback can&apos;t be prepared, keep practising: each new attempt gets its own feedback.
          </>
        }
      />
    </div>
  );
}
