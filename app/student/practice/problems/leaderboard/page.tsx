import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { LeaderboardOptIn } from "@/components/problems/leaderboard-opt-in";
import { EmptyState } from "@/components/ui/empty-state";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageSection } from "@/components/ui/page-section";
import { getLeaderboard, getMyLeaderboardOptIn } from "@/lib/server/problems/service";
import type { LeaderboardPeriod } from "@/types/problems";

export const metadata: Metadata = { title: "Leaderboard" };

const BASE = "/student/practice/problems/leaderboard";

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).period;
  const period: LeaderboardPeriod = (Array.isArray(raw) ? raw[0] : raw) === "week" ? "week" : "all";
  const [board, optIn] = await Promise.all([getLeaderboard(period), getMyLeaderboardOptIn()]);
  const rows = board.ok ? (board.data ?? []) : [];
  const top = rows.filter((r) => r.rank <= 100);
  const me = rows.find((r) => r.isMe);

  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/student/practice/problems" className="-mb-3 self-start text-xs text-brand-accent hover:underline">
        ← Problem set
      </Link>
      <PageSection
        headingLevel={1}
        eyebrow="Step 2 · Practise · Problem set"
        title="Leaderboard"
        intro="Students who chose to join, ranked by problems solved without opening the solution. It ranks practice only, never readiness or selection."
      >
        {optIn.ok ? <LeaderboardOptIn joined={optIn.data === true} /> : <p className="text-[14px] text-ink-secondary">{optIn.error?.message}</p>}
      </PageSection>

      <PageSection tone="grey" eyebrow={period === "week" ? "This week" : "All time"} title="Rankings" intro={period === "week" ? "Problems first solved since Monday (IST). Ties go to whoever got there first." : "Every problem solved so far. Ties go to whoever got there first."}>
        <nav aria-label="Period" className="flex gap-2">
          {(["week", "all"] as const).map((p) => (
            <Link
              key={p}
              href={p === "all" ? BASE : `${BASE}?period=week`}
              aria-current={period === p ? "page" : undefined}
              data-active={period === p}
              className="filter-chip glass-thin inline-flex min-h-11 items-center rounded-pill px-3.5 text-[13px] font-medium text-ink-secondary no-underline sm:min-h-0 sm:py-1.5"
            >
              {p === "week" ? "This week" : "All time"}
            </Link>
          ))}
        </nav>

        {!board.ok ? (
          <RetryErrorState message={board.error?.message ?? "We couldn't load the leaderboard. Please try again."} />
        ) : top.length === 0 ? (
          <ListPanel>
            <EmptyState title={period === "week" ? "No solves this week yet" : "No one is on the leaderboard yet"} description="Join the leaderboard and solve a problem to appear here." />
          </ListPanel>
        ) : (
          <ListPanel>
            <ol aria-label="Rankings" className="flex flex-col divide-y divide-hairline">
              {top.map((r) => (
                <li key={`${r.rank}-${r.name}`}>
                  <ListRow selected={r.isMe}>
                    <span className="flex items-center gap-4">
                      <span className="w-8 text-right font-[family-name:var(--font-label)] text-[14px] text-ink-secondary">{r.rank}</span>
                      <span className="text-[15px] font-medium text-ink">
                        {r.name}
                        {r.isMe && <span className="ml-2 text-[13px] font-normal text-brand-accent">(you)</span>}
                      </span>
                    </span>
                    <span className="text-[14px] text-ink">
                      {r.solved} solved
                    </span>
                  </ListRow>
                </li>
              ))}
            </ol>
          </ListPanel>
        )}
        {me && me.rank > 100 && (
          <p className="text-[14px] text-ink">
            Your rank: {me.rank} ({me.solved} solved)
          </p>
        )}
        {optIn.ok && optIn.data && !me && board.ok && <p className="text-[14px] text-ink-secondary">You&apos;ll appear once you solve a problem{period === "week" ? " this week" : ""} without opening its solution.</p>}
      </PageSection>
    </div>
  );
}
