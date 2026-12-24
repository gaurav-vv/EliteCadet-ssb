import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, SearchX } from "lucide-react";
import { Pagination } from "@/components/academy/shared/pagination";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ContentToolbar } from "@/components/admin/content/content-toolbar";
import { CategoryTabs } from "@/components/content/content-tags";
import { LibraryRows } from "@/components/mentor/content/content-lists";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/mentor/sections";
import { getLibrary } from "@/lib/server/content/service";
import {
  buildContentQuery,
  hasActiveContentFilters,
  parseContentParams,
} from "@/lib/server/content/validation";

export const metadata: Metadata = { title: "Library" };

const BASE = "/mentor/library";

// What appears is decided by RLS (can_read_content): published, for mentors, and visible to everyone
// or assigned to this mentor's academy or batches. Same data as the shared LibraryList, mentor look.
export default async function MentorLibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = {
    ...parseContentParams(await searchParams),
    status: "all" as const,
  };
  const result = await getLibrary(params);
  return (
    <div className="field-manual flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Content</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Library
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Material published for mentors, by the platform, your academy or your
          batches.
        </p>
      </div>
      <SectionLinks label="Content" links={CONTENT_LINKS} current={BASE} />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load your library. Please try again."
          }
        />
      ) : result.data.total === 0 && !hasActiveContentFilters(params) ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<BookOpen aria-hidden="true" size={22} />}
            title="Nothing here yet"
            description="Learning material published for you will appear here."
          />
        </div>
      ) : (
        <section aria-label="Library" className="flex flex-col gap-4">
          <CategoryTabs
            active={params.category}
            hrefFor={(c) => `${BASE}${buildContentQuery({ category: c })}`}
          />
          <ContentToolbar params={params} showStatus={false} />
          {result.data.total === 0 ? (
            <div className="rounded-panel border border-hairline bg-white">
              <EmptyState
                icon={<SearchX aria-hidden="true" size={22} />}
                title="Nothing matches your filters"
                description="Try a different search or clear the filters."
                action={
                  <Link
                    href={BASE}
                    className="text-[13px] font-medium text-brand-accent"
                  >
                    Clear filters
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="rounded-panel border border-hairline bg-white px-4 py-2 sm:px-7 sm:py-3">
              <LibraryRows rows={result.data.rows} basePath={BASE} />
              <Pagination
                page={result.data.page}
                pageCount={result.data.pageCount}
                pageSize={result.data.pageSize}
                total={result.data.total}
                buildHref={(page) =>
                  `${BASE}${buildContentQuery({ ...params, page, status: "all" })}`
                }
                noun={{ one: "item", many: "items" }}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
