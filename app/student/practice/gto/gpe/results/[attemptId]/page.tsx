import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { AttemptAnswers } from "@/components/practice/attempt-answers";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { Button } from "@/components/ui/button";
import { getMyPsychologyAttempt } from "@/lib/server/ai/feedback";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Planning exercise feedback" };

export default async function GpeResultPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const result = await getMyPsychologyAttempt(attemptId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (result.ok && result.data && result.data.test !== "gpe") notFound();

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-10">
      <Link href="/student/practice/gto/gpe" className="text-xs text-brand-accent hover:underline">
        ← Group Planning Exercise
      </Link>
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load this plan. Please try again."} />
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Practice · Your feedback</p>
              <h1 className="text-[28px] font-bold text-ink">{result.data.items[0]?.prompt.split("\n")[0] ?? "Group Planning Exercise"}</h1>
              <p className="text-[14px] text-ink-secondary">Group Planning Exercise · {formatIstDay(result.data.submittedAt)}</p>
            </div>
            <Button asChild className="min-h-11">
              <Link href="/student/practice/gto/gpe">Practise again</Link>
            </Button>
          </div>
          <PendingRefresh active={result.data.feedback.status === "pending"} />
          <AiFeedbackView state={result.data.feedback} />
          <AttemptAnswers items={result.data.items} />
        </>
      )}
    </div>
  );
}
