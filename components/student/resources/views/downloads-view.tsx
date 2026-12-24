import Link from "next/link";
import { ChevronDown, FileDown } from "lucide-react";
import { ResourceListsHeader, StartHereCard } from "@/components/student/resources/resource-lists";
import { PanelLabel, filledActionClass, outlineActionClass, panelClass } from "@/components/student/resources/resource-ui";
import { getPrintables, getResources } from "@/lib/api/resources";
import { RESOURCE_CATEGORIES, type PrintableDoc, type ResourceSummary } from "@/types/resources";
import { resourcesBase, type ResourceAudience } from "@/lib/resources/paths";

const sections = (d: PrintableDoc) => `${d.blocks.length} ${d.blocks.length === 1 ? "section" : "sections"}`;

function GuidePdfRow({ a, home }: { a: ResourceSummary; home: string }) {
  return (
    <li className="flex min-h-12 items-center gap-3 border-b border-(--rule) last:border-b-0 md:last:border-b">
      <Link href={`${home}/${a.slug}`} className="min-w-0 flex-1 py-2 text-[15px] text-ink no-underline hover:underline">
        {a.title}
      </Link>
      <span className="hidden shrink-0 text-[13px] text-ink-secondary sm:inline">{a.readingMinutes} min</span>
      <a href={`${home}/downloads/${a.slug}`} download className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-[14px] font-semibold text-brand-accent no-underline hover:underline">
        <FileDown aria-hidden="true" size={16} />
        PDF<span className="sr-only"> of {a.title}</span>
      </a>
    </li>
  );
}

// Downloadable PDFs (Field Manual, T123). Every button downloads a real PDF
// generated from EliteCadet's own content (app/student/resources/downloads/[slug]):
// the study plan first, then the worksheets and checklists, then every library
// guide as a PDF, grouped by topic.
export async function DownloadsView({ audience = "student" }: { audience?: ResourceAudience }) {
  const home = resourcesBase(audience);
  const printables = getPrintables();
  const plan = printables.find((d) => d.kind === "Study plan") ?? null;
  const sheets = printables.filter((d) => d !== plan);
  const articles = (await getResources()).data ?? [];
  const groups = RESOURCE_CATEGORIES.map((c) => ({ category: c, items: articles.filter((a) => a.category === c) })).filter((g) => g.items.length > 0);

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <ResourceListsHeader
        audience={audience}
        current="downloads"
        eyebrow="PDFs"
        title="Downloadable PDFs"
        intro="Print-ready checklists, worksheets with answer space, a study plan and a PDF of every guide in the library."
      />

      {plan && (
        <StartHereCard
          meta={`${plan.kind} · PDF · ${sections(plan)}`}
          title={plan.title}
          text={plan.description}
          action={
            <a href={`${home}/downloads/${plan.slug}`} download className={`${filledActionClass} w-full sm:w-auto`}>
              <FileDown aria-hidden="true" size={18} />
              Download the plan<span className="sr-only"> (PDF)</span>
            </a>
          }
        />
      )}

      {sheets.length > 0 && (
        <section aria-labelledby="printables-title" className="flex flex-col gap-2.5 sm:gap-3.5">
          <PanelLabel as="p" className="hidden sm:block">
            Print and fill in
          </PanelLabel>
          <h2 id="printables-title" className="text-[20px] font-bold text-ink sm:text-[24px]">
            Worksheets and checklists
          </h2>
          <ul className="grid grid-cols-1 gap-2.5 sm:gap-4 md:grid-cols-2">
            {sheets.map((d) => (
              <li key={d.slug} className="flex flex-col gap-1.5 rounded-card border border-hairline bg-white p-4 sm:gap-2 sm:p-[22px]">
                <span className="label-muted">
                  {d.kind} · PDF · {sections(d)}
                </span>
                <h3 className="text-[16px] font-semibold text-ink sm:text-[17px]">{d.title}</h3>
                <p className="flex-1 text-[14px] leading-normal text-ink-secondary sm:mb-1.5">{d.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="hidden text-[14px] text-ink-secondary sm:inline">{d.category}</span>
                  <a href={`${home}/downloads/${d.slug}`} download className={outlineActionClass}>
                    <FileDown aria-hidden="true" size={16} />
                    Download<span className="sr-only"> {d.title} (PDF)</span>
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="guides-title" className={`${panelClass} flex flex-col gap-3 px-4 pt-4 pb-2 sm:gap-4 sm:p-8`}>
        <div className="flex flex-col gap-1.5">
          <PanelLabel as="p">
            Every library guide · {articles.length} PDFs
          </PanelLabel>
          <h2 id="guides-title" className="text-[20px] font-bold text-ink sm:text-[24px]">
            Study guides as PDFs
          </h2>
          <p className="text-[15px] text-ink-secondary">Each guide with its exercises and takeaways, ready to print.</p>
        </div>

        {/* Wide screens: every topic open, two columns. */}
        <div className="hidden gap-x-10 gap-y-6 md:grid md:grid-cols-2">
          {groups.map((g) => (
            <div key={g.category}>
              <h3 className="label-muted border-b border-ink pb-2">{g.category}</h3>
              <ul>
                {g.items.map((a) => (
                  <GuidePdfRow key={a.slug} a={a} home={home} />
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Phones: one topic open at a time. */}
        <div className="md:hidden">
          {groups.map((g) => (
            <details key={g.category} className="group border-t border-ink">
              <summary className="label-muted flex min-h-12 cursor-pointer list-none items-center justify-between text-ink [&::-webkit-details-marker]:hidden">
                {g.category}
                <span className="flex items-center gap-1.5 text-ink-secondary">
                  {g.items.length}
                  <ChevronDown aria-hidden="true" size={16} className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </span>
              </summary>
              <ul className="pb-2">
                {g.items.map((a) => (
                  <GuidePdfRow key={a.slug} a={a} home={home} />
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
