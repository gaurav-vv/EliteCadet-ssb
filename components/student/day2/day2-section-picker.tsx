import Link from "next/link";
import { PanelLabel } from "@/components/student/resources/resource-ui";
import { getAvailableSections, type Day2SectionKey } from "@/lib/day2/sections";
import type { Day2Resource, Day2TestCategory } from "@/types/day2-resources";
import "@/styles/t123-resources.css";

interface Day2SectionPickerProps {
  category: Day2TestCategory;
  resources: Day2Resource[];
  /** e.g. "/student/resources/day-2/tat" — sections link here with a `?do=` query. */
  basePath: string;
  /** The focus already picked, shown as chosen (tinted, outlined, "current"). */
  selectedKey?: Day2SectionKey;
}

// Step 1 of 2 on a Day 2 test page (Field Manual, T123): what the student
// wants to do with this test. Only sections that actually have a matching
// resource are ever shown — never an invented or empty one — and the picked one
// stays visible and marked so changing focus is one tap.
export function Day2SectionPicker({ resources, basePath, selectedKey }: Day2SectionPickerProps) {
  const sections = getAvailableSections(resources);

  return (
    <section aria-labelledby="day2-section-picker-heading" className="flex flex-col gap-2.5 sm:gap-3.5">
      <div className="flex flex-col gap-1.5">
        <PanelLabel as="p">Step 1 of 2</PanelLabel>
        <h2 id="day2-section-picker-heading" className="text-[20px] font-bold text-ink sm:text-[24px]">
          What do you want to do?
        </h2>
      </div>

      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 xl:grid-cols-6">
        {sections.map((section) => {
          const active = section.key === selectedKey;
          return (
            <li key={section.key}>
              <Link
                href={`${basePath}?do=${section.key}`}
                aria-current={active ? "true" : undefined}
                data-active={active}
                className="res-choice flex h-full min-h-[76px] flex-col items-start gap-0.5 rounded-card px-3.5 py-3 text-ink no-underline sm:min-h-24 sm:gap-1 sm:p-4"
              >
                <span className="text-[15px] font-semibold sm:text-[16px]">{section.label}</span>
                <span className="text-[13px] font-normal text-ink-secondary sm:text-[14px]">{section.oneLiner}</span>
                <span className="mt-auto pt-1 text-[13px] font-normal text-ink-secondary">
                  {section.count} {section.count === 1 ? "resource" : "resources"}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
