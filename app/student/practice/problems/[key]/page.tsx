import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ProblemSolver } from "@/components/problems/problem-solver";
import { PageSection } from "@/components/ui/page-section";
import { acceptance } from "@/lib/problems/catalog";
import { getProblem, getProblemList } from "@/lib/server/problems/service";

export const metadata: Metadata = { title: "Problem" };

const STEP_CLASS = "inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-button border border-hairline bg-white px-3 text-[15px] text-ink no-underline hover:border-ink-secondary";

export default async function ProblemPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  // The list only adds where this problem sits ("42 of 120") and how many
  // students solved it; if it fails, the problem still opens without them.
  const [result, list] = await Promise.all([getProblem(key), getProblemList()]);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) {
    return (
      <PageSection headingLevel={1} eyebrow="Problem set" title="Problem">
        <RetryErrorState message={result.error?.message ?? "We couldn't load this problem. Please try again."} />
      </PageSection>
    );
  }
  const p = result.data;
  const all = list.ok ? (list.data ?? []) : [];
  const at = all.findIndex((x) => x.key === p.key);
  const prev = p.prevKey ? all.find((x) => x.key === p.prevKey) : undefined;
  const next = p.nextKey ? all.find((x) => x.key === p.nextKey) : undefined;
  const acc = at >= 0 ? acceptance(all[at]) : null;

  return (
    <div className="flex flex-col gap-5 pb-10">
      <nav aria-label="Other problems" className="flex items-center justify-between gap-3">
        <Link href="/student/practice/problems" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          ← Problem set
        </Link>
        <div className="flex items-center gap-2">
          {p.prevKey && (
            <Link href={`/student/practice/problems/${p.prevKey}`} className={STEP_CLASS} aria-label={prev ? `Previous problem, ${prev.number}` : "Previous problem"}>
              <ChevronLeft aria-hidden="true" size={16} />
              {prev && <span aria-hidden="true">{prev.number}</span>}
            </Link>
          )}
          {at >= 0 && (
            <span className="label-muted hidden px-2 sm:inline">
              {p.number} of {all.length}
            </span>
          )}
          {p.nextKey && (
            <Link href={`/student/practice/problems/${p.nextKey}`} className={STEP_CLASS} aria-label={next ? `Next problem, ${next.number}` : "Next problem"}>
              {next && <span aria-hidden="true">{next.number}</span>}
              <ChevronRight aria-hidden="true" size={16} />
            </Link>
          )}
        </div>
      </nav>
      <ProblemSolver problem={p} acceptance={acc} />
    </div>
  );
}
