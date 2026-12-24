import Link from "next/link";
import { ArrowRight, Check, Newspaper, Search } from "lucide-react";
import { formatCheckedAt } from "@/components/student/latest-news-panel";
import { NEWS_CATEGORIES, type NewsBrowserParams } from "@/components/student/news-browser";
import { NewsThumbnail } from "@/components/student/news-thumbnail";
import { BackLink, LearnPageHeader } from "@/components/student/learn/learn-bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatNewsDate, getNewsFeed, queryFeed } from "@/lib/api/news";
import type { NewsArticle, NewsCategory } from "@/types/news";

// /student/news in the Field Manual layout (T123): the full official feed
// (lib/api/news.ts, cached) with categories, search and "Load more", rendered on
// the server from the URL. The newest story leads; every item opens in the
// in-app reader. Daily Current Affairs keeps the shared NewsBrowser.

const BASE = "/student/news";
const CURRENT_AFFAIRS = "/student/resources/current-affairs";

function NewsMeta({ a }: { a: NewsArticle }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-ink-secondary">
      <span className="inline-flex min-h-6 items-center rounded-control border border-hairline bg-white px-2 text-[12px] text-ink">{a.category}</span>
      <span>{a.source}</span>
      {a.date ? <time dateTime={a.date}>{formatNewsDate(a.date)}</time> : <span>Date not listed by source</span>}
      {a.lang === "hi" && <span lang="hi">हिन्दी</span>}
    </span>
  );
}

function NewsRow({ a }: { a: NewsArticle }) {
  return (
    <Link href={`${BASE}/${a.id}`} className="flex items-start gap-3.5 py-4 text-ink no-underline md:gap-6 md:py-5">
      <NewsThumbnail article={a} className="h-[72px] w-24 rounded-control md:h-[104px] md:w-40" sizes="(min-width: 768px) 160px, 96px" />
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <NewsMeta a={a} />
        <span lang={a.lang} className="text-[15px] leading-snug font-semibold md:text-[17px]">
          {a.title}
        </span>
        {a.summary && (
          <span lang={a.lang} className="line-clamp-2 text-[14px] leading-normal text-ink-secondary">
            {a.summary}
          </span>
        )}
      </span>
    </Link>
  );
}

export async function StudentNews({ params }: { params: NewsBrowserParams }) {
  const category = NEWS_CATEGORIES.some((c) => c.value === params.category) ? (params.category as NewsCategory) : "all";
  const q = (params.q ?? "").trim().slice(0, 80);
  const { feed, failedSources, fetchedAt } = await getNewsFeed();
  const { items, total, hasMore, page } = queryFeed(feed, { category, q, page: Number(params.page ?? 1) });
  const counts = Object.fromEntries(NEWS_CATEGORIES.map((c) => [c.value, c.value === "all" ? feed.length : feed.filter((a) => a.category === c.value).length]));
  const allDown = feed.length === 0 && failedSources.length > 0;
  // Hide categories no source currently fills (except the active one).
  const chips = NEWS_CATEGORIES.filter((c) => c.value === "all" || c.value === category || counts[c.value] > 0);
  // The newest story leads (not in search results, where order is the match list).
  const lead = !q && items.length > 0 ? items[0] : null;
  const rest = lead ? items.slice(1) : items;

  const hrefFor = (p: { category: string; q: string; page?: number }) => {
    const s = new URLSearchParams();
    if (p.category !== "all") s.set("category", p.category);
    if (p.q) s.set("q", p.q);
    if (p.page && p.page > 1) s.set("page", String(p.page));
    const qs = s.toString();
    return `${BASE}${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-[18px] md:gap-6">
      <BackLink href="/student/learn" label="Learn" />
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-8">
        <LearnPageHeader
          eyebrow="Learn · News"
          title="News"
          intro="Defence announcements and exam updates from official sources: PIB (Ministry of Defence), UPSC and the Ministry of Defence."
        />
        <Link href={CURRENT_AFFAIRS} className="hidden min-h-11 shrink-0 items-center gap-1 text-[15px] font-semibold text-brand-accent md:inline-flex">
          Daily Current Affairs
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>

      <form action={BASE} method="get" role="search" className="flex flex-col gap-3">
        {category !== "all" && <input type="hidden" name="category" value={category} />}
        <label className="relative block md:max-w-[440px]">
          <span className="sr-only">Search news</span>
          <Search aria-hidden="true" size={18} className="absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-secondary" />
          <input
            type="search"
            name="q"
            defaultValue={q}
            maxLength={80}
            placeholder="Search news"
            className="h-11 w-full rounded-control border border-hairline bg-white pr-3 pl-[42px] text-[15px] text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          />
        </label>
        <nav aria-label="News categories" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
          {chips.map((c) => {
            const on = c.value === category;
            return (
              <Link
                key={c.value}
                href={hrefFor({ category: c.value, q })}
                aria-current={on ? "page" : undefined}
                data-active={on}
                className="filter-chip inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border border-hairline bg-white px-3.5 text-[14px] whitespace-nowrap text-ink-secondary no-underline hover:text-ink"
              >
                {on && <Check aria-hidden="true" size={15} />}
                {c.label} ({counts[c.value]})
              </Link>
            );
          })}
        </nav>
        <p className="text-[13px] leading-normal text-ink-secondary">
          Dates are each item&apos;s publication date, as given by the source. Sources last checked {formatCheckedAt(fetchedAt)} IST; refreshed hourly.
        </p>
      </form>

      {failedSources.length > 0 && !allDown && (
        <p role="status" className="text-[14px] text-ink-secondary">
          Couldn&apos;t reach {failedSources.join(" and ")} just now; showing the rest.
        </p>
      )}

      {items.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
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
                <Link href={BASE} className="inline-flex min-h-11 items-center text-[14px] text-brand-accent">
                  Show all news
                </Link>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          {lead && (
            <section
              aria-labelledby="news-lead"
              className="flex flex-col overflow-hidden rounded-panel border border-hairline bg-white md:grid md:grid-cols-[minmax(0,440px)_minmax(0,1fr)] md:items-center md:gap-8 md:p-7"
            >
              <NewsThumbnail article={lead} className="h-[200px] w-full rounded-none md:h-[248px] md:rounded-control" sizes="(min-width: 768px) 440px, 100vw" priority />
              <div className="flex flex-col gap-2.5 px-4 pt-[18px] pb-5 md:gap-3 md:p-0">
                <p className="label-muted">Latest · {lead.category}</p>
                <h2 id="news-lead" lang={lead.lang} className="text-[20px] leading-snug font-bold text-ink md:text-[26px]">
                  {lead.title}
                </h2>
                {lead.summary && (
                  <p lang={lead.lang} className="hidden text-[15px] leading-normal text-ink-secondary md:block">
                    {lead.summary}
                  </p>
                )}
                <p className="text-[14px] text-ink-secondary">
                  {lead.source} · {lead.date ? <time dateTime={lead.date}>{formatNewsDate(lead.date)}</time> : "Date not listed by source"}
                  {lead.lang === "hi" && (
                    <>
                      {" · "}
                      <span lang="hi">हिन्दी</span>
                    </>
                  )}
                </p>
                <Button asChild size="primary" className="mt-1 min-h-12 w-full text-[16px] md:w-fit">
                  <Link href={`${BASE}/${lead.id}`}>
                    Read the story
                    <ArrowRight aria-hidden="true" size={18} />
                  </Link>
                </Button>
              </div>
            </section>
          )}
          <section aria-label={`${total} news ${total === 1 ? "item" : "items"}`} className="flex flex-col gap-3">
            <p className="text-[14px] text-ink-secondary" aria-live="polite">
              Showing {items.length} of {total}
            </p>
            {rest.length > 0 && (
              <ul className="ruled flex flex-col rounded-panel border border-hairline bg-white px-4 md:px-6">
                {rest.map((a) => (
                  <li key={a.id}>
                    <NewsRow a={a} />
                  </li>
                ))}
              </ul>
            )}
            {hasMore && (
              <Button asChild size="primary" variant="outline" className="w-full md:w-fit md:self-center">
                <Link href={hrefFor({ category, q, page: page + 1 })} scroll={false}>
                  Load more
                </Link>
              </Button>
            )}
          </section>
        </>
      )}

      <Link href={CURRENT_AFFAIRS} className="inline-flex min-h-11 items-center justify-center gap-1 text-[15px] font-semibold text-brand-accent md:hidden">
        Daily Current Affairs
        <ArrowRight aria-hidden="true" size={16} />
      </Link>
    </div>
  );
}
