import Link from "next/link";
import { ArrowLeft, ChevronRight, Search } from "lucide-react";
import { cn } from "cn";
import { ResourcePhotoImage } from "@/components/student/resources/resource-photo";
import { ResourceReadBadge } from "@/components/student/resource-read-badge";
import { resourcesBase, type ResourceAudience } from "@/lib/resources/paths";
import { formatDay } from "@/lib/utils/format-date";
import type { ResourceSummary } from "@/types/resources";
import "@/styles/t123-resources.css";

// Shared Field Manual building blocks for the Resources pages (T123): the back
// link, page intro, search box, chips, ruled guide rows, featured cards and the
// white side panels. Server components; icons stay inside this file.

const articleHref = (slug: string, audience: ResourceAudience) => `${resourcesBase(audience)}/${slug}`;

/** "← Resources": the way back, 44px tall, green and bold. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] font-semibold text-brand-accent no-underline hover:underline">
      <ArrowLeft aria-hidden="true" size={16} />
      {label}
    </Link>
  );
}

/** Mono eyebrow → serif page title → one plain sentence. */
export function PageIntro({ eyebrow, title, intro, children, className }: { eyebrow: string; title: React.ReactNode; intro?: string; children?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex max-w-[680px] flex-col gap-2 sm:gap-2.5", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">{title}</h1>
      {intro && <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">{intro}</p>}
      {children}
    </div>
  );
}

/** A small mono label used as a panel heading ("MORE WAYS TO STUDY"). */
export function PanelLabel({ id, children, as: Tag = "h2", className }: { id?: string; children: React.ReactNode; as?: "h2" | "h3" | "p"; className?: string }) {
  return (
    <Tag id={id} className={cn("label-muted", className)}>
      {children}
    </Tag>
  );
}

/** The search field of a GET form: icon, hidden label, 48px tall. */
export function SearchField({ label, name = "q", defaultValue, placeholder, className }: { label: string; name?: string; defaultValue?: string; placeholder: string; className?: string }) {
  return (
    <label className={cn("flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-control border border-hairline bg-white px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-accent", className)}>
      <Search aria-hidden="true" size={18} className="shrink-0 text-ink-secondary" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        name={name}
        defaultValue={defaultValue}
        maxLength={80}
        placeholder={placeholder}
        className="min-w-0 flex-1 border-0 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-secondary sm:text-[15px]"
      />
    </label>
  );
}

/** A filter chip or sort option that is a link; the chosen one is tinted, outlined and bold. */
export const choiceClass = "res-choice inline-flex min-h-11 shrink-0 items-center rounded-control px-3.5 text-[14px] whitespace-nowrap text-ink no-underline";

/** Outline action, e.g. "Load more", "Search". */
export const outlineActionClass =
  "inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-button border border-brand-accent bg-white px-5 text-[15px] font-semibold text-brand-accent no-underline hover:bg-(--tint-selected)";

/** The screen's one filled action. */
export const filledActionClass =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-button bg-brand-accent px-6 text-[16px] font-semibold text-white no-underline hover:bg-brand-accent/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent";

/** A white panel (12px radius) — the Field Manual's section container. */
export const panelClass = "rounded-panel border border-hairline bg-white";

/** "Updated 25 Oct 2026 · 9 min read". */
export function updatedLine(resource: Pick<ResourceSummary, "updatedOn" | "readingMinutes">) {
  const day = formatDay(resource.updatedOn);
  return `${day ? `Updated ${day} · ` : ""}${resource.readingMinutes} min read`;
}

/** A guide on a ruled list: thumbnail, topic label, title, date and reading time, read state. */
export function ResourceRow({ resource, audience = "student", showCategory = true }: { resource: ResourceSummary; audience?: ResourceAudience; showCategory?: boolean }) {
  return (
    <Link href={articleHref(resource.slug, audience)} className="group flex items-start gap-3 py-3.5 text-ink no-underline sm:items-center sm:gap-5 sm:px-1 sm:py-4">
      <span className="relative block h-[60px] w-20 shrink-0 overflow-hidden rounded-control bg-(--rule) sm:h-20 sm:w-[120px]">
        <ResourcePhotoImage photo={resource.photo} sizes="120px" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        {showCategory && <span className="label-muted hidden sm:block">{resource.category}</span>}
        <span className="text-[15px] leading-snug font-semibold group-hover:underline sm:text-[17px]">{resource.title}</span>
        <span className="flex flex-wrap items-center gap-x-1 text-[13px] text-ink-secondary sm:text-[14px]">
          <span>
            <span className="hidden sm:inline">
              Updated <time dateTime={resource.updatedOn}>{formatDay(resource.updatedOn)}</time> ·{" "}
            </span>
            {resource.readingMinutes} min read
          </span>
          {audience === "student" && <ResourceReadBadge slug={resource.slug} />}
        </span>
      </span>
      <ChevronRight aria-hidden="true" size={20} className="hidden shrink-0 text-ink-secondary sm:block" />
    </Link>
  );
}

/** A ruled list of guides with a dark rule on top. */
export function ResourceRows({ resources, audience = "student", showCategory = true }: { resources: ResourceSummary[]; audience?: ResourceAudience; showCategory?: boolean }) {
  return (
    <ul className="border-t border-ink">
      {resources.map((r) => (
        <li key={r.slug} className="border-b border-(--rule)">
          <ResourceRow resource={r} audience={audience} showCategory={showCategory} />
        </li>
      ))}
    </ul>
  );
}

/** A featured guide: cover photo on top, title, reading time and read state. */
export function FeaturedResourceCard({ resource, audience = "student" }: { resource: ResourceSummary; audience?: ResourceAudience }) {
  return (
    <Link href={articleHref(resource.slug, audience)} className="group flex h-full flex-col overflow-hidden rounded-card border border-hairline bg-white text-ink no-underline hover:border-brand-accent/40">
      <span className="relative block h-[92px] overflow-hidden bg-(--rule) sm:h-[150px]">
        <ResourcePhotoImage photo={resource.photo} sizes="(min-width: 1024px) 380px, 50vw" />
      </span>
      <span className="flex flex-1 flex-col gap-1.5 p-3 sm:gap-2 sm:p-[18px]">
        <span className="text-[15px] leading-snug font-semibold group-hover:underline sm:text-[17px]">{resource.title}</span>
        <span className="mt-auto flex flex-wrap items-center gap-x-1 text-[13px] text-ink-secondary sm:text-[14px]">
          <span>{resource.readingMinutes} min read</span>
          {audience === "student" && <ResourceReadBadge slug={resource.slug} />}
        </span>
      </span>
    </Link>
  );
}

/** A white side panel with a mono label heading. */
export function SidePanel({ title, titleId, children, footnote, className }: { title: string; titleId: string; children: React.ReactNode; footnote?: string; className?: string }) {
  return (
    <section aria-labelledby={titleId} className={cn(panelClass, "flex flex-col gap-2 p-4 sm:p-6", className)}>
      <PanelLabel id={titleId}>{title}</PanelLabel>
      {children}
      {footnote && <p className="pt-1 text-[13px] text-ink-secondary">{footnote}</p>}
    </section>
  );
}

/** One row of a panel list: label (and hint) with a chevron, on a thin rule. */
export function PanelLinkRow({ href, label, hint, trailing, current = false, bold = Boolean(hint) }: { href: string; label: string; hint?: string; trailing?: React.ReactNode; current?: boolean; bold?: boolean }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className="res-topic -mx-2.5 flex min-h-12 items-center gap-3 rounded-control px-2.5 py-2 text-ink no-underline hover:bg-(--tint-selected)"
    >
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={bold ? "text-[15px] font-semibold" : "text-[15px]"}>{label}</span>
        {hint && <span className="text-[13px] text-ink-secondary">{hint}</span>}
      </span>
      {trailing ?? <ChevronRight aria-hidden="true" size={18} className="shrink-0 text-ink-secondary" />}
    </Link>
  );
}
