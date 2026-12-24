// Pure helpers behind the student's Sessions tab (tests/unit/lib/student-sessions.test.ts):
// the next session, the seven-day strip and attendance. Days are IST calendar days.

import { istDay } from "@/lib/problems/catalog";
import { istDayKey } from "@/lib/server/sessions/validation";
import type { SessionRecord } from "@/types/sessions";

/** The first session that hasn't finished and isn't cancelled (the list is already in start order). */
export function nextSession(sessions: SessionRecord[], nowIso: string): SessionRecord | null {
  const now = Date.parse(nowIso);
  return sessions.find((s) => s.status === "scheduled" && Date.parse(s.endsAt) > now) ?? null;
}

export interface StripDay {
  day: string;
  weekday: string;
  num: number;
  today: boolean;
  hasSession: boolean;
}

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

/** Seven days starting today, marking days that have a scheduled session. */
export function weekStrip(sessions: SessionRecord[], nowIso: string): StripDay[] {
  const today = istDay(nowIso);
  const busy = new Set(sessions.filter((s) => s.status === "scheduled").map((s) => istDayKey(s.startsAt)));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${today}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + i);
    const day = d.toISOString().slice(0, 10);
    return { day, weekday: WEEKDAYS[d.getUTCDay()], num: d.getUTCDate(), today: i === 0, hasSession: busy.has(day) };
  });
}

/** Sessions attended out of those marked present or absent; null when none are marked yet. */
export function attendanceOf(present: number, absent: number): { attended: number; total: number; pct: number } | null {
  const total = present + absent;
  return total > 0 ? { attended: present, total, pct: Math.round((present / total) * 100) } : null;
}
