import type { Metadata } from "next";
import Link from "next/link";
import { Layers, SearchX } from "lucide-react";
import { BatchList } from "@/components/academy/batches/batch-list";
import { BatchToolbar } from "@/components/academy/batches/batch-toolbar";
import { CreateBatchDialog } from "@/components/academy/batches/batch-form-dialog";
import { Pagination } from "@/components/academy/shared/pagination";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { BigStat } from "@/components/ui/page-section";
import {
  getBatchList,
  getBatchMentorOptions,
  getBatchSummary,
} from "@/lib/api/batches";
import {
  buildBatchListHref,
  parseBatchListParams,
} from "@/lib/academy/batch-list";

export const metadata: Metadata = { title: "Batches" };

export default async function BatchesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseBatchListParams(await searchParams);

  // Three independent reads (page of batches, whole-academy counts, mentors),
  // all real Postgres queries run in parallel.
  const [listResult, summaryResult, mentorsResult] = await Promise.all([
    getBatchList(params),
    getBatchSummary(),
    getBatchMentorOptions(),
  ]);

  const failure = [listResult, summaryResult, mentorsResult].find(
    (r) => !r.ok || !r.data,
  )?.error;
  const result = listResult.data;
  const summary = summaryResult.data;
  const mentors = mentorsResult.data;
  const tab = "inline-flex min-h-11 items-center text-[15.5px] no-underline";

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">People</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            Batches
          </h1>
          <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            Manage academy batches, students and mentors.
          </p>
        </div>
        <div className="w-full sm:w-auto">
          <CreateBatchDialog fieldManual />
        </div>
      </div>
      <nav aria-label="People" className="flex gap-6 border-b border-hairline">
        <Link href="/academy/students" className={`${tab} text-ink-secondary`}>
          Students
        </Link>
        <Link
          href="/academy/batches"
          aria-current="page"
          className={`${tab} -mb-px border-b-[3px] border-brand-accent font-bold text-ink`}
        >
          Batches
        </Link>
        <Link href="/academy/mentors" className={`${tab} text-ink-secondary`}>
          Mentors
        </Link>
      </nav>

      {failure || !result || !summary || !mentors ? (
        <RetryErrorState
          message={
            failure?.message ??
            "We couldn't load your batches. Please try again."
          }
        />
      ) : summary.total === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<Layers aria-hidden="true" size={22} />}
            title="No batches yet"
            description="Create your first batch to start organising students under a mentor."
            action={<CreateBatchDialog variant="inline" />}
          />
        </div>
      ) : (
        <>
          <section
            aria-label="Batch summary"
            className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-panel border border-hairline bg-white p-5 sm:grid-cols-3 sm:p-7"
          >
            <BigStat value={String(summary.total)} label="Batches" />
            <BigStat value={String(summary.active)} label="Active" />
            <BigStat
              value={String(summary.withoutMentor)}
              label="Without a mentor"
            />
          </section>
          <section aria-label="Batch list" className="flex flex-col gap-4">
            <BatchToolbar params={params} mentors={mentors} />
            <div className="rounded-panel border border-hairline bg-white p-3 sm:p-6">
              {result.total === 0 ? (
                <EmptyState
                  icon={<SearchX aria-hidden="true" size={22} />}
                  title="No batches match your filters"
                  description="Try a different search or clear the filters."
                  action={
                    <Link
                      href="/academy/batches"
                      className="text-[14px] font-semibold text-brand-accent hover:underline"
                    >
                      Clear filters
                    </Link>
                  }
                />
              ) : (
                <BatchList rows={result.rows} />
              )}
            </div>
            <Pagination
              page={result.page}
              pageCount={result.pageCount}
              pageSize={result.pageSize}
              total={result.total}
              buildHref={(page) => buildBatchListHref({ ...params, page })}
              noun={{ one: "batch", many: "batches" }}
            />
          </section>
        </>
      )}
    </div>
  );
}
