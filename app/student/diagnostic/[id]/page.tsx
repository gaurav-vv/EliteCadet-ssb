import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronDown } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { Button } from "@/components/ui/button";
import { getMyDiagnostic } from "@/lib/server/diagnostic/service";
import { formatIstDay } from "@/lib/server/sessions/validation";
import type { DiagnosticView } from "@/types/diagnostic";
import "@/styles/t123-practice.css";

export const metadata: Metadata = { title: "Diagnostic result" };

// Shown above the feedback on phones and beside it on wide screens (one of the two is hidden).
function Scores({ d, id, className }: { d: DiagnosticView; id: string; className: string }) {
  return (
    <section aria-labelledby={id} className={`flex-col rounded-panel border border-hairline bg-white px-4 py-4 sm:p-7 ${className}`}>
      <h2 id={id} className="label-muted mb-1.5">
        Multiple choice
      </h2>
      <dl className="ruled flex flex-col">
        {([["SSB knowledge", d.knowledge], ["Reasoning", d.reasoning]] as const).map(([label, s]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 py-3">
            <dt className="text-[15px] text-ink-secondary">{label}</dt>
            <dd className="font-[family-name:var(--font-serif)] text-[22px] font-bold text-ink sm:text-[24px]">
              {s.correct} of {s.total}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-[13px] leading-normal text-ink-secondary">A starting point, not a grade. Retake once a week to compare.</p>
    </section>
  );
}

export default async function DiagnosticResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getMyDiagnostic(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) return <RetryErrorState message={result.error?.message ?? "We couldn't load this diagnostic. Please try again."} />;
  const d = result.data;
  const total = d.multipleChoice.length + d.written.length;
  const pending = d.feedback.status === "pending";

  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-7">
      <Link href="/student/diagnostic" className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline">
        ← Diagnostic
      </Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <p className="eyebrow">Practice · Results · Taken {formatIstDay(d.submittedAt)}</p>
          <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">{d.kind === "baseline" ? "Your starting point" : "Re-assessment"}</h1>
          <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            {d.kind === "baseline" ? "Where your plan begins. Your roadmap is built from this." : "A fresh look at the same areas. Your first attempt stays as your starting point."}
          </p>
        </div>
        <Button asChild size="primary" className="w-full shrink-0 no-underline sm:w-fit">
          <Link href="/student/roadmap">
            See your roadmap
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </Button>
      </div>

      <Scores d={d} id="diag-scores-top" className="flex lg:hidden" />

      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-2">
          <PendingRefresh active={pending} />
          <AiFeedbackView state={d.feedback} part="Written part" title="What to work on first" />
          {pending && (
            <section aria-labelledby="diag-wait" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
              <p className="label-muted">While you wait</p>
              <h2 id="diag-wait" className="text-[20px] font-bold text-ink">
                No need to wait on this page
              </h2>
              <p className="text-[15px] leading-relaxed text-ink-secondary">Open your roadmap or keep practising. The feedback appears here when it&apos;s done.</p>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-6">
          <Scores d={d} id="diag-scores-side" className="hidden lg:flex" />
          <details className="group rounded-panel border border-hairline bg-white">
            <summary className="flex min-h-14 cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden justify-between gap-3 px-4 text-[16px] font-semibold text-ink sm:px-5">
              Your answers · {total}
              <ChevronDown aria-hidden="true" size={18} className="transition-transform group-open:rotate-180" />
            </summary>
            <ol className="flex flex-col px-4 pb-4 sm:px-5">
              {d.multipleChoice.map((m, i) => (
                <li key={`m${i}`} className="flex flex-col gap-0.5 border-t border-(--rule) py-2.5">
                  <span className="text-[13px] leading-snug text-ink-secondary">{m.prompt}</span>
                  <span className="text-[14px] font-semibold text-ink">{!m.answered ? "Skipped" : m.correct ? "Correct" : "Not correct"}</span>
                </li>
              ))}
              {d.written.map((w, i) => (
                <li key={`w${i}`} className="flex flex-col gap-0.5 border-t border-(--rule) py-2.5">
                  <span className="text-[13px] leading-snug text-ink-secondary">{w.prompt}</span>
                  <span className={w.response.trim() ? "text-[14px] leading-snug whitespace-pre-wrap text-ink" : "text-[14px] font-semibold text-ink"}>{w.response.trim() || "Skipped"}</span>
                </li>
              ))}
            </ol>
          </details>
        </aside>
      </div>
    </div>
  );
}
