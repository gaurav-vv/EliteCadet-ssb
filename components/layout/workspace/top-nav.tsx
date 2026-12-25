"use client";

import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { isWorkspaceNavActive, VISIBLE_TABS, type WorkspaceNavItem } from "@/lib/navigation/workspace";
import { cn } from "cn";

// Desktop: a short row of text tabs, like the owner's reference site. Up to
// five show; anything beyond sits under "More" until that role is simplified.
export function TopNav({ items, label }: { items: WorkspaceNavItem[]; label: string }) {
  const pathname = usePathname();
  const root = items[0]?.href ?? "/";
  const usable = items.filter((i) => i.availability === "available");
  const visible = usable.slice(0, VISIBLE_TABS);
  const more = usable.slice(VISIBLE_TABS);
  const active = (i: WorkspaceNavItem) => isWorkspaceNavActive(pathname, i.href, root, i.match);
  return (
    <nav aria-label={label} className="hidden items-center gap-1 md:flex">
      {visible.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={active(i) ? "page" : undefined}
          className={cn(
            "relative inline-flex min-h-11 items-center px-3 text-[14px] font-medium no-underline transition-colors",
            active(i) ? "text-ink after:absolute after:inset-x-3 after:bottom-1 after:h-0.5 after:rounded-full after:bg-brand-accent" : "text-ink-secondary hover:text-ink",
          )}
        >
          {i.label}
        </Link>
      ))}
      {more.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" className={cn("inline-flex min-h-11 items-center gap-1 px-3 text-[14px] font-medium", more.some(active) ? "text-ink" : "text-ink-secondary hover:text-ink")}>
              More
              <ChevronDown aria-hidden="true" size={14} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {more.map((i) => (
              <DropdownMenuItem key={i.href} asChild>
                <Link href={i.href} aria-current={active(i) ? "page" : undefined}>
                  {i.label}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </nav>
  );
}
