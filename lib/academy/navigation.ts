import { translator, type MessageKey } from "@/lib/i18n/messages";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";

export type AcademyNavItem = WorkspaceNavItem;

const t = translator("en");
const item = (key: MessageKey, href: string, icon: WorkspaceNavItem["icon"], match: string[] = []): AcademyNavItem => ({ label: t(key), href, icon, availability: "available", match });

// Five tabs (AGENTS.md §7.0); the pages merged into a tab list their paths in
// `match` and are reached from that tab's SectionLinks (lib/academy/sections.ts).
// Settings and notifications live in the header's account menu and bell.
export const ACADEMY_NAVIGATION: AcademyNavItem[] = [
  item("nav.home", "/academy", "dashboard"),
  item("nav.people", "/academy/students", "students", ["/academy/batches", "/academy/mentors"]),
  item("nav.progress", "/academy/performance", "performance", ["/academy/assessments", "/academy/reports"]),
  item("nav.sessions", "/academy/sessions", "sessions"),
  item("nav.content", "/academy/library", "content", ["/academy/documents", "/academy/resources"]),
];
