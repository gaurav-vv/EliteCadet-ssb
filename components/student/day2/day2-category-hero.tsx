import { BackLink, PageIntro } from "@/components/student/resources/resource-ui";
import { DAY2_CATEGORIES, DAY2_CATEGORY_META } from "@/lib/day2/categories";
import type { Day2TestCategory } from "@/types/day2-resources";

// A Day 2 test page's header (Field Manual, T123): back to the library, which
// test this is in the day's order, its name and what it is.
export function Day2CategoryHero({ category }: { category: Day2TestCategory }) {
  const meta = DAY2_CATEGORY_META[category];
  const position = DAY2_CATEGORIES.indexOf(category) + 1;

  return (
    <div className="flex flex-col gap-4 sm:gap-6">
      <BackLink href="/student/resources/day-2" label="Day 2 study library" />
      <PageIntro
        eyebrow={`Day 2 · Test ${position} of ${DAY2_CATEGORIES.length}`}
        title={
          <>
            {meta.shortLabel}
            <span className="hidden text-[22px] font-bold text-ink-secondary sm:inline"> · {meta.fullName}</span>
          </>
        }
        className="max-w-[760px]"
      >
        <p className="text-[15px] font-semibold text-ink-secondary sm:hidden">{meta.fullName}</p>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">{meta.explanation}</p>
      </PageIntro>
    </div>
  );
}
