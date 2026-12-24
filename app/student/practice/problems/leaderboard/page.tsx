import type { Metadata } from "next";
import Link from "next/link";
import { Trophy } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { LeaderboardOptIn } from "@/components/problems/leaderboard-opt-in";
import { EmptyState } from "@/components/ui/empty-state";
import { istDay } from "@/lib/problems/catalog";
import { getLeaderboard, getMyLeaderboardOptIn } from "@/lib/server/problems/service";
import type { LeaderboardPeriod } from "@/types/problems";
import "@/styles/t123-practice.css";

export const metadata: Metadata = { title: "Leaderboard" };

const BASE = "/student/practice/problems/leaderboard";

/** "Mon 22 Dec": the Monday (IST) this week's ranking starts from. */
function weekStartLabel(): string {
  const d = new Date(`${istDay(new Date().toISOString())}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = (await searchParams).period;
  const period: LeaderboardPeriod = (Array.isArray(raw) ? raw[0] : raw) === "week" ? "week" : "all";
  const [board, optIn] = await Promise.all([getLeaderboard(period), getMyLeaderboardOptIn()]);
  const rows = board.ok ? (board.data ?? []) : [];
  const top = rows.filter((r) => r.rank <= 100);
  const me = rows.find((r) => r.isMe);

  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-7">
      <Link href="/student/practice/problems" className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline">
        ← Problem set
      </Link>
      <div className="flex max-w-3xl flex-col gap-2.5">
        <p className="eyebrow">Step 2 · Practise · Problem set</p>
        <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">Leaderboard</h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Students who chose to join, ranked by problems solved without opening the solution. It ranks practice only, never readiness or selection.</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <aside className="flex flex-col gap-6 lg:col-start-3 lg:row-start-1">
          {optIn.ok ? (
            <LeaderboardOptIn joined={optIn.data === true} />
          ) : (
            <section className="rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
              <RetryErrorState message={optIn.error?.message ?? "We couldn't load your leaderboard choice. Please try again."} />
            </section>
          )}
          <section aria-labelledby="how-to-climb" className="hidden flex-col gap-2.5 rounded-panel border border-hairline bg-white p-7 lg:flex">
            <h2 id="how-to-climb" className="label-muted">
              How to climb
            </h2>
            <p className="text-[15px] leading-relaxed text-ink">Solve problems before opening the solution. Solves after the solution still count for your own progress, just not here.</p>
            <Link href="/student/practice/problems" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent hover:underline">
              Back to the problem set
            </Link>
          </section>
        </aside>

        <section aria-labelledby="rankings" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-5 sm:p-8 lg:col-span-2 lg:col-start-1 lg:row-start-1">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-col gap-1.5">
              <p className="label-muted">{period === "week" ? `This week · since ${weekStartLabel()}` : "All time"}</p>
              <h2 id="rankings" className="text-[21px] font-bold text-ink sm:text-[24px]">
                Rankings
              </h2>
              <p className="text-[15px] text-ink-secondary">{period === "week" ? "Problems first solved since Monday (IST)." : "Every problem solved so far."}</p>
            </div>
            <nav aria-label="Period" className="grid grid-cols-2 gap-2 sm:flex">
              {(["week", "all"] as const).map((p) => (
                <Link
                  key={p}
                  href={p === "all" ? BASE : `${BASE}?period=week`}
                  aria-current={period === p ? "page" : undefined}
                  data-active={period === p}
                  className="fm-filter inline-flex min-h-11 items-center justify-center rounded-button border border-hairline bg-white px-4 text-[15px] text-ink no-underline hover:border-ink-secondary"
                >
                  {p === "week" ? "This week" : "All time"}
                </Link>
              ))}
            </nav>
          </div>

          {!board.ok ? (
            <RetryErrorState message={board.error?.message ?? "We couldn't load the leaderboard. Please try again."} />
          ) : top.length === 0 ? (
            <div className="rounded-card border border-hairline">
              <EmptyState icon={<Trophy aria-hidden="true" size={22} />} title={period === "week" ? "No solves this week yet" : "No one is on the leaderboard yet"} description="Join the leaderboard and solve a problem to appear here." />
            </div>
          ) : (
            <div>
              <div aria-hidden="true" className="grid grid-cols-[40px_minmax(0,1fr)_auto] border-b border-ink px-2.5 pb-2.5 font-[family-name:var(--font-label)] text-[11px] tracking-[0.12em] text-ink-secondary uppercase sm:grid-cols-[64px_minmax(0,1fr)_140px] sm:px-4">
                <span>Rank</span>
                <span>Student</span>
                <span className="text-right">Solved</span>
              </div>
              <ol aria-label="Rankings" className="flex flex-col">
                {top.map((r) => (
                  <li
                    key={`${r.rank}-${r.name}`}
                    data-me={r.isMe}
                    className="fm-me-row grid min-h-13 grid-cols-[40px_minmax(0,1fr)_auto] items-center border-b border-(--rule) px-2.5 sm:grid-cols-[64px_minmax(0,1fr)_140px] sm:px-4"
                  >
                    <span className="font-[family-name:var(--font-label)] text-[14px] text-ink-secondary sm:text-[15px]">{r.rank}</span>
                    <span className={r.isMe ? "text-[16px] font-semibold text-ink" : "text-[16px] text-ink"}>
                      {r.name}
                      {r.isMe && <span className="ml-2 text-[14px] font-semibold text-brand-accent">(you)</span>}
                    </span>
                    <span className="text-right text-[15px] text-ink">{r.solved} solved</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
          {me && me.rank > 100 && (
            <p className="text-[15px] text-ink">
              Your rank: {me.rank} ({me.solved} solved)
            </p>
          )}
          {optIn.ok && optIn.data && !me && board.ok && <p className="text-[14px] text-ink-secondary">You&apos;ll appear once you solve a problem{period === "week" ? " this week" : ""} without opening its solution.</p>}
          <p className="text-[14px] text-ink-secondary">Ties go to whoever got there first. Only the top 100 are listed.</p>
        </section>
      </div>
    </div>
  );
}
