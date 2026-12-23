import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ContestReview } from "@/components/contests/contest-review";
import { ContestRunner } from "@/components/contests/contest-runner";
import { getContestSheet } from "@/lib/server/contests/service";

export const metadata: Metadata = { title: "Weekly contest" };

// One contest: the attempt while it runs for this student, the review once the contest closes.
// Anything else (not started, finished but still open) goes back to the contest page.
export default async function ContestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getContestSheet(id);
  if (!result.ok || !result.data) {
    if (result.error?.code === "not_found") notFound();
    if (result.error?.code === "validation_error") redirect("/student/practice/contests");
    if (result.error?.code === "consent_required") redirect("/student/practice/contests?error=consent");
    return <RetryErrorState message={result.error?.message ?? "We couldn't load the contest. Please try again."} />;
  }
  const sheet = result.data;
  if (sheet.contest.state === "closed") return <ContestReview sheet={sheet} />;
  if (sheet.contest.entry && !sheet.contest.entry.finished) return <ContestRunner sheet={sheet} serverNowMs={new Date().getTime()} />;
  redirect("/student/practice/contests");
}
