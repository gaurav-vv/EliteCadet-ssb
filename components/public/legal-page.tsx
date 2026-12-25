import Link from "next/link";

// Shared layout for the privacy notice and terms (T123 Field Manual): a sticky "On this page" box
// beside numbered sections on desktop, the box above the sections on a phone. Bracketed
// [placeholders] in the copy are filled in by the owner before launch (status.md → Blockers, T109).
export type LegalSectionItem = { title: string; body: React.ReactNode };

const slug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export function LegalPage({
  eyebrow,
  title,
  updated,
  intro,
  sections,
  other,
}: {
  eyebrow: string;
  title: string;
  updated: string;
  intro: React.ReactNode;
  sections: LegalSectionItem[];
  other: { href: string; label: string };
}) {
  return (
    <div className="field-manual mx-auto grid w-full max-w-[1180px] flex-1 items-start gap-x-16 gap-y-0 px-5 py-8 sm:px-7 lg:grid-cols-[280px_1fr] lg:py-16">
      <nav
        aria-label="On this page"
        className="glass-regular order-2 my-6 p-4 lg:sticky lg:top-24 lg:order-none lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:m-0 lg:p-5"
      >
        <p className="label-muted mb-2">On this page</p>
        <ol className="flex flex-col">
          {sections.map((s, i) => (
            <li key={s.title}>
              <a
                href={`#${slug(s.title)}`}
                className="flex gap-2.5 rounded-md py-1.5 text-[14.5px] font-medium text-ink-secondary hover:text-ink"
              >
                <span
                  aria-hidden="true"
                  className="w-5 pt-[3px] font-mono text-[11px] text-ink-secondary"
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                {s.title}
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-3 border-t border-hairline pt-3 text-sm text-ink-secondary">
          Also read the{" "}
          <Link
            href={other.href}
            className="font-bold text-primary hover:underline"
          >
            {other.label}
          </Link>
        </p>
      </nav>
      <header className="order-1 min-w-0 lg:order-none lg:col-start-2 lg:row-start-1 pb-6">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-3 text-[32px] font-bold leading-tight text-ink lg:text-[44px]">
          {title}
        </h1>
        <p className="mt-2 text-sm text-ink-secondary">
          Last updated {updated}
        </p>
        <div className="mt-3 max-w-[640px] text-[15.5px] leading-[1.7] text-ink">
          {intro}
        </div>
      </header>
      <div className="order-3 min-w-0 lg:order-none lg:col-start-2 lg:row-start-2">
        {sections.map((s, i) => (
          <section
            key={s.title}
            id={slug(s.title)}
            className="flex scroll-mt-24 gap-4 border-t border-hairline py-6 sm:gap-5"
          >
            <span
              aria-hidden="true"
              className="hidden w-6 flex-none pt-2 font-mono text-xs text-ink-secondary sm:block"
            >
              {String(i + 1).padStart(2, "0")}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2 text-[15.5px] leading-[1.7] text-ink">
              <h2 className="text-[22px] font-bold text-ink">{s.title}</h2>
              {s.body}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
