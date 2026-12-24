import Link from "next/link";
import { cn } from "cn";
import { StepCircle } from "@/components/ui/step-circle";
import { PanelLinkRow, SidePanel } from "@/components/student/resources/resource-ui";
import { CATEGORY_SLUGS, getCategoryCounts, getEditorsPicks, getVideos } from "@/lib/api/resources";
import { resourcesBase, type ResourceAudience } from "@/lib/resources/paths";
import { RESOURCE_CATEGORIES, type ResourceCategory } from "@/types/resources";

// The Resources side panels: More ways to study, Browse by topic and Editor's
// picks. Day 2 and Daily current affairs open student-only areas (practice
// guides, the in-app news reader), so an academy admin's shortcuts leave them out.
function quickLinks(audience: ResourceAudience) {
  const base = resourcesBase(audience);
  const videos = getVideos().length;
  return [
    { href: `${base}/downloads`, label: "Downloadable PDFs", hint: "Checklists, worksheets, study plan" },
    { href: `${base}/videos`, label: "SSB preparation videos", hint: `${videos} curated ${videos === 1 ? "video" : "videos"}` },
    { href: `${base}/reading`, label: "Recommended reading", hint: "Books and official sources" },
    ...(audience === "student"
      ? [
          { href: `${base}/current-affairs`, label: "Daily current affairs", hint: "Dated official defence releases" },
          { href: `${base}/day-2`, label: "Day 2 study library", hint: "TAT, WAT, SRT and SD by test" },
        ]
      : []),
  ];
}

export function MoreWaysPanel({ audience = "student", titleId = "more-ways-title", className }: { audience?: ResourceAudience; titleId?: string; className?: string }) {
  return (
    <SidePanel title="More ways to study" titleId={titleId} className={className}>
      <ul className="ruled">
        {quickLinks(audience).map((q) => (
          <li key={q.href}>
            <PanelLinkRow href={q.href} label={q.label} hint={q.hint} />
          </li>
        ))}
      </ul>
    </SidePanel>
  );
}

export function TopicsPanel({
  audience = "student",
  current,
  title = "Browse by topic",
  titleId = "topics-title",
  className,
}: {
  audience?: ResourceAudience;
  current?: ResourceCategory;
  title?: string;
  titleId?: string;
  className?: string;
}) {
  const counts = getCategoryCounts();
  const base = resourcesBase(audience);
  return (
    <nav aria-labelledby={titleId} className={cn("flex flex-col gap-2 rounded-panel border border-hairline bg-white p-4 sm:p-6", className)}>
      <h2 id={titleId} className="label-muted">
        {title}
      </h2>
      <ul className="ruled">
        {RESOURCE_CATEGORIES.map((c) => (
          <li key={c}>
            <PanelLinkRow
              href={`${base}/category/${CATEGORY_SLUGS[c]}`}
              label={c}
              current={c === current}
              trailing={
                <span className="text-[14px] font-normal text-ink-secondary">
                  {counts[c]} {counts[c] === 1 ? "guide" : "guides"}
                </span>
              }
            />
          </li>
        ))}
      </ul>
    </nav>
  );
}

// An editorial starting list — EliteCadet has no readership data, so no counts
// or rankings are claimed.
export function EditorsPicksPanel({ audience = "student", className }: { audience?: ResourceAudience; className?: string }) {
  const picks = getEditorsPicks();
  return (
    <SidePanel title="Editor's picks" titleId="picks-title" footnote="Chosen by our editors as good places to start — not a popularity ranking." className={className}>
      <ol className="ruled">
        {picks.map((r, i) => (
          <li key={r.slug}>
            <Link href={`${resourcesBase(audience)}/${r.slug}`} className="flex min-h-[52px] items-center gap-3 py-1.5 text-ink no-underline hover:underline">
              <StepCircle n={i + 1} size="sm" />
              <span className="text-[14px] leading-snug font-semibold">{r.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </SidePanel>
  );
}
