import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronDown, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { actionLabel, inWords, itemNoun, kindLabel, moduleHref, plural } from "@/lib/practice/day-parts";
import { getDay, getModulesForDay, isDayId, SSB_DAYS } from "@/lib/practice/journey";
import { buildJourneyProgress, practiceSlugs } from "@/lib/server/practice/journey-progress";
import { getMyBankProgress } from "@/lib/server/practice/service";
import type { BankProgress } from "@/types/practice";
import "@/styles/t123-practice.css";

export function generateStaticParams() {
  return SSB_DAYS.map((day) => ({ day: day.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ day: string }> }): Promise<Metadata> {
  const { day } = await params;
  const dayMeta = getDay(day);
  return { title: dayMeta ? `Day ${dayMeta.dayNumber}` : "Practice" };
}

const pct = (p: BankProgress) => (p.total > 0 ? Math.round((p.done / p.total) * 100) : 0);

function ProgressLine({ progress, noun }: { progress: BankProgress; noun: string }) {
  const text = progress.done >= progress.total ? `All ${plural(progress.total, noun)} done` : progress.done === 0 ? `0 of ${progress.total} · Not started` : `${progress.done} of ${progress.total} done`;
  return (
    <span className="flex items-center gap-3">
      <span aria-hidden="true" className="fm-track block max-w-[300px] flex-1">
        <span className="fm-track-fill block" style={{ width: `${pct(progress)}%` }} />
      </span>
      <span className="text-[14px] whitespace-nowrap text-ink-secondary">{text}</span>
    </span>
  );
}

// One SSB day as a numbered manual (T123): its parts in order, the first
// unfinished self-paced practice highlighted as the one thing to do next.
export default async function SsbDayPage({ params }: { params: Promise<{ day: string }> }) {
  const { day } = await params;
  const dayMeta = getDay(day);
  if (!dayMeta || !isDayId(day)) notFound();
  const modules = getModulesForDay(day);
  // One read for this day's banks and the five days' totals. A failed read
  // hides the counts rather than showing a wrong number.
  const slugs = [...new Set([...modules.flatMap((m) => (m.bank ? [m.bank.slug] : [])), ...practiceSlugs()])];
  const progress = await getMyBankProgress(slugs);
  const bySlug = progress.ok ? progress.data : undefined;
  const journey = bySlug ? buildJourneyProgress(bySlug) : undefined;
  const progressOf = (slug?: string) => (slug && bySlug?.[slug] && bySlug[slug].total > 0 ? bySlug[slug] : undefined);

  // Up next: the first self-paced practice on this day that isn't finished.
  const upNext = modules.findIndex((m) => {
    const p = m.bank?.mode === "practice" ? progressOf(m.bank.slug) : undefined;
    return p !== undefined && p.done < p.total;
  });
  const nextDay = SSB_DAYS.find((d) => d.dayNumber === dayMeta.dayNumber + 1);
  const dayStatus = (dayId: string) => {
    const d = journey?.days.find((x) => x.dayId === dayId);
    if (!d || d.total === 0) return null;
    return d.done === 0 ? { long: "Not started", short: "New" } : { long: `${pct(d)}%`, short: `${pct(d)}%` };
  };

  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-7">
      <Link href="/student/practice" className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline">
        ← Practice centre
      </Link>
      <div className="flex max-w-3xl flex-col gap-2.5">
        <p className="eyebrow">Step 2 · Practise · Day {dayMeta.dayNumber} of 5</p>
        <h1 className="text-[26px] leading-tight font-bold text-ink sm:text-[40px]">
          Day {dayMeta.dayNumber} · {dayMeta.title}
        </h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          {dayMeta.description} Work through the {inWords(modules.length)} parts below in order.
        </p>
      </div>

      <nav aria-label="SSB days" className="grid grid-cols-5 gap-1.5 lg:hidden">
        {SSB_DAYS.map((d) => {
          const s = dayStatus(d.id);
          return (
            <Link
              key={d.id}
              href={`/student/practice/${d.id}`}
              aria-current={d.id === day ? "page" : undefined}
              className="fm-day-chip flex min-h-13 flex-col items-center justify-center rounded-button text-[14px] text-ink no-underline"
            >
              Day {d.dayNumber}
              {s && <span className="text-[12px] font-normal text-ink-secondary">{s.short}</span>}
            </Link>
          );
        })}
      </nav>

      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <section aria-labelledby="day-parts" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-4 sm:p-8 lg:col-span-2">
          <div className="flex flex-col gap-1.5">
            <p className="label-muted">
              Day {dayMeta.dayNumber} · {plural(modules.length, "part")}
            </p>
            <h2 id="day-parts" className="text-[21px] font-bold text-ink sm:text-[24px]">
              What to practise
            </h2>
          </div>
          <ol className="flex flex-col">
            {modules.map((m, i) => {
              const p = progressOf(m.bank?.slug);
              const isPractice = m.bank?.mode === "practice";
              const noun = itemNoun(m);
              if (i === upNext && p) {
                const left = p.total - p.done;
                return (
                  <li key={m.id} className="do-first my-2.5 flex gap-4 px-4 py-5 sm:my-3 sm:gap-5 sm:px-5 sm:py-6">
                    <StepCircle n={i + 1} tone="first" />
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <p className="eyebrow" data-tone="warm">Up next · {kindLabel(m, p)}</p>
                      <p className="text-[18px] font-semibold text-ink sm:text-[19px]">{m.title}</p>
                      <p className="text-[15px] text-ink-secondary">
                        {m.description} {left === 1 ? `One ${noun} left.` : `${inWords(left).replace(/^./, (c) => c.toUpperCase())} ${noun}s left.`}
                      </p>
                      <ProgressLine progress={p} noun={noun} />
                      <Button asChild size="primary" className="mt-1 w-full no-underline sm:w-fit">
                        <Link href={moduleHref(m)}>
                          {p.done > 0 ? "Continue" : "Start"}
                          <ArrowRight aria-hidden="true" size={16} />
                        </Link>
                      </Button>
                    </div>
                  </li>
                );
              }
              const ruled = i > 0 && i - 1 !== upNext;
              const finished = isPractice && p !== undefined && p.done >= p.total;
              return (
                <li key={m.id} className={ruled ? "border-t border-(--rule)" : undefined}>
                  <Link href={moduleHref(m)} className="group flex gap-4 px-0.5 py-4 text-ink no-underline sm:gap-5 sm:px-1 sm:py-5">
                    <StepCircle n={i + 1} tone={finished ? "done" : "default"} />
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <span className="label-muted">{kindLabel(m, p)}</span>
                      <span className="text-[17px] font-semibold text-ink group-hover:underline sm:text-[18px]">{m.title}</span>
                      <span className="text-[14px] leading-snug text-ink-secondary sm:text-[15px]">{m.description}</span>
                      {isPractice && p && <ProgressLine progress={p} noun={noun} />}
                    </span>
                    <span className="hidden min-h-11 shrink-0 items-center self-start rounded-button border border-brand-accent px-[18px] text-[15px] font-semibold text-brand-accent group-hover:bg-(--tint-selected) sm:inline-flex">
                      {actionLabel(m, p)}
                    </span>
                    <ChevronRight aria-hidden="true" size={18} className="shrink-0 self-center text-ink-secondary sm:hidden" />
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>

        <details className="group rounded-panel border border-hairline bg-white lg:hidden">
          <summary className="flex min-h-14 cursor-pointer list-none items-center [&::-webkit-details-marker]:hidden justify-between px-4 text-[16px] font-semibold text-ink">
            What happens on Day {dayMeta.dayNumber}
            <ChevronDown aria-hidden="true" size={18} className="transition-transform group-open:rotate-180" />
          </summary>
          <p className="px-4 pb-5 text-[15px] leading-relaxed text-ink-secondary">{dayMeta.longDescription}</p>
        </details>

        <aside className="hidden flex-col gap-8 lg:flex">
          <section aria-labelledby="day-about" className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white p-7">
            <p className="label-muted">On the day</p>
            <h2 id="day-about" className="text-[20px] leading-snug font-bold text-ink">
              What happens on Day {dayMeta.dayNumber}
            </h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary">{dayMeta.longDescription}</p>
          </section>
          <nav aria-labelledby="day-list" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white p-7">
            <h2 id="day-list" className="label-muted mb-2">
              The five SSB days
            </h2>
            <ol className="ruled flex flex-col">
              {SSB_DAYS.map((d) => {
                const s = dayStatus(d.id);
                return (
                  <li key={d.id}>
                    <Link
                      href={`/student/practice/${d.id}`}
                      aria-current={d.id === day ? "page" : undefined}
                      className="fm-day-link flex min-h-12 items-center justify-between gap-3 rounded-button px-3 text-[15px] text-ink no-underline hover:underline"
                    >
                      <span>
                        Day {d.dayNumber} · {d.title}
                      </span>
                      {s && <span className="shrink-0 text-ink-secondary">{s.long}</span>}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </nav>
        </aside>
      </div>

      <div className="flex justify-end border-t border-hairline pt-5">
        <Link href={nextDay ? `/student/practice/${nextDay.id}` : "/student/practice"} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          {nextDay ? `Day ${nextDay.dayNumber} · ${nextDay.title}` : "Back to the Practice centre"}
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </div>
    </div>
  );
}
