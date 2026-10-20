// Onboarding steps sit outside every workspace; .flow-page gives them the same
// look (app/globals.css, AGENTS.md §7.0).
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return <div className="flow-page flex min-h-full flex-1 flex-col">{children}</div>;
}
