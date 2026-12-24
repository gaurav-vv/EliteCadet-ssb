import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, BookOpen, Check, ExternalLink, FileText, SearchX } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ContentToolbar } from "@/components/admin/content/content-toolbar";
import { BackLink, LearnPageHeader } from "@/components/student/learn/learn-bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getLibrary, getLibraryItem } from "@/lib/server/content/service";
import { FILE_KINDS, formatBytes, kindFromMime } from "@/lib/server/content/files";
import { buildContentQuery, hasActiveContentFilters, parseContentParams } from "@/lib/server/content/validation";
import { getMyProgress } from "@/lib/server/progress/service";
import { formatDay } from "@/lib/utils/format-date";
import { CONTENT_CATEGORIES, CONTENT_DIFFICULTIES, CONTENT_TYPES, type ContentCategory } from "@/types/content";

// The student's Library in the Field Manual layout (T123). Same data and rules as
// the shared LibraryList/LibraryItem (components/content/library-view.tsx, still
// used by mentors and academies): what appears is decided by RLS (published, for
// this role, visible to everyone or assigned to the reader's academy/batch).

type RawParams = Record<string, string | string[] | undefined>;
const BASE = "/student/library";

const fileLabel = (f: { type: string; size: number }) => {
  const kind = kindFromMime(f.type);
  return `${kind ? FILE_KINDS[kind].label : "File"} · ${formatBytes(f.size)}`;
};

function TopicTag({ category }: { category: ContentCategory }) {
  return <span className="inline-flex min-h-[26px] items-center rounded-control border border-hairline bg-white px-2.5 text-[13px] whitespace-nowrap text-ink">{CONTENT_CATEGORIES[category]}</span>;
}

// The Library item the progress rules suggest (the student's lowest-scoring area,
// not yet read). Only that one suggestion is needed here, so the assessment and
// session reads behind the other recommendations are skipped.
async function librarySuggestion() {
  const none = Promise.resolve({ ok: true as const, data: [] });
  const r = await getMyProgress(new Date().toISOString(), { assessments: none, sessions: none });
  const rec = r.ok ? r.data?.recommendations.find((x) => x.href.startsWith(`${BASE}/`)) : undefined;
  if (!rec) return null;
  return { title: rec.title.replace(/^Read "(.*)"$/, "$1"), reason: rec.reason, href: rec.href };
}

export async function StudentLibraryList({ rawParams }: { rawParams: RawParams }) {
  const params = { ...parseContentParams(rawParams), status: "all" as const };
  const filtered = hasActiveContentFilters(params);
  const [result, suggestion] = await Promise.all([getLibrary(params), filtered || params.page > 1 ? null : librarySuggestion()]);
  const keys: (ContentCategory | "all")[] = ["all", ...(Object.keys(CONTENT_CATEGORIES) as ContentCategory[])];
  const hrefFor = (page: number) => `${BASE}${buildContentQuery({ ...params, page, status: "all" })}`;

  return (
    <div className="flex flex-col gap-5 md:gap-7">
      <BackLink href="/student/learn" label="Learn" />
      <LearnPageHeader eyebrow="Learn · Library" title="Library" intro="Material published for students — by the platform, your academy or your batch." />

      {suggestion && (
        <section aria-labelledby="library-suggested" className="do-first flex flex-col gap-2.5 rounded-panel px-4 py-5 md:flex-row md:items-center md:gap-8 md:px-8 md:py-7">
          <div className="flex flex-1 flex-col gap-2">
            <p className="eyebrow">
              Do this first · Suggested<span className="hidden md:inline"> for you</span>
            </p>
            <h2 id="library-suggested" className="text-[20px] leading-snug font-bold text-ink md:text-[24px]">
              {suggestion.title}
            </h2>
            <p className="text-[15px] leading-normal text-ink-secondary">{suggestion.reason}</p>
          </div>
          <Button asChild size="primary" className="min-h-12 w-full shrink-0 text-[16px] md:w-auto">
            <Link href={suggestion.href}>
              Read it
              <ArrowRight aria-hidden="true" size={18} />
            </Link>
          </Button>
        </section>
      )}

      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load your library. Please try again."} />
      ) : result.data.total === 0 && !filtered ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState icon={<BookOpen aria-hidden="true" size={22} />} title="Nothing here yet" description="Learning material published for you will appear here." />
        </div>
      ) : (
        <section aria-labelledby="library-all" className="flex flex-col gap-3.5 md:gap-5 md:rounded-panel md:border md:border-hairline md:bg-white md:p-8">
          <div className="flex flex-col gap-1.5">
            <p className="label-muted">
              All material · {result.data.total} {result.data.total === 1 ? "item" : "items"}
            </p>
            <h2 id="library-all" className="text-[20px] font-bold text-ink md:text-[24px]">
              Browse by topic
            </h2>
          </div>
          <nav aria-label="Library categories" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:pb-0">
            {keys.map((k) => {
              const on = k === params.category;
              return (
                <Link
                  key={k}
                  href={`${BASE}${buildContentQuery({ category: k })}`}
                  aria-current={on ? "page" : undefined}
                  data-active={on}
                  className="filter-chip inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control border border-hairline bg-white px-4 text-[14px] whitespace-nowrap text-ink-secondary no-underline hover:text-ink"
                >
                  {on && <Check aria-hidden="true" size={15} />}
                  {k === "all" ? "All" : CONTENT_CATEGORIES[k]}
                </Link>
              );
            })}
          </nav>
          <ContentToolbar params={params} showStatus={false} />

          {result.data.total === 0 ? (
            <div className="rounded-panel border border-hairline bg-white">
              <EmptyState
                icon={<SearchX aria-hidden="true" size={22} />}
                title="Nothing matches your filters"
                description="Try a different search or clear the filters."
                action={
                  <Link href={BASE} className="inline-flex min-h-11 items-center text-[14px] text-brand-accent">
                    Clear filters
                  </Link>
                }
              />
            </div>
          ) : (
            <>
              <div className="flex flex-col rounded-panel border border-hairline bg-white px-4 md:rounded-none md:border-0 md:bg-transparent md:px-0">
                <div aria-hidden="true" className="label-muted hidden grid-cols-[minmax(0,1fr)_180px] border-b border-ink px-3 pb-2.5 md:grid">
                  <span>Title</span>
                  <span>Topic</span>
                </div>
                <ul className="flex flex-col">
                  {result.data.rows.map((c) => {
                    const meta = [CONTENT_TYPES[c.type], CONTENT_DIFFICULTIES[c.difficulty], c.file ? fileLabel(c.file) : null, c.description].filter(Boolean).join(" · ");
                    return (
                      <li key={c.id} className="border-t border-[var(--rule)] first:border-t-0 md:border-t-0">
                        <Link
                          href={`${BASE}/${c.id}`}
                          className="flex flex-col gap-1.5 py-4 text-ink no-underline md:grid md:min-h-[68px] md:grid-cols-[minmax(0,1fr)_180px] md:items-center md:gap-4 md:border-b md:border-[var(--rule)] md:px-3 md:py-2.5 md:hover:bg-[var(--tint-selected)]"
                        >
                          <span className="flex min-w-0 flex-col gap-1">
                            <span className="text-[16px] leading-snug font-semibold">{c.title}</span>
                            <span className="text-[14px] leading-snug text-ink-secondary md:truncate">{meta}</span>
                          </span>
                          <span>
                            <span className="sr-only">Topic: </span>
                            <TopicTag category={c.category} />
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
              <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between md:gap-4">
                <p aria-live="polite" className="text-[14px] text-ink-secondary">
                  Showing {result.data.rows.length} {result.data.rows.length === 1 ? "item" : "items"} on page {result.data.page} of {result.data.pageCount}
                </p>
                {result.data.pageCount > 1 && (
                  <nav aria-label="Pages" className="flex gap-2">
                    {result.data.page > 1 ? (
                      <Button asChild size="primary" variant="outline" className="flex-1 md:flex-none">
                        <Link href={hrefFor(result.data.page - 1)}>Previous</Link>
                      </Button>
                    ) : (
                      <span aria-disabled="true" className="hidden min-h-11 items-center rounded-button border border-hairline px-4 text-[15px] text-ink-secondary md:inline-flex">
                        Previous
                      </span>
                    )}
                    {result.data.page < result.data.pageCount && (
                      <Button asChild size="primary" variant="outline" className="flex-1 md:flex-none">
                        <Link href={hrefFor(result.data.page + 1)}>
                          Next page
                          <ArrowRight aria-hidden="true" size={16} />
                        </Link>
                      </Button>
                    )}
                  </nav>
                )}
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}

export async function StudentLibraryItem({ id, footer }: { id: string; footer?: React.ReactNode }) {
  const result = await getLibraryItem(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data)
    return (
      <div className="flex flex-col gap-4">
        <BackLink href={BASE} label="Library" />
        <RetryErrorState message={result.error?.message ?? "We couldn't load this item. Please try again."} />
      </div>
    );
  const item = result.data;
  const facts: [string, string][] = [
    ["Topic", CONTENT_CATEGORIES[item.category]],
    ["Type", CONTENT_TYPES[item.type]],
    ["Difficulty", CONTENT_DIFFICULTIES[item.difficulty]],
    ...(item.publishedAt ? ([["Published", formatDay(item.publishedAt)]] as [string, string][]) : []),
  ];
  const links = (
    <>
      {item.file && (
        <a
          href={`/files/${item.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-button border border-hairline bg-white px-4 text-[15px] font-semibold text-ink no-underline hover:border-brand-accent/40"
        >
          <FileText aria-hidden="true" size={16} className="shrink-0" />
          <span className="min-w-0 truncate">Open {item.file.name}</span>
          <span className="shrink-0 font-normal text-ink-secondary">{fileLabel(item.file)}</span>
          <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
      {item.externalUrl && (
        <a
          href={item.externalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-button border border-hairline bg-white px-4 text-[15px] font-semibold text-ink no-underline hover:border-brand-accent/40"
        >
          <ExternalLink aria-hidden="true" size={16} />
          Open link <span className="sr-only">(opens in a new tab)</span>
        </a>
      )}
    </>
  );

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <BackLink href={BASE} label="Library" />
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <article aria-labelledby="library-title" className="flex flex-col gap-[18px] lg:gap-6 lg:rounded-panel lg:border lg:border-hairline lg:bg-white lg:px-14 lg:py-12">
          <header className="flex flex-col gap-2.5 lg:gap-3 lg:border-b lg:border-[var(--rule)] lg:pb-6">
            <p className="eyebrow hidden lg:block">Learn · Library · {CONTENT_CATEGORIES[item.category]}</p>
            <p className="flex flex-wrap items-center gap-2 text-[14px] text-ink-secondary lg:hidden">
              <TopicTag category={item.category} />
              {[CONTENT_TYPES[item.type], CONTENT_DIFFICULTIES[item.difficulty], item.publishedAt ? formatDay(item.publishedAt) : null].filter(Boolean).join(" · ")}
            </p>
            <h1 id="library-title" className="text-[26px] leading-snug font-bold text-ink lg:text-[36px]">
              {item.title}
            </h1>
            {item.description && <p className="text-[16px] leading-normal text-ink-secondary lg:text-[17px]">{item.description}</p>}
          </header>
          {(item.file || item.externalUrl) && <div className="flex flex-col gap-2 lg:hidden">{links}</div>}
          {/* Plain text only (never HTML): content can't inject markup. */}
          {item.body && (
            <div className="rounded-panel border border-hairline bg-white px-4 py-5 text-[16px] leading-[1.7] whitespace-pre-wrap text-ink lg:rounded-none lg:border-0 lg:p-0 lg:text-[17px]">{item.body}</div>
          )}
          {footer && (
            <div className="flex flex-col gap-3 lg:border-t lg:border-[var(--rule)] lg:pt-6">
              <p className="text-[15px] text-ink-secondary">Finished with it? Mark it done so it counts in your progress.</p>
              {footer}
            </div>
          )}
        </article>
        <aside aria-labelledby="library-about" className="hidden flex-col gap-4 rounded-panel border border-hairline bg-white p-7 lg:flex">
          <h2 id="library-about" className="label-muted">
            About this item
          </h2>
          <dl className="flex flex-col">
            {facts.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-[var(--rule)] py-3 text-[15px]">
                <dt className="text-ink-secondary">{k}</dt>
                <dd className="text-right font-semibold text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          {links}
        </aside>
      </div>
    </div>
  );
}
