"use client";

import { useState } from "react";

const THRESHOLDS = [300, 60, 10] as const;

function label(t: number): string {
  if (t >= 60) return `${t / 60} ${t === 60 ? "minute" : "minutes"} left`;
  return `${t} seconds left`;
}

/**
 * What to announce for a countdown that started at `start` and now shows
 * `secondsLeft`: the latest warning crossed so far, or null. A warning is only
 * used when the clock started at least twice as high (a 15-second WAT word
 * never hears "10 seconds left"), and "Time's up" only when `announceEnd`.
 */
export function timeAnnouncement(start: number, secondsLeft: number, announceEnd = true): string | null {
  if (secondsLeft <= 0) return announceEnd && start > 0 ? "Time's up." : null;
  let message: string | null = null;
  for (const t of THRESHOLDS) {
    if (start >= t * 2 && secondsLeft <= t) message = label(t);
  }
  return message;
}

/**
 * A screen-reader-only live region for test timers (audit item 21). The
 * visible clock stays aria-live="off"; this speaks only at 5 minutes,
 * 1 minute, 10 seconds and "Time's up", never every second.
 */
export function TimeAnnouncer({ secondsLeft, totalSeconds, announceEnd = true }: { secondsLeft: number; /** The clock's full length, when it was resumed part-way. */ totalSeconds?: number; announceEnd?: boolean }) {
  const [first] = useState(secondsLeft);
  const message = timeAnnouncement(Math.max(totalSeconds ?? 0, first), secondsLeft, announceEnd);
  return (
    <span role="status" aria-live="polite" aria-atomic="true" className="sr-only">
      {message ?? ""}
    </span>
  );
}
