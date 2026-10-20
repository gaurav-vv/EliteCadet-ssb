import { WorkspaceLayout } from "@/components/layout/workspace/workspace-layout";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";
import { translator, type MessageKey } from "@/lib/i18n/messages";

// Five tabs (AGENTS.md §7.0): pages merged into a tab list their paths in `match`.
// Profile and notifications live in the header's account menu and bell.
const NAV: (Omit<WorkspaceNavItem, "label"> & { key: MessageKey })[] = [
  { href: "/mentor", key: "nav.home", icon: "dashboard", availability: "available" },
  { href: "/mentor/mentees", key: "nav.mentees", icon: "mentees", availability: "available", match: ["/mentor/questions"] },
  { href: "/mentor/assessments", key: "nav.assessments", icon: "checklist", availability: "available", match: ["/mentor/evaluations"] },
  { href: "/mentor/sessions", key: "nav.sessions", icon: "sessions", availability: "available" },
  { href: "/mentor/content", key: "nav.content", icon: "content", availability: "available", match: ["/mentor/library"] },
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
