import { FlashToast } from "@/components/shared/flash-toast";
import { WorkspaceBrand } from "@/components/layout/workspace/workspace-brand";
import { WorkspaceFooter } from "@/components/layout/workspace/workspace-footer";
import { WorkspaceHeader } from "@/components/layout/workspace/workspace-header";
import { BottomTabs } from "@/components/layout/workspace/bottom-tabs";
import { TopNav } from "@/components/layout/workspace/top-nav";
import type { WorkspaceNavItem } from "@/lib/navigation/workspace";
import { translator, type Locale } from "@/lib/i18n/messages";

interface WorkspaceLayoutProps {
  // Under the wordmark and in the header: makes the signed-in role obvious.
  workspaceLabel: string;
  roleLabel: string;
  items: WorkspaceNavItem[];
  userName: string;
  // The header's main line: the academy name for Academy, else the user's name.
  displayName: string;
  /** Formerly the sidebar footer's second line; unused in the top-menu layout. */
  contextName?: string;
  /** No longer shown (the simple layout has no header search); kept so callers needn't change at once. */
  searchPlaceholder?: string;
  searchLabel?: string;
  searchHref?: string;
  searchAction?: string;
  searchPageTitle?: string;
  profileHref: string;
  profileLabel: string;
  // Unread badge on the bell (the role layout reads it server-side).
  unreadCount?: number;
  /** Strings come from the dictionary in this locale; `lang` is what the page actually reads in. */
  locale?: Locale;
  lang?: Locale;
  children: React.ReactNode;
}

// The one shell for every signed-in workspace (Student, Mentor, Academy,
// Super Admin), in the owner's simple style (2026-10-20): a white top bar
// with the wordmark and up to five tabs (desktop), a bottom tab bar (phones),
// then the page. Pages render only their own content.
export function WorkspaceLayout({ workspaceLabel, roleLabel, items, userName, displayName, profileHref, profileLabel, unreadCount = 0, locale = "en", lang = "en", children }: WorkspaceLayoutProps) {
  const t = translator(locale);
  const homeHref = items[0]?.href ?? "/";
  return (
    <div lang={lang} className="workspace-app flex min-h-screen flex-col">
      <a href="#workspace-content" className="sr-only z-50 rounded-control bg-white text-sm text-ink shadow-md focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:px-4 focus:py-3">
        {t("shell.skip")}
      </a>
      <WorkspaceHeader
        displayName={displayName}
        userName={userName}
        roleLabel={roleLabel}
        profileHref={profileHref}
        profileLabel={profileLabel}
        unreadCount={unreadCount}
        notificationsHref={`${homeHref}/notifications`}
        start={
          <>
            <WorkspaceBrand href={homeHref} workspaceLabel={workspaceLabel} />
            <TopNav items={items} label={`${workspaceLabel} menu`} />
          </>
        }
      />
      <main id="workspace-content" tabIndex={-1} className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-6 pb-12 sm:px-6 lg:px-8 lg:pt-8">
        {children}
      </main>
      {/* On phones the bottom tab bar is fixed; the padding keeps the footer above it. */}
      <div className="pb-[72px] md:pb-0">
        <WorkspaceFooter workspaceLabel={workspaceLabel} />
      </div>
      <BottomTabs items={items} label={`${workspaceLabel} menu`} />
      <FlashToast />
    </div>
  );
}
