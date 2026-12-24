import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FlashToast } from "@/components/shared/flash-toast";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { PreferencesForm } from "@/components/student/preferences-form";
import { StepCircle } from "@/components/ui/step-circle";
import { getMyPreferences } from "@/lib/server/student/preferences";

export const metadata: Metadata = { title: "Onboarding" };

// Step 1 of 2: preferences, saved to the account. Step 2 is the diagnostic.
export default async function OnboardingPage() {
  const prefs = await getMyPreferences();
  if (prefs.ok && prefs.data?.onboarded) redirect("/student");
  return (
    <>
      <div className="field-manual mx-auto flex w-full max-w-[720px] flex-1 flex-col px-5 py-8 sm:py-14">
        <ol className="mb-6 flex items-center gap-3" aria-label="Progress">
          <li aria-current="step" className="flex items-center gap-2.5 text-[14.5px] font-bold text-ink">
            <StepCircle tone="first">1</StepCircle>
            About you
          </li>
          <li aria-hidden="true" className="h-0.5 min-w-4 flex-1 bg-hairline" />
          <li className="flex items-center gap-2.5 text-[14.5px] font-bold text-ink-secondary">
            <StepCircle>2</StepCircle>
            Quick check
          </li>
        </ol>
        <div className="glass-regular flex flex-col gap-6 px-5 py-8 sm:px-9 sm:py-9">
          <div className="flex flex-col gap-1.5">
            <p className="eyebrow">Step 1 of 2</p>
            <h1 className="text-[26px] font-bold text-ink sm:text-[32px]">Let&apos;s set up your preparation</h1>
            <p className="text-[15px] text-ink-secondary">This shapes your roadmap. You can change it any time from your profile.</p>
          </div>
          {!prefs.ok || !prefs.data ? <RetryErrorState message={prefs.error?.message ?? "We couldn't load your details. Please try again."} /> : <PreferencesForm initial={prefs.data} mode="onboarding" next="/student/diagnostic" />}
        </div>
      </div>
      <footer className="border-t border-hairline bg-white px-5 py-6 text-center text-[13px] text-ink-secondary">
        &copy; {new Date().getFullYear()} EliteCadet ·{" "}
        <Link href="/privacy" className="hover:underline">
          Privacy
        </Link>{" "}
        ·{" "}
        <Link href="/terms" className="hover:underline">
          Terms
        </Link>{" "}
        · AI feedback assists your preparation. It is not an SSB selection outcome.
      </footer>
      <FlashToast />
    </>
  );
}
