import { WorkspaceLayout } from "@/components/layout/workspace/workspace-layout";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { getMyConsentStatus } from "@/lib/server/consent/service";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";
import { pageLang, toLocale, translator, type MessageKey } from "@/lib/i18n/messages";
import { getMyPreferences } from "@/lib/server/student/preferences";

// Five tabs (2026-10-20, owner): every student page belongs to one of them.
const NAV: (Omit<WorkspaceNavItem, "label"> & { key: MessageKey })[] = [
  { href: "/student", key: "nav.home", icon: "dashboard", availability: "available" },
  { href: "/student/learn", key: "nav.learn", icon: "lecture", availability: "available", match: ["/student/library", "/student/resources", "/student/mentor"] },
  { href: "/student/practice", key: "nav.practice", icon: "practice", availability: "available", match: ["/student/assessments", "/student/diagnostic"] },
  { href: "/student/sessions", key: "nav.sessions", icon: "sessions", availability: "available" },
  { href: "/student/me", key: "nav.me", icon: "profile", availability: "available", match: ["/student/progress", "/student/roadmap", "/student/profile", "/student/notifications"] },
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
