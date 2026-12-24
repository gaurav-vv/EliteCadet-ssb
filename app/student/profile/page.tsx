import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MeHeader, panel } from "@/components/me/me-header";
import { PreferencesForm } from "@/components/student/preferences-form";
import { ResetLocalData } from "@/components/student/reset-local-data";
import { getMyPreferences } from "@/lib/server/student/preferences";

export const metadata: Metadata = { title: "Profile" };

// Profile and preferences (T123, Field Manual): the details form, then what
// we use them for and the data kept only in this browser.
export default async function ProfilePage() {
  const prefs = await getMyPreferences();
  return (
    <div className="flex flex-col gap-6 pb-10 lg:gap-7">
      <MeHeader back={{ href: "/student/me", label: "Me" }} eyebrow="Me · Profile" title="Profile and preferences" intro="Your preparation details. Your plan updates as soon as you save a change." />
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <section aria-labelledby="profile-form" className={panel("gap-5 px-4 py-5 sm:p-8 lg:col-span-2")}>
          <h2 id="profile-form" className="sr-only">
            Your details
          </h2>
          {!prefs.ok || !prefs.data ? <RetryErrorState message={prefs.error?.message ?? "We couldn't load your details. Please try again."} /> : <PreferencesForm initial={prefs.data} mode="profile" />}
        </section>
        <div className="flex flex-col gap-6 lg:gap-8">
          <section aria-labelledby="profile-why" className={panel("gap-2.5 px-4 py-5 sm:p-7")}>
            <h2 id="profile-why" className="label-muted">
              How we use this
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary">Your SSB date sets your stage near the end. Your daily time decides how your plan splits each day between focus areas.</p>
            <Link href="/student/roadmap" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
              See your plan
            </Link>
          </section>
          <ResetLocalData />
        </div>
      </div>
    </div>
  );
}
