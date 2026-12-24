import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Check, ExternalLink, FileDown } from "lucide-react";
import { StepCircle } from "@/components/ui/step-circle";
import { ResourceReadToggle } from "@/components/student/resource-read-toggle";
import { PhotoCredit, ResourcePhotoImage } from "@/components/student/resources/resource-photo";
import { BackLink, PanelLabel, outlineActionClass, panelClass } from "@/components/student/resources/resource-ui";
import { CATEGORY_SLUGS, getAdjacentResources, getRelatedResources, getResource } from "@/lib/api/resources";
import { resourcesBase, type ResourceAudience } from "@/lib/resources/paths";
import { formatDay } from "@/lib/utils/format-date";

function TickList({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-2 text-[15px] leading-normal text-ink sm:text-[16px]">
      {items.map((t) => (
        <li key={t} className="flex gap-2.5">
          <Check aria-hidden="true" size={18} strokeWidth={2.5} className="mt-0.5 shrink-0 text-brand-accent" />
          {t}
        </li>
      ))}
    </ul>
  );
}

const sectionCard = `${panelClass} flex flex-col gap-3 p-4 sm:gap-4 sm:p-8`;

// A library guide (Field Manual, T123): the header with photo and PDF, what
// you will learn, the guide in numbered parts, practice exercises as numbered
// steps, key takeaways, official sources, "Mark as read" (students only) and
// the previous/next guides, with the table of contents and related guides
// beside it on wide screens.
export async function ResourceDetailView({ audience = "student", params }: { audience?: ResourceAudience; params: Promise<{ slug: string }> }) {
  const home = resourcesBase(audience);
  const { slug } = await params;
  const result = await getResource(slug);
  if (!result.ok || !result.data) notFound();

  const r = result.data;
  const categoryHref = `${home}/category/${CATEGORY_SLUGS[r.category]}`;
  const related = getRelatedResources(r.slug, 3);
  const { previous, next } = getAdjacentResources(r.slug);
  const showToc = r.sections.length >= 3;
  const toc = [
    ...r.sections.map((s) => ({ href: `#${s.id}`, label: s.heading })),
    ...(r.exercises.length > 0 ? [{ href: "#exercises-title", label: "Practice exercises" }] : []),
  ];
  const updated = formatDay(r.updatedOn);

  const tocList = (
    <ol className="ruled">
      {toc.map((t, i) => (
        <li key={t.href}>
          <a href={t.href} className="flex min-h-11 items-center gap-2.5 py-1.5 text-[15px] text-ink no-underline hover:underline">
            <span aria-hidden="true" className="label-muted shrink-0 tracking-normal">
              {String(i + 1).padStart(2, "0")}
            </span>
            {t.label}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <div className="sm:hidden">
        <BackLink href={categoryHref} label={r.category} />
      </div>
      <nav aria-label="Breadcrumb" className="hidden sm:block">
        <ol className="flex flex-wrap items-center gap-2 text-[14px] text-ink-secondary">
          <li>
            <Link href={home} className="inline-flex min-h-11 items-center text-brand-accent">
              Resources
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={categoryHref} className="inline-flex min-h-11 items-center text-brand-accent">
              {r.category}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="max-w-[60ch] truncate text-ink">
            {r.title}
          </li>
        </ol>
      </nav>

      <header className={`${panelClass} grid overflow-hidden md:grid-cols-[minmax(0,1fr)_minmax(0,440px)]`}>
        <div className="order-2 flex flex-col justify-center gap-2.5 p-4 sm:gap-3.5 sm:p-10 md:order-1">
          <p className="eyebrow">{r.category}</p>
          <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[38px]">{r.title}</h1>
          <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">{r.description}</p>
          <p className="text-[14px] text-ink-secondary">
            {updated && (
              <>
                Updated <time dateTime={r.updatedOn}>{updated}</time> ·{" "}
              </>
            )}
            {r.readingMinutes} min read
          </p>
          <a href={`${home}/downloads/${r.slug}`} download className={`${outlineActionClass} mt-1 min-h-12 w-full sm:min-h-11 sm:w-fit sm:px-[18px]`}>
            <FileDown aria-hidden="true" size={18} />
            Download as PDF
          </a>
        </div>
        <figure className="order-1 m-0 flex flex-col md:order-2">
          <div className="relative h-[190px] md:h-auto md:min-h-[320px] md:flex-1">
            <ResourcePhotoImage photo={r.photo} sizes="(min-width: 768px) 440px, 100vw" describe priority />
          </div>
          <figcaption className="border-b border-hairline bg-white px-4 py-2 md:border-t md:border-b-0 md:px-3.5 md:py-2.5">
            <PhotoCredit photo={r.photo} className="text-[12px]" />
          </figcaption>
        </figure>
      </header>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-8">
        <article aria-labelledby="article-body-title" className="flex min-w-0 flex-col gap-5 sm:gap-6">
          <h2 id="article-body-title" className="sr-only">
            Article
          </h2>

          <section aria-labelledby="objectives-title" className="tint-selected flex flex-col gap-3 rounded-panel border border-hairline p-4 sm:px-7 sm:py-6">
            <h2 id="objectives-title" className="eyebrow">
              What you will learn
            </h2>
            <TickList items={r.objectives} />
          </section>

          {showToc && (
            <nav aria-label="On this page" className={`${panelClass} flex flex-col gap-1 px-4 pt-4 pb-1 lg:hidden`}>
              <h2 className="label-muted">On this page</h2>
              {tocList}
            </nav>
          )}

          <div className={`${panelClass} flex flex-col gap-7 px-4 py-6 sm:gap-9 sm:px-12 sm:py-10`}>
            {r.sections.map((s, i) => (
              <section
                key={s.id}
                id={s.id}
                aria-labelledby={`${s.id}-h`}
                className={`flex scroll-mt-24 flex-col gap-3 sm:gap-3.5 ${i > 0 ? "border-t border-(--rule) pt-6 sm:pt-8" : ""}`}
              >
                <p className="label-muted">
                  Part {i + 1} of {r.sections.length}
                </p>
                <h2 id={`${s.id}-h`} className="text-[20px] leading-snug font-bold text-ink sm:text-[22px]">
                  {s.heading}
                </h2>
                {s.paragraphs.map((p, j) => (
                  <p key={j} className="text-[16px] leading-[1.7] text-ink">
                    {p}
                  </p>
                ))}
                {s.bullets && s.bullets.length > 0 && (
                  <ul className="flex list-disc flex-col gap-1.5 pl-5 text-[16px] leading-[1.65] text-ink marker:text-ink-secondary">
                    {s.bullets.map((b, j) => (
                      <li key={j}>{b}</li>
                    ))}
                  </ul>
                )}
                {s.example && (
                  <figure className="mt-1 rounded-card border border-hairline bg-surface-base p-4 sm:px-[22px] sm:py-5">
                    <figcaption className="label-muted mb-2">Example · {s.example.label}</figcaption>
                    <p className="text-[15px] leading-[1.7] whitespace-pre-line text-ink">{s.example.text}</p>
                  </figure>
                )}
              </section>
            ))}
          </div>

          {r.exercises.length > 0 && (
            <section aria-labelledby="exercises-title" className={`${sectionCard} scroll-mt-24`}>
              <p className="label-muted">Try it</p>
              <h2 id="exercises-title" className="text-[20px] leading-snug font-bold text-ink sm:text-[22px]">
                Practice exercises
              </h2>
              <ol>
                {r.exercises.map((e, i) => (
                  <li key={e.title} className="flex gap-3.5 border-b border-(--rule) py-3.5 sm:gap-4 sm:py-4">
                    <StepCircle n={i + 1} size="sm" />
                    <span className="flex flex-col gap-1">
                      <span className="text-[16px] font-semibold text-ink sm:text-[17px]">{e.title}</span>
                      <span className="text-[15px] leading-normal text-ink-secondary">{e.instructions}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-labelledby="takeaways-title" className={sectionCard}>
            <p className="label-muted">Remember</p>
            <h2 id="takeaways-title" className="text-[20px] leading-snug font-bold text-ink sm:text-[22px]">
              Key takeaways
            </h2>
            <TickList items={r.takeaways} />
          </section>

          {r.officialLinks && r.officialLinks.length > 0 && (
            <section aria-labelledby="official-title" className={sectionCard}>
              <p className="label-muted">Check the source</p>
              <h2 id="official-title" className="text-[20px] leading-snug font-bold text-ink sm:text-[22px]">
                Official sources
              </h2>
              <p className="text-[15px] text-ink-secondary">Dates, eligibility and syllabus change — always confirm in the current official notification.</p>
              <ul className="ruled">
                {r.officialLinks.map((l) => (
                  <li key={l.url}>
                    <a href={l.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand-accent">
                      {l.label}
                      <ExternalLink aria-hidden="true" size={14} />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {audience === "student" && <ResourceReadToggle slug={r.slug} />}

          <nav aria-label="Previous and next resources" className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
            {previous ? (
              <Link href={`${home}/${previous.slug}`} className="flex flex-col gap-1 rounded-card border border-hairline bg-white p-4 text-ink no-underline hover:border-brand-accent/40 sm:px-5 sm:py-[18px]">
                <span className="label-muted">← Previous</span>
                <span className="text-[15px] font-semibold">{previous.title}</span>
              </Link>
            ) : (
              <span className="hidden sm:block" />
            )}
            {next && (
              <Link
                href={`${home}/${next.slug}`}
                className="flex flex-col gap-1 rounded-card border border-hairline bg-white p-4 text-ink no-underline hover:border-brand-accent/40 sm:items-end sm:px-5 sm:py-[18px] sm:text-right"
              >
                <span className="label-muted">Next →</span>
                <span className="text-[15px] font-semibold">{next.title}</span>
              </Link>
            )}
          </nav>

          <Link href={categoryHref} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] font-semibold text-brand-accent lg:hidden">
            More in {r.category}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </article>

        <aside aria-label="Guide shortcuts" className="hidden flex-col gap-6 lg:sticky lg:top-24 lg:flex">
          {showToc && (
            <nav aria-label="On this page (sidebar)" className={`${panelClass} flex flex-col gap-2 p-6`}>
              <h2 className="label-muted">On this page</h2>
              {tocList}
            </nav>
          )}
          <section aria-labelledby="related-title" className={`${panelClass} flex flex-col gap-2 p-6`}>
            <PanelLabel id="related-title">Related guides</PanelLabel>
            {related.length > 0 && (
              <ul className="ruled">
                {related.map((rel) => (
                  <li key={rel.slug}>
                    <Link href={`${home}/${rel.slug}`} className="flex min-h-11 items-center py-2 text-[15px] font-semibold text-ink no-underline hover:underline">
                      {rel.title}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link href={categoryHref} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand-accent">
              More in {r.category}
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
