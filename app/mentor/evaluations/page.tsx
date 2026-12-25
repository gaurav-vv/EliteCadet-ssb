import type { Metadata } from "next";
import Link from "next/link";
import { Inbox } from "lucide-react";
import { cn } from "cn";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { ReviewList } from "@/components/mentor/assessments/assessment-lists";
import { getReviewQueue } from "@/lib/server/assessments/service";
import {
  evaluationStatusOf,
  EVALUATION_STATUSES,
  type EvaluationStatus,
} from "@/types/assessments";
import { SectionLinks } from "@/components/ui/section-links";
import { ASSESSMENTS_LINKS } from "@/lib/mentor/sections";

export const metadata: Metadata = { title: "Evaluations" };

const TABS: EvaluationStatus[] = ["pending", "in_review", "reviewed"];

// Submissions from batches this mentor teaches (RLS), by evaluation status.
export default async function EvaluationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const raw = (await searchParams).status;
  const active: EvaluationStatus = TABS.includes(raw as EvaluationStatus)
    ? (raw as EvaluationStatus)
    : "pending";
  const result = await getReviewQueue();
  const rows = (result.data ?? []).filter(
    (t) => evaluationStatusOf(t) === active,
  );
  const counts = Object.fromEntries(
    TABS.map((s) => [
      s,
      (result.data ?? []).filter((t) => evaluationStatusOf(t) === s).length,
    ]),
  );

  return (
    <div className="field-manual flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Assessments</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Review submissions
        </h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Your batches&apos; submitted assessments, oldest first.
        </p>
      </div>
      <SectionLinks
        label="Assessments"
        links={ASSESSMENTS_LINKS}
        current="/mentor/evaluations"
      />
      <nav
        aria-label="Evaluation status"
        className="flex gap-2.5 overflow-x-auto pb-1"
      >
        {TABS.map((s) => (
          <Link
            key={s}
            href={
              s === "pending"
                ? "/mentor/evaluations"
                : `/mentor/evaluations?status=${s}`
            }
            aria-current={s === active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-11 shrink-0 items-center rounded-full border px-[18px] text-[15px] font-semibold no-underline",
              s === active
                ? "border-brand-accent bg-brand-accent text-white"
                : "border-hairline bg-white text-ink-secondary hover:text-ink",
            )}
          >
            {EVALUATION_STATUSES[s]}{" "}
            <span className="ml-2 font-medium opacity-85">{counts[s]}</span>
          </Link>
        ))}
      </nav>
      {!result.ok ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load submissions. Please try again."
          }
        />
      ) : rows.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<Inbox aria-hidden="true" size={22} />}
            title={
              active === "pending"
                ? "Nothing waiting for review"
                : "Nothing here"
            }
            description={
              active === "pending"
                ? "Submissions from your batches appear here."
                : "Evaluations in this state appear here."
            }
          />
        </div>
      ) : (
        <div className="rounded-panel border border-hairline bg-white px-4 py-1 sm:px-7">
          <ReviewList rows={rows} />
        </div>
      )}
    </div>
  );
}
