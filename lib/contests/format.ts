// Weekly contest (T121): small pure helpers for times and labels, unit-tested in
// tests/unit/lib/contests.test.ts. All times are shown in IST, as the schedule is set in IST.
import type { ContestSummary } from "@/types/contests";

const IST = "Asia/Kolkata";

/** "Sat, 26 Dec, 12:00 am" in IST. */
export function istDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: IST, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true }).format(new Date(iso));
}

/** "12:05" or "1:02:03" from whole seconds (never negative). */
export function clock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = h > 0 ? String(m).padStart(2, "0") : String(m);
  return `${h > 0 ? `${h}:` : ""}${mm}:${String(sec).padStart(2, "0")}`;
}

/** "14 min 5 s" for time taken. */
export function duration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  return m > 0 ? `${m} min ${s % 60} s` : `${s} s`;
}

/** "in 2 days", "in 5 hours", "in 12 minutes": how long until a time. */
export function until(iso: string, nowMs: number): string {
  const ms = Date.parse(iso) - nowMs;
  if (ms <= 0) return "now";
  const min = Math.ceil(ms / 60_000);
  if (min < 60) return `in ${min} ${min === 1 ? "minute" : "minutes"}`;
  const h = Math.round(min / 60);
  if (h < 48) return `in ${h} ${h === 1 ? "hour" : "hours"}`;
  return `in ${Math.round(h / 24)} days`;
}

/** Seconds left in the caller's attempt (0 when time is up). */
export function secondsLeft(deadline: string, nowMs: number): number {
  return Math.max(0, Math.floor((Date.parse(deadline) - nowMs) / 1000));
}

/** What the student can do now: the one thing the contest page leads with. */
export type ContestStep = "none" | "wait" | "start" | "resume" | "await-results" | "review" | "missed";

export function contestStep(c: ContestSummary | null): ContestStep {
  if (!c) return "none";
  if (c.state === "upcoming") return "wait";
  const e = c.entry;
  if (c.state === "open") return !e ? "start" : e.finished ? "await-results" : "resume";
  return e ? "review" : "missed";
}

/** "1st", "2nd", "3rd", "11th", "22nd". */
export function ordinal(n: number): string {
  const suffix = n % 100 >= 11 && n % 100 <= 13 ? "th" : (({ 1: "st", 2: "nd", 3: "rd" }) as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}
