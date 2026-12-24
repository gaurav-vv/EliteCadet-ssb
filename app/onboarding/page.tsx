import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FlashToast } from "@/components/shared/flash-toast";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { getMyConsentStatus } from "@/lib/server/consent/service";
import { getMyPreferences } from "@/lib/server/student/preferences";

export const metadata: Metadata = { title: "Onboarding" };

// Setup: your entry, then your routine (saved to the account), then the
// diagnostic as the starting point.
export default async function OnboardingPage() {
  const consent = await getMyConsentStatus();
  if (consent && consent !== "ok") redirect("/onboarding/consent");
  const prefs = await getMyPreferences();
  if (prefs.ok && prefs.data?.onboarded) redirect("/student");
  return (
    <>
      <main className="mx-auto flex w-full max-w-[784px] flex-1 flex-col px-4 pt-[22px] pb-28 sm:px-8 md:pt-12 md:pb-[72px]">
        {!prefs.ok || !prefs.data ? (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <p className="eyebrow">Step 1 of 3 · Your entry</p>
              <h1 className="text-[26px] leading-tight font-bold text-ink md:text-[36px]">Let&apos;s set up your preparation</h1>
            </div>
            <RetryErrorState message={prefs.error?.message ?? "We couldn't load your details. Please try again."} />
          </div>
        ) : (
          <OnboardingForm initial={prefs.data} next="/student/diagnostic" />
        )}
      </main>
      <FlashToast />
    </>
  );
}
