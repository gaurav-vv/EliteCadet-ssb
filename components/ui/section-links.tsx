import Link from "next/link";
import { cn } from "cn";

export interface SectionLink {
  href: string;
  label: string;
}

// The pages inside one top tab, as a row of links under the page header
// (AGENTS.md §7.0) — e.g. Mentees | Questions. Underlined like the top menu,
// so it never looks like the filter chips some pages show below it.
export function SectionLinks({
  label,
  links,
  current,
  badges,
}: {
  label: string;
  links: SectionLink[];
  current: string;
  badges?: Record<string, number>;
}) {
  return (
    <nav
      aria-label={label}
      className="flex gap-6 overflow-x-auto overflow-y-hidden border-b border-hairline"
    >
      {links.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          aria-current={l.href === current ? "page" : undefined}
          className={cn(
            "-mb-px inline-flex min-h-11 shrink-0 items-center border-b-2 text-sm no-underline",
            l.href === current
              ? "border-brand-accent font-semibold text-ink"
              : "border-transparent text-ink-secondary hover:text-ink",
          )}
        >
          {l.label}
          {badges?.[l.href] ? (
            <span
              aria-label={`${badges[l.href]} waiting`}
              className="ml-2 inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full border border-(--accent-warm) bg-(--accent-warm-bg) px-1.5 text-[12px] font-bold text-[#a14b05]"
            >
              {badges[l.href]}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
