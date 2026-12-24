import type { Metadata } from "next";
import { Layers } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { BackLink } from "@/components/student/resources/resource-ui";
import { Day2Hero } from "@/components/student/day2/day2-hero";
import { Day2BeginnerPath } from "@/components/student/day2/day2-beginner-path";
import { Day2CategoryGrid } from "@/components/student/day2/day2-category-grid";
import { Day2RecentlyViewed } from "@/components/student/day2/day2-recently-viewed";
import { getDay2ResourceLibrary } from "@/lib/api/day2-resources";
import { DAY2_CATEGORY_META, DAY2_CATEGORY_SLUGS } from "@/lib/day2/categories";
import { getAvailableSections } from "@/lib/day2/sections";

export const metadata: Metadata = { title: "Day 2 Resources" };

// Orientation and navigation only (Field Manual, T123) — deliberately does not
// list a single individual resource. Pick a test below to see its resources on
// its own page (app/student/resources/day-2/[category]/page.tsx).
export default async function Day2ResourcesPage() {
  const result = await getDay2ResourceLibrary();
  const resources = result.data ?? [];

  const tatSections = getAvailableSections(resources.filter((r) => r.category === "tat"));
  const quickStartSection = tatSections.find((s) => s.key === "learn") ?? tatSections[0];
  const quickStartHref = `/student/resources/day-2/${DAY2_CATEGORY_SLUGS.tat}${quickStartSection ? `?do=${quickStartSection.key}` : ""}`;
  const tat = DAY2_CATEGORY_META.tat.shortLabel;
  const quickStartLabel = quickStartSection?.key === "learn" ? `Quick start: ${tat} basics` : `Quick start: ${tat}`;

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <BackLink href="/student/resources" label="Resources" />

      {resources.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState icon={<Layers aria-hidden="true" size={22} />} title="No resources available yet" description="The Day 2 resource library will appear here." />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-8">
            <Day2Hero quickStartHref={quickStartHref} quickStartLabel={quickStartLabel} />
            <Day2BeginnerPath />
          </div>
          <Day2CategoryGrid resources={resources} />
          <Day2RecentlyViewed />
        </>
      )}
    </div>
  );
}
