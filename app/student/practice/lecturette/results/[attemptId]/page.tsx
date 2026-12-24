import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { FeedbackReport, ResultHeader } from "@/components/psychology/feedback-report";
import { parseResponse } from "@/lib/practice/lecturette";
import { getMyPsychologyAttempt } from "@/lib/server/ai/feedback";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Lecturette feedback" };

function SentRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 py-3">
      <span className="text-[13px] text-ink-secondary">{label}</span>
      <span className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{children}</span>
    </div>
  );
}

export default async function LecturetteResultPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const result = await getMyPsychologyAttempt(attemptId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (result.ok && result.data && result.data.test !== "lecturette") notFound();

  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-4 pb-10">
        <Link href="/student/practice/lecturette" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          ← Lecturette
        </Link>
        <RetryErrorState message={result.error?.message ?? "We couldn't load this Lecturette. Please try again."} />
      </div>
    );
  }

  const a = result.data;
  const item = a.items[0];
  const sent = item ? parseResponse(item.response) : null;
  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <ResultHeader
        backHref="/student/practice/lecturette"
        backLabel="Lecturette"
        title={item?.prompt ?? "Lecturette"}
        meta={`Lecturette practice · ${formatIstDay(a.submittedAt)}${sent?.spoken ? ` · spoke for ${sent.spoken}` : ""}`}
        againHref="/student/practice/lecturette"
      />
      <PendingRefresh active={a.feedback.status === "pending"} />
      <FeedbackReport
        state={a.feedback}
        intro="Based on your notes, your recap and your speaking time. Nothing was recorded."
        patternsTitle="Patterns in your talk"
        about="AI-assisted feedback describes patterns in this practice to help you prepare. It is not an SSB assessment and says nothing about selection. Your mentor can read it too."
        aside={
          item && (
            <section aria-labelledby="lec-sent" className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:p-7 sm:pb-4">
              <p className="label-muted">What you sent</p>
              <h2 id="lec-sent" className="text-[20px] font-bold text-ink">
                Your notes and recap
              </h2>
              <div className="ruled mt-1 flex flex-col">
                {sent ? (
                  <>
                    <SentRow label="Preparation notes">{sent.notes}</SentRow>
                    <SentRow label="What I said">{sent.recap}</SentRow>
                    {sent.spoken && <SentRow label="Speaking time">{sent.spoken}</SentRow>}
                  </>
                ) : (
                  <SentRow label="Your Lecturette">{item.response.trim() || "Not answered"}</SentRow>
                )}
              </div>
            </section>
          )
        }
        notice={
          a.feedback.status === "pending" && (
            <>
              <strong className="font-semibold text-ink">You can leave this page.</strong> Your Lecturette is saved, and your recent list shows when the feedback is ready.
            </>
          )
        }
      />
    </div>
  );
}
