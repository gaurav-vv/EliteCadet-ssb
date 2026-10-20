import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { GdTranscript } from "@/components/discussion/gd-room";
import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { getMenteeDiscussion } from "@/lib/server/ai/discussion";

export const metadata: Metadata = { title: "Mentee group discussion" };

// Only for a student in one of this mentor's batches; anything else is "not found".
export default async function MenteeDiscussionPage({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const { id, sessionId } = await params;
  const result = await getMenteeDiscussion(id, sessionId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-10">
      <Link href={`/mentor/mentees/${id}`} className="text-xs text-brand-accent hover:underline">
        ← Mentee
      </Link>
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load this discussion. Please try again."} />
      ) : (
        <>
          <div>
            <p className="eyebrow">Mentees · Group Discussion</p>
            <h1 className="text-[26px] font-bold text-ink">{result.data.topic}</h1>
            <p className="text-[14px] text-ink-secondary">{result.data.status === "active" ? "In progress" : "Completed"} · practice with simulated participants</p>
          </div>
          {result.data.status === "completed" && <AiFeedbackView state={result.data.feedback} audience="mentor" reviewable />}
          <GdTranscript messages={result.data.messages} studentLabel="Student" />
        </>
      )}
    </div>
  );
}
