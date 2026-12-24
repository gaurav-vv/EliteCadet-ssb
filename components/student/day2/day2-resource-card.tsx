"use client";

import { ExternalLink } from "lucide-react";
import { filledActionClass } from "@/components/student/resources/resource-ui";
import { recordRecentlyViewed } from "@/lib/day2/recently-viewed";
import type { Day2Resource, Day2ResourcePurpose } from "@/types/day2-resources";

// Priority order for picking the one purpose worth showing as the card's
// tiny type label — a resource can carry several (e.g. both "practice" and
// "timed-practice"); this picks the most specific one.
const PURPOSE_PRIORITY: Day2ResourcePurpose[] = ["feedback", "full-mock", "timed-practice", "test-series", "practice", "example", "learn", "supporting"];

const PURPOSE_LABELS: Record<Day2ResourcePurpose, string> = {
  learn: "Learn",
  example: "Example",
  practice: "Practice",
  "timed-practice": "Timed practice",
  "test-series": "Test series",
  "full-mock": "Full mock",
  feedback: "Feedback",
  supporting: "Reference",
};

const TYPE_LABELS: Partial<Record<Day2Resource["resourceType"], string>> = { article: "Article", video: "Video", pdf: "PDF", test: "Test" };

/** "Learn · Article", "Timed practice", … — the card's mono label. */
export function kindLabel(resource: Day2Resource): string {
  const purpose = PURPOSE_PRIORITY.find((p) => resource.purpose.includes(p));
  const type = TYPE_LABELS[resource.resourceType];
  const parts = [purpose ? PURPOSE_LABELS[purpose] : null, type].filter((x): x is string => Boolean(x));
  return Array.from(new Set(parts)).join(" · ") || "Resource";
}

function ctaLabel(resource: Day2Resource): string {
  if (resource.resourceType === "video") return "Watch video";
  if (resource.resourceType === "pdf") return "View PDF";
  if (resource.resourceType === "test") return "View test";
  if (resource.resourceType === "article") return "Read article";
  if (resource.purpose.some((p) => ["practice", "timed-practice", "test-series", "full-mock"].includes(p))) return "Start practice";
  return "Open resource";
}

function ResourceLink({ resource, className }: { resource: Day2Resource; className: string }) {
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => recordRecentlyViewed({ id: resource.id, name: resource.name, category: resource.category, url: resource.url })}
      className={className}
    >
      {ctaLabel(resource)}
      <ExternalLink aria-hidden="true" size={15} />
      <span className="sr-only"> (opens {resource.platform} in a new tab)</span>
    </a>
  );
}

function AiNote({ resource }: { resource: Day2Resource }) {
  if (resource.feedbackKind !== "ai") return null;
  return (
    <p className="text-[13px] text-ink" title={resource.aiFeedbackConfidence}>
      AI-assisted feedback — accuracy varies
    </p>
  );
}

// One Day 2 resource, scannable in a few seconds: type label, title, one short
// sentence, one action. Verification badges and pricing/access labels stay in
// the underlying data (lib/mock/day2-resources.ts), not on the card face. On
// phones it is a ruled row with a text link; on wider screens a bordered card
// with an outline button.
export function Day2ResourceCard({ resource }: { resource: Day2Resource }) {
  return (
    <article className="flex h-full flex-col gap-1 py-3.5 sm:gap-2 sm:rounded-card sm:border sm:border-hairline sm:bg-white sm:p-5">
      <span className="label-muted">{kindLabel(resource)}</span>
      <h3 className="text-[16px] leading-snug font-semibold text-ink">{resource.name}</h3>
      <p className="line-clamp-3 text-[14px] leading-normal text-ink-secondary">{resource.description}</p>
      <AiNote resource={resource} />
      <ResourceLink
        resource={resource}
        className="mt-auto inline-flex min-h-11 w-fit items-center gap-2 self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline sm:rounded-button sm:border sm:border-brand-accent sm:px-4 sm:hover:bg-(--tint-selected) sm:hover:no-underline"
      />
    </article>
  );
}

// The section's recommended starting point: tinted card with the page's one filled button.
export function Day2FeaturedResource({ resource }: { resource: Day2Resource }) {
  return (
    <article className="tint-selected grid items-center gap-2 rounded-card border border-hairline p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6 sm:p-6">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow text-[11px]">Recommended starting point · {kindLabel(resource)}</p>
        <h3 className="text-[17px] font-semibold text-ink sm:text-[19px]">{resource.name}</h3>
        <p className="text-[14px] leading-normal text-ink-secondary sm:text-[15px]">{resource.description}</p>
        <AiNote resource={resource} />
      </div>
      <ResourceLink resource={resource} className={`${filledActionClass} mt-1.5 w-full sm:mt-0 sm:w-auto`} />
    </article>
  );
}
