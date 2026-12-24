import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, ChevronDown, ShieldCheck } from "lucide-react";
import { cn } from "cn";
import { DobForm } from "@/components/consent/dob-form";
import { Button } from "@/components/ui/button";
import { translator } from "@/lib/i18n/messages";
import { getMyConsent } from "@/lib/server/consent/service";

export const metadata: Metadata = { title: "Before you start" };

// First stop for every student (T109): date of birth, then — if under 18 —
// a pause until their parent's or guardian's consent is recorded: by their
// academy, or by the EliteCadet team (a super admin) for a student who signed
// up without an academy (0048, specs.md §8a.3d). Log out is in the onboarding
// layout's header.
export default async function ConsentPage({ searchParams }: { searchParams: Promise<{ checked?: string }> }) {
  const consent = await getMyConsent();
  const t = translator("en");
  if (consent === null || consent.status === "ok") redirect("/onboarding");
  const academy = consent.hasAcademy;
  // "Check again" reloads this page with ?checked=1: still here means consent is still waiting.
  const { checked } = await searchParams;

  if (consent.status === "needs_dob") {
    return (
      <main className="mx-auto flex w-full max-w-[784px] flex-1 flex-col gap-[22px] px-4 pt-[26px] pb-12 sm:px-8 md:gap-7 md:pt-14 md:pb-[72px]">
        <div className="flex flex-col gap-2 md:gap-2.5">
          <p className="eyebrow">{t("consent.title")}</p>
          <h1 className="text-[26px] leading-tight font-bold text-ink md:text-[36px] md:leading-[1.2]">{t("consent.dobTitle")}</h1>
          <p className="text-[16px] leading-normal text-ink-secondary md:text-[17px]">{t("consent.dobIntro")}</p>
        </div>
        <DobForm />
        <section aria-labelledby="dob-next" className="flex flex-col">
          <h2 id="dob-next" className="label-muted mb-1.5">
            {t("consent.dobNextTitle")}
          </h2>
          <ul className="border-t border-ink">
            <li className="flex flex-col gap-1 border-b border-hairline py-3.5">
              <span className="text-[16px] font-semibold text-ink">{t("consent.dobAdultTitle")}</span>
              <span className="text-[15px] leading-normal text-ink-secondary">{t("consent.dobAdultBody")}</span>
            </li>
            <li className="flex flex-col gap-1 py-3.5">
              <span className="text-[16px] font-semibold text-ink">{t("consent.dobMinorTitle")}</span>
              <span className="text-[15px] leading-normal text-ink-secondary">{t("consent.dobMinorBody")}</span>
            </li>
          </ul>
        </section>
        <PrivacyLine />
      </main>
    );
  }

  const steps = [
    { title: t("consent.stepDobTitle"), body: t("consent.stepDobBody"), status: "done" as const },
    {
      title: t(academy ? "consent.stepRecordTitle" : "consent.stepRecordTitleNoAcademy"),
      body: t(academy ? "consent.stepRecordBody" : "consent.stepRecordBodyNoAcademy"),
      status: "waiting" as const,
    },
    { title: t("consent.stepStartTitle"), body: t(academy ? "consent.stepStartBody" : "consent.stepStartBodyNoAcademy"), status: "next" as const },
  ];

  return (
    <main className="mx-auto flex w-full max-w-[784px] flex-1 flex-col gap-[22px] px-4 pt-[26px] pb-12 sm:px-8 md:gap-7 md:pt-14 md:pb-[72px]">
      <div className="flex flex-col gap-2 md:gap-2.5">
        <p className="eyebrow flex items-center gap-2">
          <ShieldCheck aria-hidden="true" size={16} strokeWidth={2} />
          {t("consent.pausedEyebrow")}
        </p>
        <h1 className="text-[26px] leading-tight font-bold text-ink md:text-[36px] md:leading-[1.2]">{t("consent.waitingTitle")}</h1>
        <p className="text-[16px] leading-normal text-ink-secondary md:text-[17px]">{t("consent.waitingLead")}</p>
      </div>

      <section aria-labelledby="consent-now" className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-white px-4 py-5 md:gap-[18px] md:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">{t("consent.nowEyebrow")}</p>
          <h2 id="consent-now" className="text-[20px] font-bold text-ink md:text-[22px]">
            {t("consent.nowTitle")}
          </h2>
        </div>
        <ol>
          {steps.map((s, i) => (
            <li key={s.title} className={cn("flex gap-3.5 py-4 md:gap-[18px] md:py-[18px]", i < steps.length - 1 ? "border-b border-(--rule)" : "pb-1")}>
              <span aria-hidden="true" className="step-circle" data-tone={s.status === "done" ? "done" : s.status === "next" ? "muted" : undefined}>
                {s.status === "done" ? <Check size={16} strokeWidth={2.4} /> : i + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <p className="text-[16px] font-semibold text-ink md:text-[17px]">
                  <span className="sr-only">Step {i + 1}: </span>
                  {s.title}
                </p>
                <StatusWord status={s.status} t={t} className="inline-flex md:hidden" />
                <p className="text-[15px] leading-normal text-ink-secondary">{s.body}</p>
              </div>
              <StatusWord status={s.status} t={t} className="hidden shrink-0 md:inline-flex" />
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-3 border-t border-hairline pt-5 md:flex-row md:flex-wrap md:items-center md:gap-[18px]">
          {/* A fresh server render: once consent is recorded this page sends the student on. */}
          <Button asChild size="primary" className="min-h-13 px-7 text-[16px]">
            <Link href="/onboarding/consent?checked=1" prefetch={false}>
              {t("consent.checkAgain")}
            </Link>
          </Button>
          <p role="status" className="text-[15px] text-ink-secondary">
            {t(checked ? "consent.checkedHint" : "consent.checkHint")}
          </p>
        </div>
      </section>

      <details className="group rounded-panel border border-hairline bg-white">
        <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-3 px-4 text-[16px] font-semibold text-ink md:px-6 [&::-webkit-details-marker]:hidden">
          {t("consent.wrongDobTitle")}
          <ChevronDown aria-hidden="true" size={18} className="shrink-0 text-ink-secondary group-open:rotate-180" />
        </summary>
        <p className="px-4 pb-[22px] text-[15px] leading-relaxed text-ink-secondary md:px-6">{t(academy ? "consent.wrongDobBody" : "consent.wrongDobBodyNoAcademy")}</p>
      </details>

      <PrivacyLine />
    </main>
  );
}

function StatusWord({ status, t, className }: { status: "done" | "waiting" | "next"; t: ReturnType<typeof translator>; className: string }) {
  if (status === "next") return <span className={cn("text-[14px] text-ink-secondary", className)}>{t("consent.statusNext")}</span>;
  return (
    <span className={cn("items-center gap-1.5 text-[14px] font-semibold", status === "done" ? "text-brand-accent" : "text-ink", className)}>
      <span aria-hidden="true" className={cn("size-2 rounded-full", status === "done" ? "bg-brand-accent" : "border-[1.5px] border-ink")} />
      {t(status === "done" ? "consent.statusDone" : "consent.statusWaiting")}
    </span>
  );
}

function PrivacyLine() {
  return (
    <p className="text-[15px] leading-normal text-ink-secondary">
      Read how we use your information in our{" "}
      <Link href="/privacy" className="text-brand-accent underline">
        privacy notice
      </Link>
      .
    </p>
  );
}
