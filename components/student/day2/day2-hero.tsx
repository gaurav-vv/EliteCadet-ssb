import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageIntro, filledActionClass } from "@/components/student/resources/resource-ui";

// The Day 2 study library's intro (Field Manual, T123): what it is, and the
// page's one filled button — Quick start straight into the TAT basics.
export function Day2Hero({ quickStartHref, quickStartLabel }: { quickStartHref: string; quickStartLabel: string }) {
  return (
    <PageIntro
      eyebrow="Learn · Day 2 study library"
      title="Day 2: psychology tests"
      intro="Guides, practice sites and videos for each written test, picked by our team. Take one test at a time."
      className="justify-center"
    >
      <Link href={quickStartHref} className={`${filledActionClass} mt-1.5 w-full sm:w-fit`}>
        {quickStartLabel}
        <ArrowRight aria-hidden="true" size={16} />
      </Link>
    </PageIntro>
  );
}
