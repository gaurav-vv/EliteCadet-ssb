import { WorkspaceLayout } from "@/components/layout/workspace/workspace-layout";
import { requireRole } from "@/lib/server/auth/guard";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";
import { translator, type MessageKey } from "@/lib/i18n/messages";

// Super Admin workspace (specs.md §8a).
const NAV: (Omit<WorkspaceNavItem, "label"> & { key: MessageKey })[] = [
  { href: "/admin", key: "nav.dashboard", icon: "dashboard", availability: "available" },
  { href: "/admin/users", key: "nav.users", icon: "users", availability: "available" },
  { href: "/admin/academies", key: "nav.academies", icon: "academy", availability: "available" },
  { href: "/admin/content", key: "nav.contentLibrary", icon: "content", availability: "available" },
  { href: "/admin/content-requests", key: "nav.contentRequests", icon: "checklist", availability: "available" },
  { href: "/admin/courses", key: "nav.courses", icon: "lecture", availability: "available" },
  { href: "/admin/practice", key: "nav.practiceBanks", icon: "practice", availability: "available" },
  { href: "/admin/analytics", key: "nav.analytics", icon: "reports", availability: "available" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = translator("en");
  const actor = await requireRole("super_admin");
  const name = actor.profile.fullName || "Super Admin";
  const unreadCount = await getMyUnreadCount();

  return (
    <WorkspaceLayout
      workspaceLabel="Super Admin"
      roleLabel="Super Admin"
      items={NAV.map(({ key, ...n }) => ({ ...n, label: t(key) }))}
      userName={name}
      displayName={name}
      contextName="Platform"
      searchPlaceholder="Search users…"
      searchLabel="Search users"
      searchHref="/admin/users"
      profileHref={`/admin/users/${actor.id}`}
      profileLabel="My account"
      unreadCount={unreadCount}
    >
      {children}
    </WorkspaceLayout>
  );
}
