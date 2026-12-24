import { Button } from "@/components/ui/button";
import { logoutAction } from "@/lib/auth/actions";
import { translator } from "@/lib/i18n/messages";

// Onboarding steps sit outside every workspace; .flow-page gives them the same
// look (app/globals.css, AGENTS.md §7.0). The slim header keeps a way out on
// every step — a student paused for guardian consent can always log out.
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const t = translator("en");
  return (
    <div className="flow-page flex min-h-full flex-1 flex-col">
      <header className="relative flex h-[60px] items-center justify-center border-b border-hairline bg-white px-4 md:h-auto md:border-0 md:bg-transparent md:px-8 md:pt-10">
        <span className="font-[family-name:var(--font-serif)] text-[19px] font-bold text-ink md:inline-flex md:min-h-11 md:items-center md:text-[24px]">EliteCadet</span>
        <form action={logoutAction} className="absolute top-2 right-4 md:top-10 md:right-8">
          <Button type="submit" variant="outline" size="primary" className="border-ink bg-white px-3.5 md:px-[18px]">
            {t("consent.signOut")}
          </Button>
        </form>
      </header>
      {children}
    </div>
  );
}
