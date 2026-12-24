import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { DobForm } from "@/components/consent/dob-form";
import { Button } from "@/components/ui/button";
import { translator } from "@/lib/i18n/messages";
import { getMyConsent } from "@/lib/server/consent/service";

export const metadata: Metadata = { title: "Before you start" };

// First stop for every student (T109): date of birth, then — if under 18 —
// a pause until their parent's or guardian's consent is recorded: by their
// academy, or by the EliteCadet team (a super admin) for a student who signed
// up without an academy (0048, specs.md §8a.3d). Sign out is in the onboarding
// layout's header.
export default async function ConsentPage() {
  const consent = await getMyConsent();
  const t = translator("en");
  if (consent === null || consent.status === "ok") redirect("/onboarding");
  const academy = consent.hasAcademy;
  return (
    <div className="mx-auto flex min-h-full w-full max-w-xl flex-1 flex-col justify-center gap-6 px-6 py-16">
      {consent.status === "needs_dob" ? (
        <>
          <div>
            <h1 className="text-[28px] font-bold text-ink">{t("consent.title")}</h1>
            <p className="text-[14px] text-ink-secondary">{t("consent.intro")}</p>
          </div>
          <DobForm />
        </>
      ) : (
        <div className="glass-regular flex flex-col gap-4 rounded-card p-6">
          <ShieldCheck aria-hidden="true" size={22} className="text-ink-secondary" />
          <h1 className="text-[22px] font-bold text-ink">{t("consent.waitingTitle")}</h1>
          <p className="text-[14px] text-ink-secondary">{t(academy ? "consent.waitingBody" : "consent.waitingBodyNoAcademy")}</p>
          <p className="text-[14px] text-ink-secondary">{t(academy ? "consent.waitingNext" : "consent.waitingNextNoAcademy")}</p>
          <div>
            {/* A fresh server render: once consent is recorded this page sends the student on. */}
            <Button asChild className="min-h-11">
              <Link href="/onboarding/consent" prefetch={false}>
                {t("consent.checkAgain")}
              </Link>
            </Button>
          </div>
          <details className="group border-t border-hairline pt-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-[14px] font-medium text-ink [&::-webkit-details-marker]:hidden">
              {t("consent.wrongDobTitle")}
              <ChevronDown aria-hidden="true" size={16} className="text-ink-secondary group-open:rotate-180" />
            </summary>
            <p className="pb-1 text-[14px] text-ink-secondary">{t(academy ? "consent.wrongDobBody" : "consent.wrongDobBodyNoAcademy")}</p>
          </details>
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
