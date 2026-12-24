import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BankPracticeRunner } from "@/components/practice/bank-practice-runner";
import { JourneyFinalSummary } from "@/components/practice/journey-final-summary";
import { SsbBankTestSession } from "@/components/practice/ssb-bank-test-session";
import { SelfAssessmentChecklist } from "@/components/student/self-assessment-checklist";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { getSessionUser } from "@/lib/auth/session";
import { ITEM_NOUN, nextStep, partOf } from "@/lib/practice/day-parts";
import { getDay, getModuleDetail, isDayId } from "@/lib/practice/journey";
import { getMyJourneyProgress } from "@/lib/server/practice/journey-progress";
import { getBank, getMyAnswers } from "@/lib/server/practice/service";
import type { GuidedPracticeItem, McqItem } from "@/types/ssb-journey";
import "@/styles/t123-practice.css";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ day: string; module: string }>;
}): Promise<Metadata> {
  const { day, module: moduleId } = await params;
  return { title: (isDayId(day) && getModuleDetail(day, moduleId)?.title) || "Practice" };
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline">
      ← {label}
    </Link>
  );
}

function Header({ eyebrow, title, intro, context }: { eyebrow: string; title: string; intro?: string; context?: string }) {
  return (
    <div className="flex max-w-3xl flex-col gap-2.5">
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="text-[26px] leading-tight font-bold text-ink sm:text-[36px]">{title}</h1>
      {intro && <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">{intro}</p>}
      {context && <p className="text-[15px] leading-relaxed text-ink-secondary">{context}</p>}
    </div>
  );
}

function NextLink({ next }: { next: { href: string; label: string } }) {
  return (
    <div className="flex border-t border-hairline pt-5">
      <Button asChild size="primary" className="w-full no-underline sm:w-fit">
        <Link href={next.href}>
          {next.label}
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </Button>
    </div>
  );
}

export default async function SsbModulePage({
  params,
}: {
  params: Promise<{ day: string; module: string }>;
}) {
  const { day, module: moduleId } = await params;
  const dayMeta = getDay(day);
  const mod = isDayId(day) ? getModuleDetail(day, moduleId) : undefined;
  if (!dayMeta || !mod) notFound();
  const dayId = dayMeta.id;
  // Modules with an `href` (e.g. Day 2's Test cards, Day 4's Personal
  // Interview) are only ever linked to directly from the day page — this
  // route still resolves for them so a bookmarked/typed URL redirects to the
  // real page instead of rendering an empty test with no content.
  if (mod.href) redirect(mod.href);

  const backHref = `/student/practice/${dayId}`;
  const backLabel = `Day ${dayMeta.dayNumber}`;
  const part = partOf(dayId, mod.id);
  const partLabel = part ? `Day ${dayMeta.dayNumber} · Part ${part.n} of ${part.of}` : `Day ${dayMeta.dayNumber}`;
  const eyebrow = `Step 2 · Practise · ${partLabel}`;
  const next = nextStep(dayId, mod.id);

  if (mod.kind === "reading" && mod.reading) {
    return (
      <div className="flex max-w-3xl flex-col gap-6 pb-10">
        <BackLink href={backHref} label={backLabel} />
        <Header eyebrow={eyebrow} title={mod.title} intro={mod.description} />
        <article className="flex flex-col rounded-panel border border-hairline bg-white px-5 py-6 sm:px-8 sm:py-8">
          <p className="text-[16px] leading-relaxed text-ink">{mod.reading.body}</p>
          {mod.reading.articles?.map((article) => (
            <section key={article.title} className="mt-6 flex flex-col gap-2 border-t border-(--rule) pt-6">
              <h2 className="text-[20px] font-bold text-ink">{article.title}</h2>
              <p className="text-[15px] leading-relaxed text-ink-secondary">{article.body}</p>
            </section>
          ))}
        </article>
        <NextLink next={next} />
      </div>
    );
  }

  if (mod.kind === "info" && mod.info) {
    return (
      <div className="flex max-w-3xl flex-col gap-6 pb-10">
        <BackLink href={backHref} label={backLabel} />
        <Header eyebrow={eyebrow} title={mod.title} intro={mod.description} />
        <section aria-labelledby="info-overview" className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-5 py-6 sm:px-8 sm:py-8">
          {mod.info.durationLabel && <p className="label-muted">{mod.info.durationLabel}</p>}
          <h2 id="info-overview" className="text-[20px] font-bold text-ink sm:text-[22px]">
            How it works
          </h2>
          <p className="text-[16px] leading-relaxed text-ink">{mod.info.overview}</p>
        </section>
        <section aria-labelledby="info-tips" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-5 py-6 sm:px-8 sm:py-8">
          <p className="label-muted">Tips</p>
          <h2 id="info-tips" className="text-[20px] font-bold text-ink sm:text-[22px]">
            What assessors look for
          </h2>
          <ol className="ruled flex flex-col">
            {mod.info.tips.map((tip, i) => (
              <li key={tip} className="flex gap-4 py-3.5 text-[15px] leading-relaxed text-ink">
                <StepCircle n={i + 1} size="sm" />
                <span>{tip}</span>
              </li>
            ))}
          </ol>
        </section>
        <NextLink next={next} />
      </div>
    );
  }

  if (mod.kind === "bank" && mod.bank) {
    const forTest = mod.bank.mode === "test";
    const [bank, answers, user] = await Promise.all([getBank(mod.bank.slug, { forTest }), forTest ? null : getMyAnswers(mod.bank.slug), forTest ? getSessionUser() : null]);
    if (!bank.ok && bank.error?.code === "not_found") notFound();
    if (!bank.ok || !bank.data || (answers && (!answers.ok || !answers.data))) {
      return (
        <div className="flex flex-col gap-4 pb-10">
          <BackLink href={backHref} label={backLabel} />
          <RetryErrorState message={bank.error?.message ?? answers?.error?.message ?? "We couldn't load these questions. Please try again."} />
        </div>
      );
    }
    const isMcq = bank.data.kind === "mcq";
    const mcqItems = isMcq ? (bank.data.items as McqItem[]) : undefined;
    const responseItems = isMcq ? undefined : (bank.data.items as GuidedPracticeItem[]);

    if (!forTest) {
      return (
        <BankPracticeRunner
          slug={mod.bank.slug}
          backHref={backHref}
          backLabel={backLabel}
          eyebrow={eyebrow}
          partLabel={partLabel}
          title={mod.title}
          description={mod.description}
          itemNoun={ITEM_NOUN[mod.bank.slug] ?? "question"}
          next={next}
          context={mod.context}
          mcqItems={mcqItems}
          responseItems={responseItems}
          initialAnswers={answers?.data ?? {}}
          selfReview={mod.selfReview}
        />
      );
    }
    return (
      <SsbBankTestSession
        slug={mod.bank.slug}
        title={mod.title}
        description={mod.description}
        context={mod.context}
        backHref={backHref}
        backLabel={backLabel}
        itemKind={mod.bank.itemKind}
        mcqItems={mcqItems}
        responseItems={responseItems}
        carouselTiming={mod.carouselTiming}
        ownerId={user?.id}
      />
    );
  }

  if (mod.kind === "checklist") {
    return (
      <div className="flex max-w-3xl flex-col gap-6 pb-10">
        <BackLink href={backHref} label={backLabel} />
        <Header eyebrow={eyebrow} title={mod.title} intro={mod.description} context={mod.context} />
        <SelfAssessmentChecklist />
      </div>
    );
  }

  if (mod.kind === "summary") {
    const progress = await getMyJourneyProgress();
    return (
      <div className="flex max-w-3xl flex-col gap-6 pb-10">
        <BackLink href={backHref} label={backLabel} />
        <Header eyebrow={eyebrow} title={mod.title} intro={mod.description} context={mod.context} />
        {progress.ok && progress.data ? (
          <JourneyFinalSummary overall={progress.data.overall} days={progress.data.days} />
        ) : (
          <RetryErrorState message={progress.error?.message ?? "We couldn't load your progress. Please try again."} />
        )}
      </div>
    );
  }

  notFound();
}
