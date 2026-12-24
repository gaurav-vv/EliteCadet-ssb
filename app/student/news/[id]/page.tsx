import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ExternalLink, Newspaper } from "lucide-react";
import { NewsThumbnail } from "@/components/student/news-thumbnail";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatNewsDate, getNewsArticle } from "@/lib/api/news";

export const metadata: Metadata = { title: "News" };

// In-app reader for a news item. Only items from our own cached,
// official-source catalog can be shown (lib/api/news.ts), and only what we may
// show: the headline, source, date and — for PIB releases — the release's own
// opening paragraphs, quoted with attribution. The official page is an
// optional, clearly separate link; nothing opens or embeds it automatically.
export default async function StudentNewsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const article = await getNewsArticle(id);

  const back = (
    <nav aria-label="Back" className="flex flex-wrap items-center gap-x-5 gap-y-1">
      <Link href="/student/news" className="inline-flex min-h-11 w-fit items-center gap-1 text-[15px] text-ink-secondary no-underline hover:text-ink">
        <ChevronLeft aria-hidden="true" size={18} />
        All news
      </Link>
      <Link href="/student" className="inline-flex min-h-11 w-fit items-center text-[15px] text-ink-secondary no-underline hover:text-ink">
        Home
      </Link>
      <Link href="/student/resources/current-affairs" className="inline-flex min-h-11 w-fit items-center text-[15px] text-ink-secondary no-underline hover:text-ink">
        Daily Current Affairs
      </Link>
    </nav>
  );

  if (!article) {
    return (
      <div className="mx-auto flex w-full max-w-[820px] flex-col gap-3 md:gap-5">
        {back}
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<Newspaper aria-hidden="true" size={22} />}
            title="This news item isn't available"
            description="It may have dropped out of the latest official updates. Pick another from All news."
          />
        </div>
      </div>
    );
  }

  const host = new URL(article.url).hostname.replace(/^www\./, "");
  const publisher = article.source.split(" · ")[0];
  return (
    <div className="mx-auto flex w-full max-w-[820px] flex-col gap-3 md:gap-5">
      {back}
      <article aria-labelledby="news-title" lang={article.lang} className="flex flex-col gap-6 rounded-panel border border-hairline bg-white px-4 py-5 md:px-14 md:py-12">
        <header className="flex flex-col gap-3">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-ink-secondary" lang="en">
            <span className="font-semibold text-ink">{article.source}</span>
            <span aria-hidden="true">·</span>
            <span>{article.category}</span>
            <span aria-hidden="true">·</span>
            {article.date ? <time dateTime={article.date}>{formatNewsDate(article.date)}</time> : <span>Date not listed by the source</span>}
            {article.lang === "hi" && (
              <>
                <span aria-hidden="true">·</span>
                <span>Published in Hindi</span>
              </>
            )}
          </p>
          <h1 id="news-title" className="text-[24px] leading-snug font-bold text-ink md:text-[34px]">
            {article.title}
          </h1>
        </header>

        {article.image && (
          <figure className="flex flex-col gap-2">
            <NewsThumbnail article={article} className="aspect-[16/9] w-full rounded-card" sizes="(min-width: 768px) 710px, 100vw" priority />
            <figcaption lang="en" className="text-[13px] text-ink-secondary">
              Photo published with the release · {publisher}
            </figcaption>
          </figure>
        )}

        {article.excerpt ? (
          <section aria-labelledby="excerpt-label" className="flex flex-col gap-3.5">
            <h2 id="excerpt-label" lang="en" className="label-muted">
              Excerpt from the official release
            </h2>
            {article.excerpt.map((paragraph, i) => (
              <p key={i} className="text-[16px] leading-[1.75] text-ink md:text-[17px]">
                {paragraph}
              </p>
            ))}
            <p lang="en" className="text-[14px] leading-normal text-ink-secondary">
              This is the opening of the release as published by {publisher}. The complete text is on the official site.
            </p>
          </section>
        ) : (
          <p lang="en" className="text-[16px] leading-[1.7] text-ink-secondary">
            This official notice is published as a document on {host}. EliteCadet shows its title{article.date ? " and date" : ""} here; the document itself is
            available only on the official site.
          </p>
        )}

        <footer lang="en" className="flex flex-col gap-3.5 border-t border-[var(--rule)] pt-5">
          <p className="text-[14px] text-ink-secondary">Source: {article.source}. Official content belongs to the Government of India.</p>
          <Button asChild size="primary" className="min-h-12 w-full text-[16px] whitespace-normal md:w-fit">
            <a href={article.url} target="_blank" rel="noopener noreferrer">
              {article.excerpt ? "Read the full release" : "Open the official notice"} on {host}
              <ExternalLink aria-hidden="true" size={16} />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </Button>
        </footer>
      </article>
    </div>
  );
}
