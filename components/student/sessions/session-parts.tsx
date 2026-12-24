import { Link2, MapPin, Video } from "lucide-react";
import { formatIstTimeRange, istDayKey } from "@/lib/server/sessions/validation";
import type { SessionDisplayState, SessionRecord } from "@/types/sessions";

// Small shared pieces for the student's Sessions pages (T123, Field Manual).
// Status is always a dot AND words (AGENTS.md §7.10); the dot colour lives in
// styles/t123-sessions.css as a data attribute, never conditional Tailwind (§7.12).

export const SESSION_STATUS: Record<SessionDisplayState, string> = {
  scheduled: "Scheduled",
  live: "Live now",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function SessionStatus({ state, className }: { state: SessionDisplayState; className?: string }) {
  return (
    <span className={className ?? "inline-flex items-center gap-2 text-[14px] whitespace-nowrap text-ink"}>
      <span aria-hidden="true" className="sess-dot" data-state={state} />
      {SESSION_STATUS[state]}
    </span>
  );
}

/** "One-to-one", "Whole batch" or "3 selected students". */
export function audienceOf(s: SessionRecord): string {
  if (s.meetingKind === "one_to_one") return "One-to-one";
  if (s.forWholeBatch) return "Whole batch";
  const n = s.participantIds.length;
  return `${n} selected ${n === 1 ? "student" : "students"}`;
}

/** Where the session happens, with its icon: live room, pasted link or a place. */
export function SessionMode({ s }: { s: SessionRecord }) {
  const Icon = s.meetingKind ? Video : s.mode === "online" ? Link2 : MapPin;
  const text = s.meetingKind ? `Live video room${s.endedEarly ? " · ended early" : ""}` : s.mode === "online" ? "Online" : (s.location ?? "In person");
  return (
    <span className="flex items-center gap-1.5 text-[14px] text-ink-secondary">
      <Icon aria-hidden="true" size={15} className="shrink-0" />
      {text}
    </span>
  );
}

export function timeRange(s: SessionRecord): string {
  return formatIstTimeRange(s.startsAt, s.endsAt);
}

export function minutesOf(s: SessionRecord): number {
  return Math.round((Date.parse(s.endsAt) - Date.parse(s.startsAt)) / 60_000);
}

const DAY_LONG = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "long" });
const DAY_FULL = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long", year: "numeric" });
const WEEKDAY = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short" });
const DAY_NUM = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", day: "numeric" });
const MONTH = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", month: "short" });
export const IST_TIME = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });

/** "Sat, 27 December" — an agenda day heading (IST). */
export function dayHeading(iso: string): string {
  return DAY_LONG.format(new Date(iso));
}

/** "Saturday, 27 December 2026" (IST). */
export function dayFull(iso: string): string {
  return DAY_FULL.format(new Date(iso));
}

/** The calendar block on the "Next up" card: SAT / 27 / DEC. */
export function dateParts(iso: string): { weekday: string; day: string; month: string } {
  const d = new Date(iso);
  return { weekday: WEEKDAY.format(d), day: DAY_NUM.format(d), month: MONTH.format(d) };
}

/** "Today", "Tomorrow" or "In 3 days", by IST calendar day. */
export function daysAway(startIso: string, nowIso: string): string {
  const day = (iso: string) => Date.parse(`${istDayKey(iso)}T00:00:00Z`);
  const diff = Math.round((day(startIso) - day(nowIso)) / 86_400_000);
  if (diff <= 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return `In ${diff} days`;
}
