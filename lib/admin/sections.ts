import type { SectionLink } from "@/components/ui/section-links";

// The pages grouped under each super admin tab (AGENTS.md §7.0).
export const PEOPLE_LINKS: SectionLink[] = [
  { href: "/admin/users", label: "Users" },
  { href: "/admin/academies", label: "Academies" },
];
export const CONTENT_LINKS: SectionLink[] = [
  { href: "/admin/content", label: "Library" },
  { href: "/admin/courses", label: "Courses" },
  { href: "/admin/practice", label: "Practice banks" },
  { href: "/admin/content-requests", label: "Requests" },
];
