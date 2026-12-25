import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { StudentHome } from "@/components/student/student-home";
import { getStudentDashboard } from "@/lib/server/dashboards/service";

export const metadata: Metadata = { title: "Home" };

export default async function StudentHomePage() {
  const nowIso = new Date().toISOString();
  const result = await getStudentDashboard(nowIso);
  if (!result.ok || !result.data) {
    return <RetryErrorState message={result.error?.message ?? "We couldn't load your home page. Please try again."} />;
  }
  return <StudentHome d={result.data} nowIso={nowIso} />;
}
