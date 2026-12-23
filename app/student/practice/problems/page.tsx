import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ProblemSetView } from "@/components/problems/problem-set-view";
import { PageSection } from "@/components/ui/page-section";
import { istDay, parseFilters } from "@/lib/problems/catalog";
import { getMyProblemStats, getProblemList } from "@/lib/server/problems/service";

export const metadata: Metadata = { title: "Problem set" };

export default async function ProblemSetPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const filters = parseFilters(await searchParams);
  const [list, stats] = await Promise.all([getProblemList(), getMyProblemStats()]);

  if (!list.ok || !list.data) {
    return (
      <PageSection headingLevel={1} eyebrow="Step 2 · Practise" title="Problem set">
        <RetryErrorState message={list.error?.message ?? "We couldn't load the problem set. Please try again."} />
      </PageSection>
    );
  }

  return <ProblemSetView problems={list.data} stats={stats.ok ? stats.data : undefined} statsError={stats.error?.message} filters={filters} today={istDay(new Date().toISOString())} />;
}
