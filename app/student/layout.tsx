import { WorkspaceLayout } from "@/components/layout/workspace/workspace-layout";
import { redirect } from "next/navigation";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { getMyConsentStatus } from "@/lib/server/consent/service";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";

const NAV_ITEMS: WorkspaceNavItem[] = [
  { href: "/student", label: "Dashboard", icon: "dashboard", availability: "available" },
  { href: "/student/roadmap", label: "Roadmap", icon: "mission", availability: "available" },
  { href: "/student/learn", label: "Learn", icon: "lecture", availability: "available" },
  { href: "/student/mentor", label: "AI Mentor", icon: "interview", availability: "available" },
  { href: "/student/practice", label: "Practice", icon: "practice", availability: "available" },
  { href: "/student/sessions", label: "Sessions", icon: "sessions", availability: "available" },
  { href: "/student/assessments", label: "Assessments", icon: "evaluations", availability: "available" },
  { href: "/student/progress", label: "Progress", icon: "progress", availability: "available" },
  { href: "/student/resources", label: "Resources", icon: "resources", availability: "available" },
  { href: "/student/library", label: "Library", icon: "content", availability: "available" },
  { href: "/student/profile", label: "Profile", icon: "profile", availability: "available" },
];

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const [{ profile }, unreadCount, consent] = await Promise.all([getCurrentUserAndProfile(), getMyUnreadCount(), getMyConsentStatus()]);
  // Date of birth first; under-18s wait for guardian consent (the database also refuses their writes).
  if (consent && consent !== "ok") redirect("/onboarding/consent");
  const name = profile?.fullName || "Student";

  return (
    <WorkspaceLayout
      workspaceLabel="Student"
      roleLabel="Student"
      items={NAV_ITEMS}
      userName={name}
      displayName={name}
      contextName="Student"
      searchPlaceholder="Search practice, resources, news…"
      searchLabel="Search practice, resources and news"
      profileHref="/student/profile"
      profileLabel="Profile"
      unreadCount={unreadCount}
    >
      {children}
    </WorkspaceLayout>
  );
}
