import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { DobForm } from "@/components/consent/dob-form";
import { getMyConsentStatus } from "@/lib/server/consent/service";

export const metadata: Metadata = { title: "Before you start" };

// First stop for every student (T109): date of birth, then — if under 18 —
// a pause until their academy records a parent's or guardian's consent.
export default async function ConsentPage() {
  const status = await getMyConsentStatus();
  if (status === null || status === "ok") redirect("/onboarding");
  return (
    <div className="mx-auto flex min-h-full w-full max-w-xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      {status === "needs_dob" ? (
        <>
          <div>
            <h1 className="text-[28px] font-bold text-ink">Before you start</h1>
            <p className="text-[14px] text-ink-secondary">We need your date of birth. If you&apos;re under 18, the law asks for a parent&apos;s or guardian&apos;s consent before we store your preparation, and your academy collects it.</p>
          </div>
          <DobForm />
        </>
      ) : (
        <div className="glass-regular flex flex-col gap-4 rounded-card p-6" role="status">
          <ShieldCheck aria-hidden="true" size={22} className="text-ink-secondary" />
          <h1 className="text-[22px] font-bold text-ink">Waiting for your guardian&apos;s consent</h1>
          <p className="text-[14px] text-ink-secondary">Because you&apos;re under 18, your academy needs a consent form signed by your parent or guardian before you can start. We&apos;ve let your academy know.</p>
          <p className="text-[14px] text-ink-secondary">Ask your academy for the form, or hand it in if you already have it. You&apos;ll get a notification as soon as it&apos;s recorded.</p>
          <p className="text-[13px] text-ink-secondary">
            Read how we use your information in our{" "}
            <Link href="/privacy" className="text-brand-accent hover:underline">
              privacy notice
            </Link>
            .
          </p>
        </div>
      )}
    </div>
  );
}
