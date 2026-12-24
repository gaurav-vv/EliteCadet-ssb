import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { GdRoom } from "@/components/discussion/gd-room";
import { BackLink, PageIntro } from "@/components/gto-interview/page-parts";
import { getMyDiscussion } from "@/lib/server/ai/discussion";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Group Discussion" };

export default async function GroupDiscussionSessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const result = await getMyDiscussion(sessionId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  const back = { href: "/student/practice/gto/gd", label: "Group Discussion" };
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-4 pb-10">
        <BackLink {...back} />
        <RetryErrorState message={result.error?.message ?? "We couldn't load this discussion. Please try again."} />
      </div>
    );
  }
  const view = result.data;
  const done = view.status === "completed";
  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-6">
      <PageIntro
        back={back}
        eyebrow={done ? "Step 3 of 3 · Feedback" : "Step 2 of 3 · Discuss"}
        title={view.topic}
        compact
        intro={
          done ? (
            `${formatIstDay(view.createdAt)} · with three simulated participants`
          ) : (
            <>
              <span className="lg:hidden">Arjun, Meera and Kabir are simulated participants, not real people.</span>
              <span className="hidden lg:inline">With three simulated participants. Make one clear point at a time and respond to what others say.</span>
            </>
          )
        }
      />
      <GdRoom view={view} />
    </div>
  );
}
