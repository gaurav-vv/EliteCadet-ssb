import type { Metadata } from "next";
import type { NewsBrowserParams } from "@/components/student/news-browser";
import { CurrentAffairsView } from "@/components/student/resources/views/current-affairs-view";

export const metadata: Metadata = { title: "Daily Current Affairs · Resources" };

// Quick Link → Daily current affairs: the same cached official feed as the
// dashboard's Latest Articles & News and /student/news (lib/api/news.ts — no
// second fetch), with the newest release first and the rest grouped by
// publication date for day-by-day reading.
export default async function CurrentAffairsPage({ searchParams }: { searchParams: Promise<NewsBrowserParams> }) {
  // Called directly (an async server component), so the page resolves to plain JSX.
  return CurrentAffairsView({ params: await searchParams });
}
