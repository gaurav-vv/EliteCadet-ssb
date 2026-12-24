import type { Metadata } from "next";
import Link from "next/link";
import { Pagination } from "@/components/academy/shared/pagination";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ContentToolbar } from "@/components/admin/content/content-toolbar";
import { PageTitle } from "@/components/admin/people/people-parts";
import {
  CategoryTabs,
  CategoryTag,
  ContentStatusTag,
} from "@/components/content/content-tags";
import { Button } from "@/components/ui/button";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/admin/sections";
import { getContentLibrary } from "@/lib/server/content/service";
import {
  buildContentQuery,
  parseContentParams,
} from "@/lib/server/content/validation";
import { formatDay } from "@/lib/utils/format-date";
import {
  CONTENT_AUDIENCES,
  CONTENT_DIFFICULTIES,
  CONTENT_TYPES,
} from "@/types/content";

export const metadata: Metadata = { title: "Content Library" };

export default async function ContentLibraryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseContentParams(await searchParams);
  const result = await getContentLibrary(params);
  const addButton = (
    <Button asChild size="primary" className="no-underline">
      <Link href="/admin/content/new">Add content</Link>
    </Button>
  );

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <PageTitle
        eyebrow="Content"
        title="Library"
        sub="Global learning content for students and mentors across the platform."
        action={addButton}
      />
      <SectionLinks
        label="Content"
        links={CONTENT_LINKS}
        current="/admin/content"
      />

      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load content. Please try again."
          }
        />
      ) : result.data.counts.all === 0 ? (
        <div className="rounded-panel border border-hairline bg-white px-6 py-10 text-center">
          <p className="text-[18px] font-bold text-ink">No content yet</p>
          <p className="mt-1 text-[15px] text-ink-secondary">
            Add your first piece of content. It starts as a draft until you
            publish it.
          </p>
        </div>
      ) : (
        <section aria-label="Content list" className="flex flex-col gap-4">
          <CategoryTabs
            active={params.category}
            counts={result.data.counts}
            hrefFor={(c) =>
              `/admin/content${buildContentQuery({ category: c })}`
            }
          />
          <ContentToolbar params={params} />
          {result.data.list.total === 0 ? (
            <div className="rounded-panel border border-hairline bg-white px-6 py-10 text-center">
              <p className="text-[18px] font-bold text-ink">
                No content matches your filters
              </p>
              <p className="mt-1 text-[15px] text-ink-secondary">
                Try a different search or clear the filters.
              </p>
              <Link
                href="/admin/content"
                className="mt-3 inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent"
              >
                Clear filters
              </Link>
            </div>
          ) : (
            <div className="rounded-panel border border-hairline bg-white px-4 py-2 sm:px-7 sm:py-3">
              <ul>
                {result.data.list.rows.map((c) => (
                  <li
                    key={c.id}
                    className="border-t border-(--rule) first:border-t-0"
                  >
                    <Link
                      href={`/admin/content/${c.id}`}
                      className="flex min-h-11 flex-col justify-between gap-2 py-4 no-underline hover:bg-(--tint-selected) sm:flex-row sm:items-center sm:gap-4"
                    >
                      <span className="flex min-w-0 flex-col">
                        <span className="text-[16.5px] font-bold text-ink">
                          {c.title}
                        </span>
                        <span className="text-[14px] text-ink-secondary">
                          {c.isTemplate ? "Starter template · " : ""}
                          {CONTENT_TYPES[c.type]} ·{" "}
                          {CONTENT_DIFFICULTIES[c.difficulty]} ·{" "}
                          {CONTENT_AUDIENCES[c.targetRole]} · Updated{" "}
                          {formatDay(c.updatedAt)}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-4">
                        <ContentStatusTag status={c.status} />
                        <CategoryTag category={c.category} />
                        <span className="text-[15px] font-semibold text-brand-accent">
                          Open →
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination
                page={result.data.list.page}
                pageCount={result.data.list.pageCount}
                pageSize={result.data.list.pageSize}
                total={result.data.list.total}
                buildHref={(page) =>
                  `/admin/content${buildContentQuery({ ...params, page })}`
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
