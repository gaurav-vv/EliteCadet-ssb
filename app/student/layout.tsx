import { WorkspaceLayout } from "@/components/layout/workspace/workspace-layout";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { getMyConsentStatus } from "@/lib/server/consent/service";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";
import { pageLang, toLocale, translator, type MessageKey } from "@/lib/i18n/messages";
import { getMyPreferences } from "@/lib/server/student/preferences";

const NAV: (Omit<WorkspaceNavItem, "label"> & { key: MessageKey })[] = [
  { href: "/student", key: "nav.dashboard", icon: "dashboard", availability: "available" },
  { href: "/student/roadmap", key: "nav.roadmap", icon: "mission", availability: "available" },
  { href: "/student/learn", key: "nav.learn", icon: "lecture", availability: "available" },
  { href: "/student/mentor", key: "nav.aiMentor", icon: "interview", availability: "available" },
  { href: "/student/practice", key: "nav.practice", icon: "practice", availability: "available" },
  { href: "/student/sessions", key: "nav.sessions", icon: "sessions", availability: "available" },
  { href: "/student/assessments", key: "nav.assessments", icon: "evaluations", availability: "available" },
  { href: "/student/progress", key: "nav.progress", icon: "progress", availability: "available" },
  { href: "/student/resources", key: "nav.resources", icon: "resources", availability: "available" },
  { href: "/student/library", key: "nav.library", icon: "content", availability: "available" },
  { href: "/student/profile", key: "nav.profile", icon: "profile", availability: "available" },
];

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const [{ profile }, unreadCount, consent, prefs] = await Promise.all([getCurrentUserAndProfile(), getMyUnreadCount(), getMyConsentStatus(), getMyPreferences()]);
  // Date of birth first; under-18s wait for guardian consent (the database also refuses their writes).
  if (consent && consent !== "ok") redirect("/onboarding/consent");
  const locale = toLocale(prefs.ok ? prefs.data?.preferredLanguage : "en");
  const t = translator(locale);
  const name = profile?.fullName || "Student";

  return (
    <WorkspaceLayout
      locale={locale}
      lang={pageLang(locale)}
      workspaceLabel="Student"
      roleLabel="Student"
      items={NAV.map(({ key, ...n }) => ({ ...n, label: t(key) }))}
      userName={name}
      displayName={name}
      contextName="Student"
      searchPlaceholder="Search the library…"
      searchLabel="Search the library"
      searchHref="/student/library"
      profileHref="/student/profile"
      profileLabel="Profile"
      unreadCount={unreadCount}
    >
      {children}
    </WorkspaceLayout>
  );
}
