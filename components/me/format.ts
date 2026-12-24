// Small display helpers for the Me pages (T123).

/** 30 → "30 minutes", 60 → "1 hour", 90 → "1.5 hours". */
export function formatDailyMinutes(m: number | null): string | null {
  if (!m) return null;
  return m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? "s" : ""}`;
}

const DATE_ONLY = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "2027-02-03" → "3 Feb 2027"; anything unparseable is returned as it is. */
export function formatDateOnly(value: string | null): string | null {
  if (!value) return null;
  const d = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? value : DATE_ONLY.format(d);
}

/** Days to the SSB date as a short phrase, or null when there is no date (or it has passed). */
export function formatDaysToTarget(days: number | null): string | null {
  if (days === null || days < 0) return null;
  if (days === 0) return "Today";
  return days === 1 ? "In 1 day" : `In ${days} days`;
}
