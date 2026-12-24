// Small, pure formatters for the student Home (tests/unit/lib/home-format.test.ts).
// Everything is read in IST, like the rest of the student product, and takes the
// server's `now` so output is the same on server and client.

const IST = "Asia/Kolkata";

function parts(iso: string, opts: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat("en-GB", { timeZone: IST, ...opts }).formatToParts(new Date(iso))) out[p.type] = p.value;
  return out;
}

/** "Good morning" / "Good afternoon" / "Good evening" by the hour in IST. */
export function greeting(nowIso: string): string {
  const h = Number(parts(nowIso, { hour: "numeric", hour12: false }).hour) % 24;
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** "Thursday 24 December" */
export function longDay(nowIso: string): string {
  const p = parts(nowIso, { weekday: "long", day: "numeric", month: "long" });
  return `${p.weekday} ${p.day} ${p.month}`;
}

/** "Thu 5 February 2027" */
export function dateWithYear(dateOnly: string): string {
  const p = parts(`${dateOnly}T12:00:00+05:30`, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
  return `${p.weekday} ${p.day} ${p.month} ${p.year}`;
}

/** "Fri 26 Dec · 6:00–7:00 pm" (both times in IST). */
export function sessionWhen(startsAt: string, endsAt: string): string {
  const d = parts(startsAt, { weekday: "short", day: "numeric", month: "short" });
  const t = (iso: string) => {
    const p = parts(iso, { hour: "numeric", minute: "2-digit", hour12: true });
    return { time: `${p.hour}:${p.minute}`, ampm: (p.dayPeriod ?? "").toLowerCase() };
  };
  const a = t(startsAt);
  const b = t(endsAt);
  const range = a.ampm === b.ampm ? `${a.time}–${b.time} ${b.ampm}` : `${a.time} ${a.ampm}–${b.time} ${b.ampm}`;
  return `${d.weekday} ${d.day} ${d.month} · ${range}`;
}

const istDay = (iso: string) => parts(iso, { year: "numeric", month: "2-digit", day: "2-digit" });
const dayNumber = (iso: string) => {
  const p = istDay(iso);
  return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)) / 86_400_000;
};

/** "Today", "Tomorrow" or "In 3 days" for a future (or current) IST date; "" if it already passed. */
export function inDays(targetIso: string, nowIso: string): string {
  const n = dayNumber(targetIso) - dayNumber(nowIso);
  if (n < 0) return "";
  return n === 0 ? "Today" : n === 1 ? "Tomorrow" : `In ${n} days`;
}

/** "just now", "2 hours ago", "Yesterday", "3 days ago", else "22 December". */
export function ago(thenIso: string, nowIso: string): string {
  const mins = Math.floor((Date.parse(nowIso) - Date.parse(thenIso)) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return mins === 1 ? "1 minute ago" : `${mins} minutes ago`;
  const days = dayNumber(nowIso) - dayNumber(thenIso);
  if (days === 0) {
    const h = Math.floor(mins / 60);
    return h === 1 ? "1 hour ago" : `${h} hours ago`;
  }
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  const p = parts(thenIso, { day: "numeric", month: "long" });
  return `${p.day} ${p.month}`;
}

/** "Sun 28 Dec" */
export function shortDay(iso: string): string {
  const p = parts(iso, { weekday: "short", day: "numeric", month: "short" });
  return `${p.weekday} ${p.day} ${p.month}`;
}

/** "12 Nov" */
export function dayMonth(iso: string): string {
  const p = parts(iso, { day: "numeric", month: "short" });
  return `${p.day} ${p.month}`;
}

/** The pieces of a calendar leaf: "DEC", "26", "Sat" (IST). */
export function leafParts(iso: string): { month: string; day: string; weekday: string } {
  const p = parts(iso, { weekday: "short", day: "numeric", month: "short" });
  return { month: p.month.toUpperCase(), day: p.day, weekday: p.weekday };
}
