import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { StudentHome } from "@/components/student/student-home";
import { getStudentDashboard } from "@/lib/server/dashboards/service";
import { getMyJourneyProgress } from "@/lib/server/practice/journey-progress";

export const metadata: Metadata = { title: "Home" };

export default async function StudentHomePage() {
  const nowIso = new Date().toISOString();
  // Practice coverage loads on its own: if it fails, only that block shows a retry.
  const [result, journey] = await Promise.all([getStudentDashboard(nowIso), getMyJourneyProgress()]);
  if (!result.ok || !result.data) {
    return <RetryErrorState message={result.error?.message ?? "We couldn't load your home page. Please try again."} />;
  }
  return <StudentHome d={result.data} nowIso={nowIso} journey={journey.ok ? journey.data : undefined} journeyFailed={!journey.ok || !journey.data} />;
}
