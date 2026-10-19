import { translator, type MessageKey } from "@/lib/i18n/messages";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";

export type AcademyNavItem = WorkspaceNavItem;

const t = translator("en");
const item = (key: MessageKey, href: string, icon: WorkspaceNavItem["icon"], availability: WorkspaceNavItem["availability"] = "available"): AcademyNavItem => ({ label: t(key), href, icon, availability });

// Single source of truth for the Academy sidebar and mobile drawer. Reorder,
// add or remove entries here only. Labels come from lib/i18n/messages.ts.
export const ACADEMY_NAVIGATION: AcademyNavItem[] = [
  item("nav.dashboard", "/academy", "dashboard"),
  item("nav.students", "/academy/students", "students"),
  item("nav.batches", "/academy/batches", "batches"),
  item("nav.mentors", "/academy/mentors", "mentors"),
  item("nav.assessments", "/academy/assessments", "evaluations"),
  item("nav.performance", "/academy/performance", "performance"),
  item("nav.sessions", "/academy/sessions", "sessions"),
  item("nav.activities", "/academy/activities", "activities", "soon"),
  item("nav.reports", "/academy/reports", "reports"),
  item("nav.library", "/academy/library", "content"),
  item("nav.documents", "/academy/documents", "resources"),
  item("nav.notifications", "/academy/notifications", "notifications"),
  item("nav.settings", "/academy/settings", "settings"),
];
