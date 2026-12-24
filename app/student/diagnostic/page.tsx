import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DiagnosticComparison } from "@/components/diagnostic/diagnostic-comparison";
import { DiagnosticRunner } from "@/components/diagnostic/diagnostic-runner";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { getDiagnosticForm, getMyDiagnosticOverview } from "@/lib/server/diagnostic/service";
import { formatIstDay } from "@/lib/server/sessions/validation";
import type { DiagnosticFormItem } from "@/types/diagnostic";
import "@/styles/t123-practice.css";

export const metadata: Metadata = { title: "Diagnostic" };

/** What the form holds, counted from the real questions. */
function WhatsInIt({ items }: { items: DiagnosticFormItem[] }) {
  const choices = items.filter((i) => i.options).length;
  const written = items.length - choices;
  const lines = [
    choices > 0 && `${choices} quick ${choices === 1 ? "choice" : "choices"} on SSB knowledge and reasoning.`,
    written > 0 && `${written} short written ${written === 1 ? "answer" : "answers"} about you and real situations.`,
    "Then you see your results, AI-assisted feedback and your roadmap.",
  ].filter((l): l is string => typeof l === "string");
  return (
    <section aria-labelledby="diag-contents" className="hidden flex-col rounded-panel border border-hairline bg-white p-7 lg:flex">
      <h2 id="diag-contents" className="label-muted mb-2">
        What&apos;s in it
      </h2>
      <ol className="ruled flex flex-col">
        {lines.map((line, i) => (
          <li key={line} className="flex gap-3.5 py-3 text-[15px] leading-normal text-ink">
            <StepCircle n={i + 1} size="sm" />
            <span>{line}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

const NOTE = "Nothing is marked right or wrong while you answer. If you reload, your answers in this tab are kept.";

export default async function DiagnosticPage() {
  const now = new Date().toISOString();
  const [overview, form] = await Promise.all([getMyDiagnosticOverview(now), getDiagnosticForm()]);
  if (!overview.ok || !overview.data) return <RetryErrorState message={overview.error?.message ?? "We couldn't load the diagnostic. Please try again."} />;
  const { baseline, latest, nextAllowedAt } = overview.data;
  const latestId = latest?.id ?? baseline?.id;
  // The answers link is the screen's one filled button only while a retake isn't open yet.
  const answersLink = latestId ? (
    <Button asChild size="primary" variant={nextAllowedAt ? "default" : "outline"} className="mt-1 w-full no-underline sm:w-fit">
      <Link href={`/student/diagnostic/${latestId}`}>See latest answers and feedback</Link>
    </Button>
  ) : null;

  const runner =
    !form.ok || !form.data ? (
      <RetryErrorState message={form.error?.message ?? "We couldn't load the questions. Please try again."} />
    ) : (
      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
          <DiagnosticRunner items={form.data} />
          <p className="text-[14px] leading-normal text-ink-secondary lg:hidden">{NOTE}</p>
        </div>
        <aside className="flex flex-col gap-6">
          <WhatsInIt items={form.data} />
          <p className="hidden px-1 text-[14px] leading-relaxed text-ink-secondary lg:block">{NOTE}</p>
        </aside>
      </div>
    );

  if (!baseline) {
    return (
      <div className="flex flex-col gap-6 pb-10 sm:gap-8 lg:pt-4">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <p className="eyebrow">Step 2 of 2 · Getting started</p>
          <h1 className="text-[26px] leading-tight font-bold text-ink sm:text-[40px]">Your starting point</h1>
          <p className="text-[15px] leading-relaxed text-ink-secondary sm:text-[17px]">
            {form.ok && form.data ? `${form.data.length} short questions, about 15 minutes, no timer.` : "Short questions, about 15 minutes, no timer."} Skip anything you&apos;re unsure of. This sets where your plan begins; it is not a test you can fail.
          </p>
        </div>
        {nextAllowedAt ? <RetakeDate at={nextAllowedAt} /> : runner}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-7">
      <Link href="/student/me" className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline">
        ← Me
      </Link>
      <div className="flex max-w-3xl flex-col gap-2.5">
        <p className="eyebrow">Practice · Diagnostic</p>
        <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">Diagnostic</h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Retake it to see how far you&apos;ve come. Your first attempt stays as your starting point.</p>
      </div>
      <div className={nextAllowedAt ? "flex max-w-3xl flex-col gap-6" : "flex flex-col gap-6"}>
        <DiagnosticComparison overview={overview.data} action={answersLink} />
        {nextAllowedAt ? (
          <RetakeDate at={nextAllowedAt} />
        ) : (
          <section aria-labelledby="diag-retake" className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <p className="label-muted">Retake</p>
              <h2 id="diag-retake" className="text-[21px] font-bold text-ink sm:text-[24px]">
                Take it again
              </h2>
              <p className="text-[15px] text-ink-secondary">The same kind of questions, no timer. Your first attempt stays as your starting point.</p>
            </div>
            {runner}
          </section>
        )}
      </div>
    </div>
  );
}

function RetakeDate({ at }: { at: string }) {
  return (
    <section aria-labelledby="diag-next" className="flex items-start gap-3.5 rounded-panel border border-hairline bg-white px-4 py-5 sm:px-6">
      <CalendarClock aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-ink-secondary" />
      <div className="flex flex-col gap-1">
        <h2 id="diag-next" className="text-[17px] font-bold text-ink">
          Next retake: {formatIstDay(at)}
        </h2>
        <p className="text-[14px] leading-normal text-ink-secondary">You can take it once a week. Keep practising until then.</p>
      </div>
    </section>
  );
}
