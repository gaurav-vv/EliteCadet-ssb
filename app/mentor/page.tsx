import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MentorHome } from "@/components/mentor/mentor-home";
import { PageHeader } from "@/components/ui/page-header";
import { listEscalations } from "@/lib/server/ai-mentor/service";
import { getMentorDashboard } from "@/lib/server/dashboards/service";

export const metadata: Metadata = { title: "Home" };

export default async function MentorHomePage() {
  const [result, questions] = await Promise.all([getMentorDashboard(new Date().toISOString()), listEscalations()]);
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Today" title="Home" />
        <RetryErrorState message={result.error?.message ?? "We couldn't load your dashboard. Please try again."} />
      </div>
    );
  }
  // A failed questions load hides that step rather than blocking the page.
  const openQuestions = questions.ok && questions.data ? questions.data.filter((q) => q.status === "open").length : 0;
  return <MentorHome d={result.data} openQuestions={openQuestions} />;
}
