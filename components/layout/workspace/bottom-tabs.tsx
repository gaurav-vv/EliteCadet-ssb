"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis } from "lucide-react";
import { navIcons } from "@/components/ui/nav-icons";
import { isWorkspaceNavActive, VISIBLE_TABS, type WorkspaceNavItem } from "@/lib/navigation/workspace";
import { cn } from "cn";

// Phones: the same tabs as a bottom bar (thumb-reachable). With more than
// five items, the fifth slot opens "More".
export function BottomTabs({ items, label }: { items: WorkspaceNavItem[]; label: string }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = items[0]?.href ?? "/";
  const usable = items.filter((i) => i.availability === "available");
  const fits = usable.length <= VISIBLE_TABS;
  const visible = fits ? usable : usable.slice(0, VISIBLE_TABS - 1);
  const more = fits ? [] : usable.slice(VISIBLE_TABS - 1);
  const active = (i: WorkspaceNavItem) => isWorkspaceNavActive(pathname, i.href, root, i.match);
  const tab = "workspace-tab flex min-h-[72px] flex-1 flex-col items-center justify-center gap-1 text-[12px] font-medium no-underline";
  return (
    <>
      {open && more.length > 0 && (
        <div className="fixed inset-x-3 bottom-20 z-30 rounded-card border border-hairline bg-white p-2 shadow-md md:hidden">
          {more.map((i) => (
            <Link key={i.href} href={i.href} onClick={() => setOpen(false)} aria-current={active(i) ? "page" : undefined} className={cn("flex min-h-11 items-center rounded-control px-3 text-sm no-underline", active(i) ? "bg-surface-base text-ink" : "text-ink-secondary")}>
              {i.label}
            </Link>
          ))}
        </div>
      )}
      <nav aria-label={label} className="fixed inset-x-0 bottom-0 z-30 flex border-t border-hairline bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {visible.map((i) => {
          const Icon = navIcons[i.icon];
          return (
            <Link key={i.href} href={i.href} data-placement="bottom" aria-current={active(i) ? "page" : undefined} className={cn(tab, active(i) ? "font-semibold text-brand-accent" : "text-ink-secondary")}>
              <Icon aria-hidden="true" size={20} />
              {i.label}
            </Link>
          );
        })}
        {more.length > 0 && (
          <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={cn(tab, more.some(active) ? "text-brand-accent" : "text-ink-secondary")}>
            <Ellipsis aria-hidden="true" size={20} />
            More
          </button>
        )}
      </nav>
    </>
  );
}
