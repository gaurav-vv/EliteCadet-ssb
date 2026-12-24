import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/auth/actions";
import { translator } from "@/lib/i18n/messages";

// Onboarding steps sit outside every workspace; .flow-page gives them the same
// look (app/globals.css, AGENTS.md §7.0). The slim header keeps a way out on
// every step — a student paused for guardian consent can always sign out.
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const t = translator("en");
  return (
    <div className="flow-page flex min-h-full flex-1 flex-col">
      <header className="border-b border-hairline bg-white">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
          <span className="flex items-center gap-2.5">
            <BrandLogo size={32} className="shrink-0" />
            <span className="font-[family-name:var(--font-serif)] text-[18px] font-bold text-ink">EliteCadet</span>
          </span>
          <form action={logoutAction}>
            <Button type="submit" variant="outline" className="min-h-11 px-4">
              {t("onboarding.signOut")}
            </Button>
          </form>
        </div>
      </header>
      {children}
    </div>
  );
}
