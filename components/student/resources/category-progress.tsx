"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { filledActionClass } from "@/components/student/resources/resource-ui";
import { useReadSlugs } from "@/components/student/resources/use-read-slugs";

// A topic's one main action: open the first guide this browser hasn't marked as
// read (in the list's order), beside "7 guides · 2 read". Read state is the
// student's own per-browser progress, so academy admins only see the count and
// a link to the first guide.
export function CategoryProgress({ base, slugs, showProgress }: { base: string; slugs: string[]; showProgress: boolean }) {
  const read = useReadSlugs();
  if (slugs.length === 0) return null;

  const readCount = showProgress ? slugs.filter((s) => read.includes(s)).length : 0;
  const nextUnread = showProgress ? slugs.find((s) => !read.includes(s)) : undefined;
  const allRead = showProgress && readCount === slugs.length;
  const target = nextUnread ?? slugs[0];
  const label = !showProgress ? "Read the first guide" : allRead ? "Read the first guide again" : "Next unread guide";
  const count = `${slugs.length} ${slugs.length === 1 ? "guide" : "guides"}${showProgress ? (allRead ? " · all read" : ` · ${readCount} read`) : ""}`;

  return (
    <div className="mt-1 flex flex-col-reverse gap-3 sm:mt-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
      <Link href={`${base}/${target}`} className={`${filledActionClass} w-full sm:w-fit`}>
        {label}
        <ArrowRight aria-hidden="true" size={16} />
      </Link>
      <span className="text-[14px] text-ink-secondary sm:text-[15px]" aria-live="polite">
        {count}
      </span>
    </div>
  );
}
