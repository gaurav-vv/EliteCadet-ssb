import { WorkspaceLayout } from "@/components/layout/workspace/workspace-layout";
import { requireRole } from "@/lib/server/auth/guard";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";
import { translator, type MessageKey } from "@/lib/i18n/messages";

// Super Admin workspace (specs.md §8a). Four tabs (AGENTS.md §7.0); pages
// merged into a tab list their paths in `match` and are reached from that
// tab's SectionLinks (lib/admin/sections.ts).
const NAV: (Omit<WorkspaceNavItem, "label"> & { key: MessageKey })[] = [
  { href: "/admin", key: "nav.home", icon: "dashboard", availability: "available" },
  { href: "/admin/users", key: "nav.people", icon: "users", availability: "available", match: ["/admin/academies"] },
  { href: "/admin/content", key: "nav.content", icon: "content", availability: "available", match: ["/admin/courses", "/admin/practice", "/admin/content-requests"] },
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
