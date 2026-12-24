import Link from "next/link";
import { notFound } from "next/navigation";
import { SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { CategoryProgress } from "@/components/student/resources/category-progress";
import {
  BackLink,
  PageIntro,
  PanelLabel,
  PanelLinkRow,
  ResourceRows,
  SearchField,
  SidePanel,
  outlineActionClass,
  panelClass,
} from "@/components/student/resources/resource-ui";
import { TopicsPanel } from "@/components/student/resources/resources-sidebar";
import { CATEGORY_DESCRIPTIONS, CATEGORY_SLUGS, categoryFromSlug, queryResources } from "@/lib/api/resources";
import { resourcesBase, type ResourceAudience } from "@/lib/resources/paths";

type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
};

// One page per topic (Field Manual, T123): what the topic covers, the one
// "Next unread guide" action, every guide in it on a ruled list with search and
// Load more, and the other topics beside it.
export async function ResourceCategoryView({ audience = "student", params, searchParams }: Props & { audience?: ResourceAudience }) {
  const home = resourcesBase(audience);
  const category = categoryFromSlug((await params).category);
  if (!category) notFound();
  const raw = await searchParams;
  const q = (raw.q ?? "").trim().slice(0, 80);
  const { items, total, hasMore, page } = queryResources({ q, category, page: Number(raw.page ?? 1) });
  // Every guide in the topic, newest first (the list's own order), for "Next unread guide".
  const allInTopic = queryResources({ category, page: 20 }).items.map((r) => r.slug);
  const base = `${home}/category/${CATEGORY_SLUGS[category]}`;
  const moreWays =
    audience === "student"
      ? [
          { href: `${home}/downloads`, label: "PDFs, videos and reading" },
          { href: `${home}/current-affairs`, label: "Daily current affairs" },
          { href: `${home}/day-2`, label: "Day 2 study library" },
        ]
      : [
          { href: `${home}/downloads`, label: "Downloadable PDFs" },
          { href: `${home}/videos`, label: "SSB preparation videos" },
          { href: `${home}/reading`, label: "Recommended reading" },
        ];

  return (
    <div className="grid grid-cols-1 items-start gap-5 pb-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8">
      <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
        <BackLink href={home} label="All resources" />

        <PageIntro eyebrow={`${audience === "academy" ? "Content" : "Learn"} · Resources · Topic`} title={category} intro={CATEGORY_DESCRIPTIONS[category]}>
          <CategoryProgress base={home} slugs={allInTopic} showProgress={audience === "student"} />
        </PageIntro>

        <section aria-labelledby="topic-list-title" className={`${panelClass} flex flex-col gap-4 p-4 sm:gap-5 sm:px-8 sm:py-7`}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-1.5">
              <PanelLabel as="p">
                <span aria-live="polite">
                  {q
                    ? `${total} ${total === 1 ? "match" : "matches"} for “${q}”`
                    : `All ${total} ${total === 1 ? "guide" : "guides"} · newest first`}
                </span>
              </PanelLabel>
              <h2 id="topic-list-title" className="text-[20px] font-bold text-ink sm:text-[24px]">
                Guides in this topic
              </h2>
              {q && (
                <Link href={base} className="w-fit text-[14px] font-semibold text-brand-accent">
                  Clear search
                </Link>
              )}
            </div>
            <form action={base} method="get" role="search" aria-label={`Search ${category}`} className="flex w-full sm:w-[320px]">
              <SearchField label={`Search ${category}`} defaultValue={q} placeholder={`Search ${category.toLowerCase()}…`} />
            </form>
          </div>

          {items.length === 0 ? (
            <EmptyState
              icon={<SearchX aria-hidden="true" size={22} />}
              title={`No ${category} guides match “${q}”`}
              description="Try a different word, or browse the whole topic."
              action={
                <Link href={base} className="text-[14px] font-semibold text-brand-accent">
                  Show all {category}
                </Link>
              }
            />
          ) : (
            <>
              <ResourceRows resources={items} audience={audience} showCategory={false} />
              {hasMore && (
                <Link
                  href={`${base}?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page + 1) })}`}
                  scroll={false}
                  className={`${outlineActionClass} self-stretch sm:self-center`}
                >
                  Load more
                </Link>
              )}
            </>
          )}
        </section>

        <TopicsPanel audience={audience} current={category} title="Other topics" titleId="topics-title-phone" className="lg:hidden" />
      </div>

      <aside aria-label="Resource shortcuts" className="hidden flex-col gap-6 lg:flex lg:pt-[68px]">
        <TopicsPanel audience={audience} current={category} />
        <SidePanel title="More ways to study" titleId="more-ways-title">
          <ul className="ruled">
            {moreWays.map((m) => (
              <li key={m.href}>
                <PanelLinkRow href={m.href} label={m.label} bold />
              </li>
            ))}
          </ul>
        </SidePanel>
      </aside>
    </div>
  );
}
