import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { GdRoom } from "@/components/discussion/gd-room";
import { getMyDiscussion } from "@/lib/server/ai/discussion";

export const metadata: Metadata = { title: "Group Discussion" };

export default async function GroupDiscussionSessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const result = await getMyDiscussion(sessionId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-10">
      <Link href="/student/practice/gto/gd" className="text-xs text-brand-accent hover:underline">
        ← Group Discussion
      </Link>
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load this discussion. Please try again."} />
      ) : (
        <>
          <div>
            <p className="eyebrow">Practice · Group Discussion</p>
            <h1 className="text-[26px] font-bold text-ink">{result.data.topic}</h1>
            <p className="text-[14px] text-ink-secondary">With three simulated participants. Make one clear point at a time and respond to what others say.</p>
          </div>
          <GdRoom view={result.data} />
        </>
      )}
    </div>
  );
}
