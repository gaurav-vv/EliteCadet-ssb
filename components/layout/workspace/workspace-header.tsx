"use client";

import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/layout/workspace/notification-bell";
import { logoutAction } from "@/lib/auth/actions";

interface WorkspaceHeaderProps {
  // Main line of the account button (the academy name for Academy, the
  // person's own name elsewhere), with the role label under it.
  displayName: string;
  // Used for the avatar initials and the account menu's accessible name.
  userName: string;
  roleLabel: string;
  profileHref: string;
  profileLabel: string;
  unreadCount: number;
  notificationsHref: string;
  /** Left side of the bar: the wordmark and, on desktop, the tabs. */
  start: React.ReactNode;
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "A";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

// One white top bar: brand + tabs on the left, notifications and account on the right.
export function WorkspaceHeader({ displayName, userName, roleLabel, profileHref, profileLabel, unreadCount, notificationsHref, start }: WorkspaceHeaderProps) {
  return (
    <header className="sticky top-0 z-20 border-b border-hairline bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-6 px-4 sm:px-6 lg:px-8">
        {start}
        <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
          <NotificationBell unreadCount={unreadCount} allHref={notificationsHref} />
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" aria-label={`Account menu for ${userName}`} className="flex min-h-11 items-center gap-2.5 rounded-control py-1 pr-2 pl-1 text-left transition-colors hover:bg-black/5">
                <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-full bg-ink text-[13px] font-semibold text-white">
                  {initialsOf(userName)}
                </span>
                <span className="hidden flex-col leading-tight lg:flex">
                  <span className="text-sm font-semibold text-ink">{displayName}</span>
                  <span className="text-[12px] text-ink-secondary">{roleLabel}</span>
                </span>
                <ChevronDown aria-hidden="true" size={14} className="hidden text-ink-secondary lg:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem asChild>
                <Link href={profileHref}>{profileLabel}</Link>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => logoutAction()}>Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  );
}
