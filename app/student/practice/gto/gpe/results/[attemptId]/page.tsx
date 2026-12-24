import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BackLink, PageIntro, PrimaryLink } from "@/components/gto-interview/page-parts";
import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { AttemptAnswers } from "@/components/practice/attempt-answers";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { getMyPsychologyAttempt } from "@/lib/server/ai/feedback";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Planning exercise feedback" };

const AGAIN = "/student/practice/gto/gpe";

export default async function GpeResultPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const result = await getMyPsychologyAttempt(attemptId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (result.ok && result.data && result.data.test !== "gpe") notFound();
  const back = { href: AGAIN, label: "Group Planning Exercise" };

  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-4 pb-10">
        <BackLink {...back} />
        <RetryErrorState message={result.error?.message ?? "We couldn't load this plan. Please try again."} />
      </div>
    );
  }
  const attempt = result.data;
  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <PageIntro
        back={back}
        eyebrow="Step 3 of 3 · Your feedback"
        title={attempt.items[0]?.prompt.split("\n")[0] ?? "Group Planning Exercise"}
        compact
        intro={`Group Planning Exercise · ${formatIstDay(attempt.submittedAt)}`}
        action={
          <PrimaryLink href={AGAIN} className="hidden lg:inline-flex">
            Practise again
          </PrimaryLink>
        }
      />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6">
          <PendingRefresh active={attempt.feedback.status === "pending"} />
          <AiFeedbackView state={attempt.feedback} />
        </div>
        <aside className="flex min-w-0 flex-col gap-6">
          <AttemptAnswers items={attempt.items} label="Your plan" />
        </aside>
      </div>
      <PrimaryLink href={AGAIN} className="w-full lg:hidden">
        Practise again
      </PrimaryLink>
    </div>
  );
}
