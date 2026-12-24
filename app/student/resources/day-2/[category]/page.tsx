import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Layers } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Day2CategoryHero } from "@/components/student/day2/day2-category-hero";
import { Day2FullDayBanner } from "@/components/student/day2/day2-fullday-banner";
import { Day2SectionPicker } from "@/components/student/day2/day2-section-picker";
import { Day2ResourceList } from "@/components/student/day2/day2-resource-list";
import { getDay2ResourceLibrary } from "@/lib/api/day2-resources";
import { DAY2_CATEGORY_META, DAY2_CATEGORY_SLUGS, DAY2_SLUG_TO_CATEGORY } from "@/lib/day2/categories";
import { DAY2_SECTIONS, getAvailableSections } from "@/lib/day2/sections";

export function generateStaticParams() {
  return Object.keys(DAY2_SLUG_TO_CATEGORY).map((category) => ({ category }));
}

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category: slug } = await params;
  const category = DAY2_SLUG_TO_CATEGORY[slug];
  return { title: category ? `${DAY2_CATEGORY_META[category].shortLabel} Resources` : "Day 2 Resources" };
}

// Dedicated per-test page (Field Manual, T123) — progressive disclosure: which
// test this is → Step 1 "What do you want to do?" → only then Step 2, the
// resources for that one focus. Never dumps the full category list. Invalid
// slugs 404.
export default async function Day2CategoryPage({ params, searchParams }: { params: Promise<{ category: string }>; searchParams: Promise<{ do?: string }> }) {
  const { category: slug } = await params;
  const category = DAY2_SLUG_TO_CATEGORY[slug];

  if (!category) {
    notFound();
  }

  const { do: doParam } = await searchParams;

  const result = await getDay2ResourceLibrary();
  const resources = (result.data ?? []).filter((r) => r.category === category);
  const meta = DAY2_CATEGORY_META[category];
  const basePath = `/student/resources/day-2/${DAY2_CATEGORY_SLUGS[category]}`;

  const availableSections = getAvailableSections(resources);
  const selectedSection = availableSections.find((s) => s.key === doParam);

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <Day2CategoryHero category={category} />

      {resources.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState icon={<Layers aria-hidden="true" size={22} />} title="No resources yet" description={`Resources for ${meta.shortLabel} will appear here.`} />
        </div>
      ) : (
        <>
          {category === "full-day-2" && !selectedSection && (
            <Day2FullDayBanner
              practiceHref={DAY2_SECTIONS.find((s) => s.key === "practice") && availableSections.some((s) => s.key === "practice") ? `${basePath}?do=practice` : basePath}
            />
          )}

          <Day2SectionPicker category={category} resources={resources} basePath={basePath} selectedKey={selectedSection?.key} />

          {selectedSection && <Day2ResourceList category={category} sectionKey={selectedSection.key} resources={resources.filter(selectedSection.match)} />}
        </>
      )}
    </div>
  );
}
