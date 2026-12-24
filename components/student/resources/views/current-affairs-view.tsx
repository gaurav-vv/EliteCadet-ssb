import Link from "next/link";
import { ArrowRight, Newspaper } from "lucide-react";
import { formatCheckedAt } from "@/components/student/latest-news-panel";
import { NEWS_CATEGORIES, type NewsBrowserParams } from "@/components/student/news-browser";
import { NewsThumbnail } from "@/components/student/news-thumbnail";
import { EmptyState } from "@/components/ui/empty-state";
import { BackLink, PageIntro, PanelLabel, SearchField, choiceClass, filledActionClass, outlineActionClass, panelClass } from "@/components/student/resources/resource-ui";
import { formatNewsDate, getNewsFeed, queryFeed } from "@/lib/api/news";
import type { NewsArticle, NewsCategory } from "@/types/news";

const BASE = "/student/resources/current-affairs";
const readerHref = (a: NewsArticle) => `/student/news/${a.id}`;

function dayHeading(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

function hrefFor(p: { category: string; q: string; page?: number }) {
  const s = new URLSearchParams();
  if (p.category !== "all") s.set("category", p.category);
  if (p.q) s.set("q", p.q);
  if (p.page && p.page > 1) s.set("page", String(p.page));
  const qs = s.toString();
  return `${BASE}${qs ? `?${qs}` : ""}`;
}

function Meta({ a }: { a: NewsArticle }) {
  return (
    <span className="text-[12px] text-ink-secondary sm:text-[13px]">
      <span className="font-semibold text-ink">{a.category}</span> · {a.source} ·{" "}
      {a.date ? <time dateTime={a.date}>{formatNewsDate(a.date)}</time> : "Date not listed by source"}
      {a.lang === "hi" && (
        <>
          {" · "}
          <span lang="hi">हिन्दी</span>
        </>
      )}
    </span>
  );
}

// Daily current affairs (Field Manual, T123): the newest release as the lead
// with the one filled button, then the rest grouped under their publication
// date, with the category filter and source status beside them. The same cached
// official feed as the dashboard and /student/news (lib/api/news.ts — no second
// fetch); every item opens in the in-app reader, rendered on the server from the URL.
export async function CurrentAffairsView({ params }: { params: NewsBrowserParams }) {
  const category = NEWS_CATEGORIES.some((c) => c.value === params.category) ? (params.category as NewsCategory) : "all";
  const q = (params.q ?? "").trim().slice(0, 80);
  const { feed, failedSources, fetchedAt } = await getNewsFeed();
  const { items, total, hasMore, page } = queryFeed(feed, { category, q, page: Number(params.page ?? 1) });
  const counts = Object.fromEntries(NEWS_CATEGORIES.map((c) => [c.value, c.value === "all" ? feed.length : feed.filter((a) => a.category === c.value).length]));
  const allDown = feed.length === 0 && failedSources.length > 0;
  // Hide categories no source currently fills (except the active one).
  const chips = NEWS_CATEGORIES.filter((c) => c.value === "all" || c.value === category || counts[c.value] > 0);
  const checked = `Sources last checked ${formatCheckedAt(fetchedAt)} IST; refreshed hourly.`;

  const [lead, ...rest] = items;
  // Group consecutive items by publication date; undated notices last.
  const groups: { key: string; label: string; items: NewsArticle[] }[] = [];
  for (const a of rest) {
    const key = a.date ?? "undated";
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(a);
    else groups.push({ key, label: key === "undated" ? "Official notices (date not listed by the source)" : dayHeading(key), items: [a] });
  }

  const chipLinks = (layout: "row" | "list") =>
    chips.map((c) => (
      <Link
        key={c.value}
        href={hrefFor({ category: c.value, q })}
        aria-current={c.value === category ? "page" : undefined}
        data-active={c.value === category}
        className={layout === "row" ? choiceClass : `${choiceClass} res-choice-row w-full justify-between gap-3`}
      >
        <span>{c.label}</span>
        <span className={layout === "row" ? "ml-1.5 text-ink-secondary" : "text-ink-secondary"}>{layout === "row" ? `(${counts[c.value]})` : counts[c.value]}</span>
      </Link>
    ));

  const sourceStatus =
    failedSources.length > 0 && !allDown ? `Couldn't reach ${failedSources.join(" and ")} just now; showing the rest.` : failedSources.length === 0 ? "All sources reached on the last check." : null;

  return (
    <div className="flex flex-col gap-4 pb-10 sm:gap-6">
      <BackLink href="/student/resources" label="Resources" />

      <div className="flex flex-wrap items-end justify-between gap-5 sm:gap-8">
        <PageIntro
          eyebrow="Learn · Resources · News"
          title="Daily current affairs"
          intro="Dated Ministry of Defence releases (via PIB) and UPSC defence-exam notices, newest first. Read the summary here; the full release is one tap away."
        />
        <form action={BASE} method="get" role="search" aria-label="Search news" className="flex w-full lg:w-[360px]">
          {category !== "all" && <input type="hidden" name="category" value={category} />}
          <SearchField label="Search news" defaultValue={q} placeholder="Search news…" />
        </form>
      </div>

      <nav aria-label="Show news" className="-mx-4 overflow-x-auto px-4 pb-0.5 lg:hidden">
        <div className="flex w-max gap-2">{chipLinks("row")}</div>
      </nav>
      <p className="text-[13px] leading-normal text-ink-secondary lg:hidden">Publication dates as given by each source. {checked}</p>
      {sourceStatus && failedSources.length > 0 && (
        <p role="status" className="text-[14px] text-ink lg:hidden">
          {sourceStatus}
        </p>
      )}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-8">
        <div className="flex min-w-0 flex-col gap-5 sm:gap-7">
          {!lead ? (
            <div className={panelClass}>
              <EmptyState
                icon={<Newspaper aria-hidden="true" size={22} />}
                title={allDown ? "News sources are unavailable" : q ? `No news matches “${q}”` : "No news in this category yet"}
                description={
                  allDown
                    ? "We couldn't reach the official sources. Please try again in a little while."
                    : q
                      ? "Try a different word, or clear the search."
                      : "Our official sources haven't published anything for this category recently."
                }
                action={
                  (q || category !== "all") && !allDown ? (
                    <Link href={BASE} className="text-[14px] font-semibold text-brand-accent">
                      Show all news
                    </Link>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <article aria-labelledby="lead-title" className={`${panelClass} grid overflow-hidden sm:grid-cols-[300px_minmax(0,1fr)]`}>
                <NewsThumbnail article={lead} className="h-[170px] w-full rounded-none sm:h-full sm:min-h-[210px]" sizes="(min-width: 640px) 300px, 100vw" priority />
                <div className="flex flex-col gap-2 p-4 sm:gap-2.5 sm:px-7 sm:py-6">
                  <p className="label-muted">
                    Latest · {lead.category} · {lead.source}
                    {lead.date && <> · {formatNewsDate(lead.date)}</>}
                  </p>
                  <h2 id="lead-title" lang={lead.lang} className="text-[19px] leading-snug font-bold text-ink sm:text-[22px]">
                    {lead.title}
                  </h2>
                  {lead.summary && (
                    <p lang={lead.lang} className="text-[15px] leading-normal text-ink-secondary">
                      {lead.summary}
                    </p>
                  )}
                  <Link href={readerHref(lead)} className={`${filledActionClass} mt-1 w-full sm:w-fit`}>
                    Read the summary
                    <ArrowRight aria-hidden="true" size={16} />
                  </Link>
                </div>
              </article>

              {groups.map((g) => (
                <section key={g.key} aria-label={g.label} className="flex flex-col gap-2 sm:gap-2.5">
                  <h2 className="label-muted text-ink">{g.label}</h2>
                  <ul className={`${panelClass} px-3.5 sm:px-6`}>
                    {g.items.map((a) => (
                      <li key={a.id} className="border-b border-(--rule) last:border-b-0">
                        <Link href={readerHref(a)} className="group flex gap-3 py-3.5 text-ink no-underline sm:gap-[18px] sm:py-[18px]">
                          <NewsThumbnail article={a} className="h-16 w-[84px] rounded-control sm:h-[84px] sm:w-32" sizes="128px" />
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <Meta a={a} />
                            <span lang={a.lang} className="text-[15px] leading-snug font-semibold group-hover:underline sm:text-[17px]">
                              {a.title}
                            </span>
                            {a.summary && (
                              <span lang={a.lang} className="hidden text-[14px] leading-normal text-ink-secondary sm:line-clamp-2">
                                {a.summary}
                              </span>
                            )}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}

              <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-center text-[14px] text-ink-secondary sm:text-left" aria-live="polite">
                  Showing {items.length} of {total}
                </span>
                {hasMore && (
                  <Link href={hrefFor({ category, q, page: page + 1 })} scroll={false} className={`${outlineActionClass} min-h-12 sm:min-h-11`}>
                    Load more
                  </Link>
                )}
              </div>
            </>
          )}
        </div>

        <aside aria-label="News filters and sources" className="hidden flex-col gap-6 lg:flex">
          <nav aria-labelledby="news-types-title" className={`${panelClass} flex flex-col gap-1 p-6`}>
            <PanelLabel id="news-types-title" className="mb-2">
              Show
            </PanelLabel>
            {chipLinks("list")}
          </nav>
          <section aria-labelledby="news-sources-title" className={`${panelClass} flex flex-col gap-2.5 p-6`}>
            <PanelLabel id="news-sources-title">About these sources</PanelLabel>
            <p className="text-[14px] leading-normal text-ink-secondary">Dates are each item&apos;s publication date as given by the source. {checked}</p>
            {sourceStatus && (
              <p role="status" className="border-t border-(--rule) pt-2.5 text-[14px] leading-normal text-ink">
                {sourceStatus}
              </p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
