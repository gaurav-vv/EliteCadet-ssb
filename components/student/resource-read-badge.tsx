"use client";

import { Check } from "lucide-react";
import { useReadSlugs } from "@/components/student/resources/use-read-slugs";

// " · ✓ Read" after a guide's reading time, once this browser has marked it read.
// Colour plus the word "Read", never colour alone.
export function ResourceReadBadge({ slug }: { slug: string }) {
  const read = useReadSlugs().includes(slug);
  if (!read) return null;

  return (
    <span className="inline-flex items-center gap-1 font-semibold text-brand-accent">
      <span aria-hidden="true" className="font-normal text-ink-secondary">
        ·
      </span>
      <Check aria-hidden="true" size={14} strokeWidth={2.5} />
      Read
    </span>
  );
}
