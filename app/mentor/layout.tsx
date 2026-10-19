import { WorkspaceLayout } from "@/components/layout/workspace/workspace-layout";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";
import { translator, type MessageKey } from "@/lib/i18n/messages";

const NAV: (Omit<WorkspaceNavItem, "label"> & { key: MessageKey })[] = [
  { href: "/mentor", key: "nav.dashboard", icon: "dashboard", availability: "available" },
  { href: "/mentor/mentees", key: "nav.mentees", icon: "mentees", availability: "available" },
  { href: "/mentor/assessments", key: "nav.assessments", icon: "checklist", availability: "available" },
  { href: "/mentor/evaluations", key: "nav.evaluations", icon: "evaluations", availability: "available" },
  { href: "/mentor/sessions", key: "nav.sessions", icon: "sessions", availability: "available" },
  { href: "/mentor/questions", key: "nav.questions", icon: "interview", availability: "available" },
  { href: "/mentor/content", key: "nav.myContent", icon: "content", availability: "available" },
  { href: "/mentor/library", key: "nav.library", icon: "resources", availability: "available" },
  { href: "/mentor/profile", key: "nav.profile", icon: "profile", availability: "available" },
];

export default async function MentorLayout({ children }: { children: React.ReactNode }) {
  const t = translator("en");
  const [{ profile }, unreadCount] = await Promise.all([getCurrentUserAndProfile(), getMyUnreadCount()]);
  const name = profile?.fullName || "Mentor";

  return (
    <WorkspaceLayout
      workspaceLabel="Mentor"
      roleLabel="Mentor"
      items={NAV.map(({ key, ...n }) => ({ ...n, label: t(key) }))}
      userName={name}
      displayName={name}
      contextName="Mentor"
      searchPlaceholder="Search mentees…"
      searchLabel="Search mentees"
      searchHref="/mentor/mentees"
      profileHref="/mentor/profile"
      profileLabel="Profile"
      unreadCount={unreadCount}
    >
      {children}
    </WorkspaceLayout>
  );
}
