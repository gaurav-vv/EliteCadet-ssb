import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MentorHome } from "@/components/mentor/mentor-home";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/ui/page-header";
import { listEscalations } from "@/lib/server/ai-mentor/service";
import { getActor } from "@/lib/server/auth/guard";
import { getMentorDashboard } from "@/lib/server/dashboards/service";
import { getMyMentorProfile } from "@/lib/server/mentor-profile/service";
import { isMentorProfileComplete } from "@/lib/server/mentor-profile/validation";

export const metadata: Metadata = { title: "Home" };

export default async function MentorHomePage() {
  const [result, questions, actor, profile] = await Promise.all([getMentorDashboard(new Date().toISOString()), listEscalations(), getActor(), getMyMentorProfile()]);
  // A gentle prompt, never a gate: the page works either way.
  const profileIncomplete = profile.ok && profile.data ? !isMentorProfileComplete(profile.data) : false;
  // Independent mentors (no academy, specs.md §8a.1) see what's academy-only.
  const independent = actor?.profile.role === "mentor" && !actor.profile.academyId;
  const completeProfile = profileIncomplete ? (
    <Alert role="status">
      <AlertDescription>
        Add your qualifications, specialization and a short bio so your mentees know who you are.{" "}
        <Link href="/mentor/profile" className="font-medium text-brand-accent hover:underline">
          Complete your profile
        </Link>
      </AlertDescription>
    </Alert>
  ) : null;
  const independentNotice = independent ? (
    <Alert role="status">
      <AlertDescription>
        You&apos;re an independent mentor — not part of an academy. You can use the Library, create your own content, request content and manage your profile. Your mentees are the students the platform team assigns to you. Batches, sessions and live meetings, assessments and evaluations come from an academy&apos;s batches, so they stay empty until an academy adds you.
      </AlertDescription>
    </Alert>
  ) : null;
  const notice = independentNotice || completeProfile ? (
    <div className="flex flex-col gap-3">
      {independentNotice}
      {completeProfile}
    </div>
  ) : null;
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader eyebrow="Today" title="Home" />
        {notice}
        <RetryErrorState message={result.error?.message ?? "We couldn't load your dashboard. Please try again."} />
      </div>
    );
  }
  // A failed questions load hides that step rather than blocking the page.
  const openQuestions = questions.ok && questions.data ? questions.data.filter((q) => q.status === "open").length : 0;
  return (
    <>
      {notice && <div className="mb-6">{notice}</div>}
      <MentorHome d={result.data} openQuestions={openQuestions} />
    </>
  );
}
