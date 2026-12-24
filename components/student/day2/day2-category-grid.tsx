import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StepCircle } from "@/components/ui/step-circle";
import { PanelLabel, panelClass } from "@/components/student/resources/resource-ui";
import { DAY2_CATEGORIES, DAY2_CATEGORY_META, DAY2_CATEGORY_SLUGS } from "@/lib/day2/categories";
import type { Day2Resource } from "@/types/day2-resources";

// "Choose a test" (Field Manual, T123): the five Day 2 choices in the order
// they run, as numbered ruled rows with what each test is and its real resource
// count. Picking one opens that test's own page; no individual resource is
// listed here.
export function Day2CategoryGrid({ resources }: { resources: Day2Resource[] }) {
  return (
    <section id="explore-day2-tests" aria-labelledby="explore-day2-tests-heading" className={`${panelClass} flex flex-col gap-1.5 px-4 pt-4 pb-1 sm:gap-2 sm:p-8`}>
      <PanelLabel as="p">The Day 2 journey · in order</PanelLabel>
      <h2 id="explore-day2-tests-heading" className="text-[20px] font-bold text-ink sm:text-[24px]">
        Choose a test
      </h2>
      <p className="mb-2 text-[14px] text-ink-secondary sm:mb-3 sm:text-[15px]">On the day they run in this order, one after another.</p>

      <ol className="border-t border-ink">
        {DAY2_CATEGORIES.map((category, i) => {
          const meta = DAY2_CATEGORY_META[category];
          const count = resources.filter((r) => r.category === category).length;
          const countLabel = `${count} ${count === 1 ? "resource" : "resources"}`;
          return (
            <li key={category} className="border-b border-(--rule) last:border-b-0 sm:last:border-b">
              <Link
                href={`/student/resources/day-2/${DAY2_CATEGORY_SLUGS[category]}`}
                className="group flex gap-3.5 py-4 text-ink no-underline sm:grid sm:grid-cols-[44px_200px_minmax(0,1fr)_120px_24px] sm:items-center sm:gap-5 sm:px-1 sm:py-5"
              >
                <StepCircle n={i + 1} />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-[17px] font-semibold group-hover:underline sm:text-[18px]">
                    {meta.shortLabel}
                    <span className="text-[13px] font-normal text-ink-secondary sm:hidden"> · {countLabel}</span>
                  </span>
                  <span className="text-[14px] text-ink-secondary">{meta.fullName}</span>
                  <span className="text-[14px] text-ink-secondary sm:hidden">{meta.oneLiner}</span>
                </span>
                <span className="hidden text-[15px] leading-normal text-ink-secondary sm:block">{meta.explanation}</span>
                <span className="hidden text-[14px] sm:block">{countLabel}</span>
                <ChevronRight aria-hidden="true" size={20} className="mt-1.5 shrink-0 text-ink-secondary sm:mt-0" />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
