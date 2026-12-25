// Pure helpers for the student's Me tab (tests/unit/lib/student-me.test.ts): one short, honest
// line per tile, each from data the linked page already shows.

import { ENTRY_SCHEMES, type StudentPreferences } from "@/types/student";
import { dayMonth } from "@/lib/student/home-format";
import { STATE_LEVEL } from "@/components/charts/radar-chart";
import type { ReadinessDimension } from "@/types/readiness";

/** "3 of 7 areas strong or improving" counts; evidence-free areas count as neither. */
export function strongCount(dims: ReadinessDimension[]): { good: number; total: number } {
  return { good: dims.filter((d) => STATE_LEVEL[d.state] >= 3).length, total: dims.length };
}

/** Where the weekly re-check sits between the last attempt and when the next is allowed (0–100), or null when unknown. */
export function recheckProgress(lastIso: string | null, nextAllowedIso: string | null, nowIso: string): number | null {
  if (!lastIso || !nextAllowedIso) return null;
  const a = Date.parse(lastIso);
  const b = Date.parse(nextAllowedIso);
  if (!(b > a)) return null;
  return Math.max(0, Math.min(100, Math.round(((Date.parse(nowIso) - a) / (b - a)) * 100)));
}

/** Chips for the profile tile: language, daily time, target date and entry, only those that are set. */
export function profileChips(p: StudentPreferences): string[] {
  const chips: string[] = [p.preferredLanguage === "hi" ? "Hindi" : "English"];
  if (p.dailyStudyMinutes) chips.push(`${p.dailyStudyMinutes} min a day`);
  if (p.targetSsbDate) chips.push(`Target ${dayMonth(`${p.targetSsbDate}T12:00:00+05:30`)} ${p.targetSsbDate.slice(0, 4)}`);
  if (p.entryScheme) chips.push(`Entry: ${ENTRY_SCHEMES[p.entryScheme]}`);
  return chips;
}
