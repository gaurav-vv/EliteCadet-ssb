import Link from "next/link";
import { ArrowRight, SearchX } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import {
  FeaturedResourceCard,
  PageIntro,
  PanelLabel,
  ResourceRows,
  SearchField,
  choiceClass,
  filledActionClass,
  outlineActionClass,
  panelClass,
} from "@/components/student/resources/resource-ui";
import { PhotoCredit, ResourcePhotoImage } from "@/components/student/resources/resource-photo";
import { EditorsPicksPanel, MoreWaysPanel, TopicsPanel } from "@/components/student/resources/resources-sidebar";
import {
  CATEGORY_SLUGS,
  categoryFromSlug,
  getEditorsPicks,
  getFeaturedResources,
  getPhotoCredits,
  queryResources,
  RESOURCE_SORTS,
} from "@/lib/api/resources";
import { RESOURCE_CATEGORIES, type ResourceCategory } from "@/types/resources";
import { resourcesBase, type ResourceAudience } from "@/lib/resources/paths";

type Params = { q?: string; category?: string; sort?: string; page?: string };

function hrefFor(home: string, p: { q?: string; category?: ResourceCategory | null; sort?: string; page?: number }, hash = "") {
  const s = new URLSearchParams();
  if (p.q) s.set("q", p.q);
  if (p.category) s.set("category", CATEGORY_SLUGS[p.category]);
  if (p.sort && p.sort !== "latest") s.set("sort", p.sort);
  if (p.page && p.page > 1) s.set("page", String(p.page));
  const qs = s.toString();
  return `${home}${qs ? `?${qs}` : ""}${hash}`;
}

const SORT_SHORT: Record<(typeof RESOURCE_SORTS)[number]["value"], string> = { latest: "Latest", title: "A–Z", quick: "Quickest" };

// Resources (Field Manual, T123): the editor's first pick as the one "start
// here" card, the featured guides, then the whole library with topic chips,
// sort and Load more, beside More ways to study, Browse by topic and Editor's
// picks. Search, filters and paging are all in the URL, rendered on the server,
// so they are shareable and work without JavaScript.
export async function ResourcesHomeView({ audience = "student", searchParams }: { audience?: ResourceAudience; searchParams: Promise<Params> }) {
  const home = resourcesBase(audience);
  const raw = await searchParams;
  const q = (raw.q ?? "").trim().slice(0, 80);
  const category = categoryFromSlug(raw.category);
  const filtered = Boolean(q || category);
  const picks = getEditorsPicks();
  const start = filtered ? null : (picks[0] ?? null);
  const featured = filtered ? [] : getFeaturedResources(4);
  // Each guide appears once in the main column: while the start card and
  // Featured are shown, the library below holds the rest.
  const { items, total, hasMore, page, sort } = queryResources({
    q,
    category,
    sort: raw.sort,
    page: Number(raw.page ?? 1),
    excludeSlugs: [...featured.map((r) => r.slug), ...(start ? [start.slug] : [])],
  });
  const shownAbove = featured.length + (start ? 1 : 0);
  const allPsychology = featured.length === 4 && featured.every((r) => r.category === "Psychology Tests");

  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-8">
      <div className="flex flex-wrap items-end justify-between gap-6 sm:gap-8">
        <PageIntro
          eyebrow={audience === "academy" ? "Content · Resources" : "Learn · Resources"}
          title="Resources"
          intro={
            audience === "academy"
              ? "Study material the platform provides to students, shown here exactly as students see it."
              : "Guides, videos and printable sheets for every part of the SSB — read them alongside your practice."
          }
        />
        <form action={home} method="get" role="search" aria-label="Search resources" className="flex w-full gap-2 lg:w-[440px]">
          <SearchField label="Search resources" defaultValue={q} placeholder="Search guides, e.g. SRT" />
          {category && <input type="hidden" name="category" value={CATEGORY_SLUGS[category]} />}
          {sort !== "latest" && <input type="hidden" name="sort" value={sort} />}
          <button type="submit" className={`${outlineActionClass} hidden min-h-12 sm:inline-flex`}>
            Search
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6 sm:gap-8">
          {start && (
            <section aria-labelledby="start-title" className="do-first grid overflow-hidden rounded-panel sm:grid-cols-[260px_minmax(0,1fr)]">
              <div className="relative h-[150px] bg-(--rule) sm:h-auto sm:min-h-[220px]">
                <ResourcePhotoImage photo={start.photo} sizes="(min-width: 640px) 260px, 100vw" />
              </div>
              <div className="flex flex-col gap-2.5 p-4 sm:p-7">
                <p className="eyebrow" data-tone="warm">
                  Start here · Editor&apos;s pick 1 of {picks.length}
                </p>
                <h2 id="start-title" className="text-[21px] leading-snug font-bold text-ink sm:text-[24px]">
                  {start.title}
                </h2>
                <p className="text-[15px] leading-relaxed text-ink-secondary">{start.description}</p>
                <p className="text-[14px] text-ink-secondary">
                  {start.category} · {start.readingMinutes} min read
                </p>
                <Link href={`${home}/${start.slug}`} className={`${filledActionClass} mt-1 w-full sm:w-fit`}>
                  Read it
                  <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </div>
            </section>
          )}

          <MoreWaysPanel audience={audience} titleId="more-ways-title-phone" className="lg:hidden" />

          {featured.length > 0 && (
            <section aria-labelledby="featured-title" className="flex flex-col gap-3 sm:gap-4">
              <div className="flex flex-col gap-1.5">
                <PanelLabel as="p">{allPsychology ? "Featured · Day 2 psychology" : "Featured"}</PanelLabel>
                <h2 id="featured-title" className="text-[20px] font-bold text-ink sm:text-[24px]">
                  {allPsychology ? "The four written tests" : "Featured guides"}
                </h2>
              </div>
              <ul className="grid grid-cols-2 gap-3 sm:gap-4">
                {featured.map((r) => (
                  <li key={r.slug}>
                    <FeaturedResourceCard resource={r} audience={audience} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section id="all-resources" aria-labelledby="all-title" className={`${panelClass} flex scroll-mt-24 flex-col gap-4 p-4 sm:gap-5 sm:p-8`}>
            <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
              <div className="flex flex-col gap-1.5">
                <PanelLabel as="p">
                  Library · {total} {total === 1 ? "guide" : "guides"}
                </PanelLabel>
                <h2 id="all-title" className="text-[20px] font-bold text-ink sm:text-[24px]">
                  {category ?? (q ? "Search results" : "All guides")}
                </h2>
                <p className="text-[14px] text-ink-secondary" aria-live="polite">
                  {q
                    ? `${total} ${total === 1 ? "match" : "matches"} for “${q}”`
                    : `${total} ${total === 1 ? "guide" : "guides"}${shownAbove > 0 ? ` · plus ${shownAbove} above` : ""}`}
                  {filtered && (
                    <>
                      {" · "}
                      <Link href={`${home}#all-resources`} className="font-semibold text-brand-accent">
                        Clear filters
                      </Link>
                    </>
                  )}
                </p>
              </div>
              <div role="group" aria-label="Sort" className="flex flex-wrap items-center gap-1.5 text-[14px] text-ink-secondary">
                <span aria-hidden="true">Sort</span>
                {RESOURCE_SORTS.map((s) => (
                  <Link
                    key={s.value}
                    href={hrefFor(home, { q, category, sort: s.value }, "#all-resources")}
                    aria-current={s.value === sort ? "true" : undefined}
                    aria-label={`Sort by ${s.label}`}
                    data-active={s.value === sort}
                    className={choiceClass}
                  >
                    {SORT_SHORT[s.value]}
                  </Link>
                ))}
              </div>
            </div>

            <nav aria-label="Filter by topic" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0 sm:pb-0">
              <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
                <Link href={hrefFor(home, { q, sort })} data-active={!category} aria-current={!category ? "page" : undefined} className={choiceClass}>
                  All
                </Link>
                {RESOURCE_CATEGORIES.map((c) => (
                  <Link
                    key={c}
                    href={hrefFor(home, { q, category: c, sort })}
                    data-active={category === c}
                    aria-current={category === c ? "page" : undefined}
                    className={choiceClass}
                  >
                    {c}
                  </Link>
                ))}
              </div>
            </nav>

            {items.length === 0 ? (
              <EmptyState
                icon={<SearchX aria-hidden="true" size={22} />}
                title={q ? `No resources match “${q}”` : "No resources in this category yet"}
                description="Try a different word or another topic."
                action={
                  <Link href={home} className="text-[14px] font-semibold text-brand-accent">
                    Show all resources
                  </Link>
                }
              />
            ) : (
              <>
                <ResourceRows resources={items} audience={audience} />
                <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <span className="text-center text-[14px] text-ink-secondary sm:text-left">
                    Showing {items.length} of {total}
                  </span>
                  {hasMore && (
                    <Link href={hrefFor(home, { q, category, sort, page: page + 1 })} scroll={false} className={`${outlineActionClass} min-h-12 sm:min-h-11`}>
                      Load more
                    </Link>
                  )}
                </div>
              </>
            )}
          </section>

          <TopicsPanel audience={audience} titleId="topics-title-phone" className="lg:hidden" />

          <details className="text-[13px] text-ink-secondary">
            <summary className="inline-flex min-h-11 cursor-pointer items-center">Photo credits</summary>
            <ul className="flex flex-col gap-1 pb-2">
              {getPhotoCredits().map(({ slug, title, photo }) => (
                <li key={slug}>
                  <Link href={`${home}/${slug}`} className="text-ink-secondary">
                    {title}
                  </Link>
                  {" — "}
                  <PhotoCredit photo={photo} className="text-[13px]" />
                </li>
              ))}
            </ul>
          </details>
        </div>

        <aside aria-label="Resource shortcuts" className="hidden flex-col gap-6 lg:flex">
          <MoreWaysPanel audience={audience} />
          <TopicsPanel audience={audience} />
          <EditorsPicksPanel audience={audience} />
        </aside>
      </div>
    </div>
  );
}
