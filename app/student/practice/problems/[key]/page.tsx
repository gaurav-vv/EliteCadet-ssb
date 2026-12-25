import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DifficultyTag } from "@/components/problems/problem-badges";
import { ProblemSolver } from "@/components/problems/problem-solver";
import { StatusTag } from "@/components/ui/status-tag";
import { PageSection } from "@/components/ui/page-section";
import { STATUS_LABEL, tagLabel } from "@/lib/problems/catalog";
import { getProblem } from "@/lib/server/problems/service";

export const metadata: Metadata = { title: "Problem" };

export default async function ProblemPage({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const result = await getProblem(key);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) {
    return (
      <PageSection headingLevel={1} eyebrow="Problem set" title="Problem">
        <RetryErrorState message={result.error?.message ?? "We couldn't load this problem. Please try again."} />
      </PageSection>
    );
  }
  const p = result.data;

  return (
    <div className="flex flex-col gap-3 pb-10">
      <Link href="/student/practice/problems" className="self-start text-xs text-brand-accent hover:underline">
        ← Problem set
      </Link>
      <PageSection headingLevel={1} eyebrow="Step 2 · Practise · Problem set" title={`Problem ${p.number}`} intro={p.topic ?? undefined}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <DifficultyTag difficulty={p.difficulty} />
          {p.tags.map((t) => (
            <span key={t} className="text-[13px] text-ink-secondary">
              {tagLabel(t)}
            </span>
          ))}
          {p.status && <StatusTag label={STATUS_LABEL[p.status]} tone={p.status === "tried" ? "warning" : "success"} />}
        </div>
        <p className="text-[17px] leading-relaxed text-ink">{p.prompt}</p>
        <ProblemSolver problem={p} />
        <p className="text-[12px] text-ink-secondary">EliteCadet practice question, written to the OIR format — not an official SSB item.</p>
      </PageSection>
    </div>
  );
}
