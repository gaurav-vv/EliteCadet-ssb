import Link from "next/link";
import { ChevronDown } from "lucide-react";
import "@/styles/t123-public.css";

export interface LegalSectionData {
  title: string;
  body: React.ReactNode;
}

const num = (i: number) => String(i + 1).padStart(2, "0");

// Shared layout for the privacy notice and terms (T123 Field Manual): a short
// "In short" summary, then numbered sections on ruled rows, with an "On this
// page" index — a sticky column on wide screens, a fold-out on phones.
// Bracketed [placeholders] are filled in by the owner before launch
// (status.md → Blockers, T109).
export function LegalPage({
  eyebrow,
  title,
  updated,
  summary,
  intro,
  sections,
  other,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  summary: string[];
  intro: React.ReactNode;
  sections: LegalSectionData[];
  other: { href: string; label: string; short: string };
}) {
  const toc = (
    <ol className="border-t border-ink">
      {sections.map((s, i) => (
        <li key={s.title} className="border-b border-hairline">
          <a href={`#s${i + 1}`} className="flex min-h-11 items-center gap-2.5 text-[15px] text-ink hover:text-brand-accent">
            <span className="font-[family-name:var(--font-label)] text-[12px] text-ink-secondary">{num(i)}</span>
            {s.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="flex flex-1 flex-col bg-surface-base">
      <div className="mx-auto grid w-full max-w-[1200px] items-start gap-14 px-4 pt-7 pb-10 sm:px-8 md:pt-14 md:pb-20 lg:grid-cols-[260px_minmax(0,1fr)]">
        <nav aria-labelledby="legal-toc" className="sticky top-24 hidden flex-col gap-1 lg:flex">
          <h2 id="legal-toc" className="label-muted mb-2">
            On this page
          </h2>
          {toc}
          <Link href={other.href} className="mt-2 inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent hover:underline">
            Read the {other.label}
          </Link>
        </nav>

        <article className="flex max-w-[760px] flex-col gap-[22px] text-[15px] leading-relaxed text-ink md:gap-8 md:text-[16px] md:leading-[1.65]">
          <div className="flex flex-col gap-2 md:gap-3">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="text-[27px] leading-tight font-bold md:text-[40px] md:leading-[1.2]">{title}</h1>
            <p className="text-[14px] text-ink-secondary">Last updated {updated}</p>
          </div>

          <section aria-labelledby="legal-short" className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 py-[18px] md:gap-3 md:px-8 md:py-7">
            <h2 id="legal-short" className="label-muted">
              In short
            </h2>
            <ul className="flex list-disc flex-col gap-1.5 pl-5">
              {summary.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </section>

          <details className="toc-details rounded-panel border border-hairline bg-white lg:hidden">
            <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between px-4 text-[15px] font-semibold [&::-webkit-details-marker]:hidden">
              On this page · {sections.length} sections
              <ChevronDown aria-hidden="true" size={18} className="toc-chevron text-ink-secondary" />
            </summary>
            <nav aria-label="On this page" className="px-4 pb-2">
              {toc}
            </nav>
          </details>

          {intro}

          <div className="flex flex-col border-t border-ink">
            {sections.map((s, i) => (
              <section
                key={s.title}
                id={`s${i + 1}`}
                aria-labelledby={`s${i + 1}-title`}
                className="flex scroll-mt-24 flex-col gap-2 border-b border-hairline py-[22px] md:gap-2.5 md:py-7 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1 [&_ul]:pl-5"
              >
                <p className="label-muted" aria-hidden="true">
                  {num(i)}
                </p>
                <h2 id={`s${i + 1}-title`} className="text-[20px] font-bold md:text-[22px]">
                  {s.title}
                </h2>
                {s.body}
              </section>
            ))}
          </div>

          <p className="text-[15px] text-ink-secondary">
            See also our{" "}
            <Link href={other.href} className="text-brand-accent underline">
              {other.short}
            </Link>
            .
          </p>
        </article>
      </div>
    </div>
  );
}
