import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MeHeader } from "@/components/me/me-header";
import { StudentProgressView } from "@/components/me/student-progress";
import { getActor } from "@/lib/server/auth/guard";
import { getMyProgress } from "@/lib/server/progress/service";
import { getMyReadiness } from "@/lib/server/readiness/service";

export const metadata: Metadata = { title: "Progress" };

export default async function ProgressPage() {
  const now = new Date().toISOString();
  // getActor reuses the profile the layout already read (memoised per request).
  const [result, readiness, actor] = await Promise.all([getMyProgress(now), getMyReadiness(now), getActor()]);
  // Mentor-reviewed scores need an academy; a student who signed up on their own is told so.
  const noAcademy = actor !== null && !actor.profile.academyId;
  return (
    <div className="flex flex-col gap-6 pb-10 lg:gap-8">
      <MeHeader
        back={{ href: "/student/me", label: "Me" }}
        eyebrow="Me · Progress"
        title="Your progress"
        intro={
          noAcademy
            ? "Built only from real evidence: AI practice feedback, practice and reading. Not a selection prediction."
            : "Built only from real evidence: mentor reviews, AI practice feedback, practice, attendance and what you've read. It shows what you have covered — it is not a selection prediction."
        }
      />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load your progress. Please try again."} />
      ) : (
        // A failed readiness load says so (with a retry) instead of the block silently vanishing.
        <StudentProgressView progress={result.data} recommendations={result.data.recommendations} readiness={readiness.ok && readiness.data ? readiness.data : null} noAcademy={noAcademy} />
      )}
    </div>
  );
}
