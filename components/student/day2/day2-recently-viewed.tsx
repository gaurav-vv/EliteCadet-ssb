"use client";

import { useSyncExternalStore } from "react";
import { ExternalLink } from "lucide-react";
import { DAY2_CATEGORY_META } from "@/lib/day2/categories";
import { getRecentlyViewedServerSnapshot, getRecentlyViewedSnapshot, subscribeToRecentlyViewed } from "@/lib/day2/recently-viewed";

// A per-browser trail of Day 2 resources this student actually opened. Reads
// localStorage via useSyncExternalStore rather than a lazy useState
// initializer — the server can only ever render "nothing yet", so a returning
// student whose browser already has entries needs a render path that reconciles
// cleanly with that server output instead of mismatching it during hydration.
export function Day2RecentlyViewed() {
  const entries = useSyncExternalStore(subscribeToRecentlyViewed, getRecentlyViewedSnapshot, getRecentlyViewedServerSnapshot);

  if (entries.length === 0) return null;

  return (
    <section aria-labelledby="day2-recent-heading" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 pt-4 pb-1 sm:gap-2 sm:px-8 sm:py-6">
      <h2 id="day2-recent-heading" className="label-muted">
        Recently opened on this device
      </h2>
      <ul className="grid grid-cols-1 sm:grid-cols-3 sm:gap-x-6">
        {entries.map((entry) => (
          <li key={entry.id} className="border-b border-(--rule) last:border-b-0 sm:last:border-b">
            <a href={entry.url} target="_blank" rel="noopener noreferrer" className="flex min-h-[52px] items-center gap-2.5 py-1.5 text-ink no-underline hover:underline">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-[15px] font-semibold">{entry.name}</span>
                <span className="text-[13px] text-ink-secondary">{DAY2_CATEGORY_META[entry.category].shortLabel}</span>
              </span>
              <ExternalLink aria-hidden="true" size={16} className="shrink-0 text-ink-secondary" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
