import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PanelLabel, filledActionClass, panelClass } from "@/components/student/resources/resource-ui";
import { DAY2_CATEGORY_META } from "@/lib/day2/categories";
import type { Day2TestCategory } from "@/types/day2-resources";

const SEQUENCE: Day2TestCategory[] = ["tat", "wat", "srt", "sdt"];

// Full Day 2's own treatment: the four-test chain it combines, then the page's
// one filled button straight into practice. Shown only on the Full Day 2 page,
// above the "What do you want to do?" step, until a focus is picked.
export function Day2FullDayBanner({ practiceHref }: { practiceHref: string }) {
  return (
    <section aria-labelledby="day2-fullday-heading" className={`${panelClass} flex flex-col gap-3 p-4 sm:gap-4 sm:px-7 sm:py-6`}>
      <PanelLabel id="day2-fullday-heading">The complete sequence</PanelLabel>
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] font-semibold text-ink">
        {SEQUENCE.map((category, i) => (
          <li key={category} className="flex items-center gap-2">
            {DAY2_CATEGORY_META[category].shortLabel}
            <span aria-hidden="true" className="font-normal text-ink-secondary">
              {i < SEQUENCE.length - 1 ? "→" : "+"}
            </span>
          </li>
        ))}
        <li>Personal Interview</li>
      </ol>
      <Link href={practiceHref} className={`${filledActionClass} w-full sm:w-fit`}>
        Start Full Day 2
        <ArrowRight aria-hidden="true" size={16} />
      </Link>
    </section>
  );
}
