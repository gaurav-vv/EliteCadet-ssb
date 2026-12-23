import type { Metadata } from "next";
import { ContestHome } from "@/components/contests/contest-home";
import { getContestList, getContestRanking, getCurrentContest } from "@/lib/server/contests/service";

export const metadata: Metadata = { title: "Weekly contest" };

// The weekly contest (T121, specs.md §8a.4j): this week's contest, its ranking, past contests.
export default async function ContestsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const startError = sp.error === "consent" ? "consent" : sp.error === "start" ? "start" : undefined;
  const [current, list] = await Promise.all([getCurrentContest(), getContestList()]);
  const c = current.ok ? (current.data ?? null) : null;
  const ranking = c && c.state !== "upcoming" ? await getContestRanking(c.id) : null;
  return (
    <ContestHome
      current={c}
      currentError={current.ok ? undefined : (current.error?.message ?? "We couldn't load this week's contest. Please try again.")}
      ranking={ranking?.ok ? ranking.data : undefined}
      past={list.ok ? (list.data ?? []) : []}
      nowMs={new Date().getTime()}
      startError={startError}
    />
  );
}
