import type { Metadata } from "next";
import { MeHome } from "@/components/student/me-home";
import { logoutAction } from "@/lib/auth/actions";
import { openAssessments } from "@/lib/practice/centre";
import { getStudentAssessments } from "@/lib/server/assessments/service";
import { getActor } from "@/lib/server/auth/guard";
import { getMyDiagnosticOverview } from "@/lib/server/diagnostic/service";
import { getMyNotifications } from "@/lib/server/notifications/service";
import { getMyReadiness } from "@/lib/server/readiness/service";
import { getMyRoadmap } from "@/lib/server/roadmap/service";
import { getMyPreferences } from "@/lib/server/student/preferences";

export const metadata: Metadata = { title: "Me" };

// Everything about you: who you are, your SSB countdown, and one tile per page behind it
// (2026-10-20; redrawn T123). Each tile loads on its own, so one failure never blanks the page.
export default async function MePage() {
  const nowIso = new Date().toISOString();
  const [actor, prefs, roadmap, readiness, diagnostic, assessments, notifications] = await Promise.all([
    getActor(),
    getMyPreferences(),
    getMyRoadmap(nowIso),
    getMyReadiness(nowIso),
    getMyDiagnosticOverview(nowIso),
    getStudentAssessments(),
    getMyNotifications(3),
  ]);
  return (
    <MeHome
      fullName={prefs.ok && prefs.data?.fullName ? prefs.data.fullName : (actor?.profile.fullName ?? "You")}
      hasAcademy={Boolean(actor?.profile.academyId)}
      nowIso={nowIso}
      prefs={prefs.ok ? prefs.data : undefined}
      roadmap={roadmap.ok ? roadmap.data : undefined}
      readiness={readiness.ok && readiness.data ? readiness.data : null}
      diagnostic={diagnostic.ok ? diagnostic.data : undefined}
      assessments={assessments.ok && assessments.data ? openAssessments(assessments.data) : undefined}
      notifications={notifications.ok && notifications.data ? { unread: notifications.data.unread, items: notifications.data.items } : undefined}
      signOut={logoutAction}
    />
  );
}
