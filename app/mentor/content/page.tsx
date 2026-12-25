import type { Metadata } from "next";
import Link from "next/link";
import { FileText, SearchX } from "lucide-react";
import { Pagination } from "@/components/academy/shared/pagination";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ContentToolbar } from "@/components/admin/content/content-toolbar";
import { CategoryTabs } from "@/components/content/content-tags";
import { MyContentList } from "@/components/mentor/content/content-lists";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getMyContent } from "@/lib/server/content/mentor-service";
import {
  buildContentQuery,
  parseContentParams,
} from "@/lib/server/content/validation";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/mentor/sections";

export const metadata: Metadata = { title: "My Content" };

// A mentor's own teaching material — published only to batches they teach.
export default async function MyContentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseContentParams(await searchParams);
  const result = await getMyContent(params);
  const outline =
    "border-brand-accent bg-white text-brand-accent no-underline hover:bg-(--tint-selected) hover:text-brand-accent";

  return (
    <div className="field-manual flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">Content</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            My content
          </h1>
          <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            Teaching material, session templates and exercises you share with
            your batches.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button asChild size="primary" variant="outline" className={outline}>
            <Link href="/mentor/content/templates">Start from a template</Link>
          </Button>
          <Button asChild size="primary" variant="outline" className={outline}>
            <Link href="/mentor/content/requests">Request from our team</Link>
          </Button>
          <Button asChild size="primary" className="no-underline">
            <Link href="/mentor/content/new">New content</Link>
          </Button>
        </div>
      </div>
      <SectionLinks
        label="Content"
        links={CONTENT_LINKS}
        current="/mentor/content"
      />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load your content. Please try again."
          }
        />
      ) : result.data.counts.all === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<FileText aria-hidden="true" size={22} />}
            title="You haven't created anything yet"
            description="Start from one of our templates, write your own, or ask our team to create it for you."
            action={
              <Link
                href="/mentor/content/templates"
                className="text-[13px] text-brand-accent"
              >
                Browse templates
              </Link>
            }
          />
        </div>
      ) : (
        <section aria-label="My content" className="flex flex-col gap-4">
          <CategoryTabs
            active={params.category}
            counts={result.data.counts}
            hrefFor={(c) =>
              `/mentor/content${buildContentQuery({ category: c })}`
            }
          />
          <ContentToolbar params={params} />
          <div className="md:rounded-panel md:border md:border-hairline md:bg-white md:p-6">
            {result.data.list.total === 0 ? (
              <EmptyState
                icon={<SearchX aria-hidden="true" size={22} />}
                title="Nothing matches your filters"
                description="Try a different search or clear the filters."
                action={
                  <Link
                    href="/mentor/content"
                    className="text-[13px] text-brand-accent"
                  >
                    Clear filters
                  </Link>
                }
              />
            ) : (
              <>
                <MyContentList rows={result.data.list.rows} />
                <Pagination
                  page={result.data.list.page}
                  pageCount={result.data.list.pageCount}
                  pageSize={result.data.list.pageSize}
                  total={result.data.list.total}
                  buildHref={(page) =>
                    `/mentor/content${buildContentQuery({ ...params, page })}`
                  }
                  noun={{ one: "item", many: "items" }}
                />
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
