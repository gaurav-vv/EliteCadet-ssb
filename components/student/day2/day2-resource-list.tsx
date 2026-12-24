"use client";

import { useMemo, useState } from "react";
import { Search, SearchX, X } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Day2FeaturedResource, Day2ResourceCard } from "@/components/student/day2/day2-resource-card";
import { DAY2_SECTIONS, type Day2SectionKey } from "@/lib/day2/sections";
import type { Day2Resource, Day2TestCategory } from "@/types/day2-resources";

function matchesSearch(resource: Day2Resource, query: string): boolean {
  if (!query.trim()) return true;
  const haystack = [resource.name, resource.description, ...resource.tags].join(" ").toLowerCase();
  return haystack.includes(query.trim().toLowerCase());
}

interface Day2ResourceListProps {
  category: Day2TestCategory;
  /** Only the key crosses the Server → Client boundary — the section's icon/match function never do (AGENTS.md §7.12); resolved locally below. */
  sectionKey: Day2SectionKey;
  resources: Day2Resource[];
}

// Step 2 of 2 on a Day 2 test page (Field Manual, T123): only the resources
// for the one focus the student picked, its recommended starting point first.
// A search box narrows within that focus; it never reaches across sections.
export function Day2ResourceList({ sectionKey, resources }: Day2ResourceListProps) {
  const [search, setSearch] = useState("");
  const section = DAY2_SECTIONS.find((s) => s.key === sectionKey)!;

  const featured = useMemo(() => resources.find((r) => r.featured), [resources]);
  const rest = useMemo(() => resources.filter((r) => r.id !== featured?.id), [resources, featured]);
  const searched = useMemo(() => rest.filter((r) => matchesSearch(r, search)), [rest, search]);
  const showFeatured = featured && search.trim() === "";
  const count = `${resources.length} ${resources.length === 1 ? "resource" : "resources"}`;

  return (
    <section aria-labelledby="day2-section-heading" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 pt-4 pb-1 sm:gap-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">Step 2 of 2 · {count}</p>
          <h2 id="day2-section-heading" className="text-[20px] font-bold text-ink sm:text-[24px]">
            {section.label}
          </h2>
          <p className="text-[14px] leading-normal text-ink-secondary sm:text-[15px]">{section.backText} Each one opens an outside site in a new tab.</p>
        </div>

        {resources.length > 4 && (
          <label className="flex h-12 w-full items-center gap-2.5 rounded-control border border-hairline bg-white px-3.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand-accent sm:h-11 sm:w-[300px]">
            <Search aria-hidden="true" size={18} className="shrink-0 text-ink-secondary" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${section.label.toLowerCase()}…`}
              aria-label="Search these resources"
              className="min-w-0 flex-1 border-0 bg-transparent text-[16px] text-ink outline-none placeholder:text-ink-secondary sm:text-[15px]"
            />
            {search && (
              <button type="button" onClick={() => setSearch("")} aria-label="Clear search" className="-mr-2 flex size-11 items-center justify-center text-ink-secondary">
                <X aria-hidden="true" size={16} />
              </button>
            )}
          </label>
        )}
      </div>

      {showFeatured && <Day2FeaturedResource resource={featured} />}

      {searched.length === 0 && !showFeatured ? (
        <EmptyState icon={<SearchX aria-hidden="true" size={22} />} title="No resources match this search" description="Try a different word or clear the search." />
      ) : (
        searched.length > 0 && (
          <ul className="grid grid-cols-1 border-t border-ink sm:grid-cols-2 sm:gap-4 sm:border-t-0 lg:grid-cols-3">
            {searched.map((r) => (
              <li key={r.id} className="border-b border-(--rule) last:border-b-0 sm:border-b-0">
                <Day2ResourceCard resource={r} />
              </li>
            ))}
          </ul>
        )
      )}
    </section>
  );
}
