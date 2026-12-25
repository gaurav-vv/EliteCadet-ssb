import type { NavIconName } from "@/components/ui/nav-icons";

// One nav item shape for every workspace sidebar (Student, Mentor, Academy,
// Super Admin) and its mobile drawer.
export interface WorkspaceNavItem {
  label: string;
  href: string;
  icon: NavIconName;
  // "soon" items are rendered but disabled until their feature ships — add
  // the page, then flip this to "available" (no other change needed).
  availability: "available" | "soon";
  /** Other path prefixes that belong to this tab (e.g. Learn also covers /student/library). */
  match?: string[];
}

// The first item is the workspace root: it is active only on an exact match,
// so "/student" isn't highlighted while on "/student/practice".
export function isWorkspaceNavActive(pathname: string, href: string, rootHref: string, match: string[] = []): boolean {
  const under = (p: string) => pathname === p || pathname.startsWith(`${p}/`);
  if (match.some(under)) return true;
  if (href === rootHref) return pathname === rootHref;
  return under(href);
}

/** How many tabs show before the rest go under "More" (the simple, step-by-step layout). */
export const VISIBLE_TABS = 5;
