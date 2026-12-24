import Link from "next/link";
import { BackLink, PageIntro, PanelLabel, panelClass } from "@/components/student/resources/resource-ui";
import { resourcesBase, type ResourceAudience } from "@/lib/resources/paths";

// The shared top of the three resource lists — Downloadable PDFs, SSB
// preparation videos and Recommended reading (Field Manual, T123): back to
// Resources, the page intro, and the Downloads / Videos / Reading tabs.

type ListKey = "downloads" | "videos" | "reading";

const TABS: { key: ListKey; label: string }[] = [
  { key: "downloads", label: "Downloads" },
  { key: "videos", label: "Videos" },
  { key: "reading", label: "Reading" },
];

export function ResourceListsHeader({
  audience = "student",
  current,
  eyebrow,
  title,
  intro,
}: {
  audience?: ResourceAudience;
  current: ListKey;
  eyebrow: string;
  title: string;
  intro: string;
}) {
  const home = resourcesBase(audience);
  return (
    <>
      <BackLink href={home} label="Resources" />
      <div className="flex flex-wrap items-end justify-between gap-5 sm:gap-8">
        <PageIntro eyebrow={`${audience === "academy" ? "Content" : "Learn"} · Resources · ${eyebrow}`} title={title} intro={intro} className="max-w-[640px]" />
        <nav aria-label="Resource lists" className="grid w-full grid-cols-3 gap-1 rounded-control border border-hairline bg-white p-1 sm:flex sm:w-auto">
          {TABS.map((t) => (
            <Link
              key={t.key}
              href={`${home}/${t.key}`}
              aria-current={t.key === current ? "page" : undefined}
              className="res-tab inline-flex min-h-11 items-center justify-center rounded-control px-[18px] text-[15px] no-underline"
            >
              {t.label}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}

/** The list's "Start here" card: label, serif title, one sentence and the screen's one filled action. */
export function StartHereCard({ meta, title, text, action }: { meta: string; title: string; text: string; action: React.ReactNode }) {
  return (
    <section aria-labelledby="start-title" className={`${panelClass} grid items-center gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6 sm:px-7 sm:py-6`}>
      <div className="flex flex-col gap-1.5">
        <PanelLabel as="p">Start here · {meta}</PanelLabel>
        <h2 id="start-title" className="text-[19px] leading-snug font-bold text-ink sm:text-[22px]">
          {title}
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary">{text}</p>
      </div>
      {action}
    </section>
  );
}
