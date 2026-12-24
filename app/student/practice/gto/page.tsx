import type { Metadata } from "next";
import { ChevronDown, Dumbbell, Info } from "lucide-react";
import { OutlineLink, PageIntro, PrimaryLink, SectionHead } from "@/components/gto-interview/page-parts";
import { StepCircle } from "@/components/ui/step-circle";
import { GTO_ACTIVITIES } from "@/lib/practice/gto";

export const metadata: Metadata = { title: "GTO preparation" };

function PhysicalTag() {
  return (
    <span className="mt-1.5 flex items-center gap-1.5 text-[13px] font-normal text-ink-secondary">
      <Dumbbell aria-hidden="true" size={14} />
      Physical task
    </span>
  );
}

// FR-GTO-02 (hard rule): every GTO task says plainly what can be prepared
// here and what still needs physical, in-person practice.
export default function GtoPage() {
  const onScreen = GTO_ACTIVITIES.filter((a) => a.practiceHref);
  const outdoor = GTO_ACTIVITIES.filter((a) => a.physicalTask);
  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-8">
      <PageIntro back={{ href: "/student/practice/day-3", label: "Day 3 · GTO" }} eyebrow="Step 2 · Practise · Day 3" title="GTO preparation" intro="What you can prepare here, and what you can only practise with real people outdoors." />

      <div role="note" className="gi-note flex items-start gap-3 p-4 sm:gap-4 sm:px-6 sm:py-5">
        <Info aria-hidden="true" size={22} className="mt-px shrink-0 text-ink" />
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          <strong className="font-semibold text-ink">Screen practice is not a substitute for the outdoor tasks.</strong> It helps you plan, prioritise and communicate. Obstacles, carrying and working with a team must be practised physically.
        </p>
      </div>

      <section aria-labelledby="gto-here" className="flex flex-col gap-4 sm:gap-5">
        <SectionHead id="gto-here" label={`Practise here · ${onScreen.length} tasks`} title="Plan and speak on screen" intro="Written and timed practice, each followed by AI-assisted feedback." />
        <ol className="grid gap-3.5 md:grid-cols-3 md:gap-6">
          {onScreen.map((a, i) => (
            <li key={a.id} className="flex flex-col gap-3 rounded-card border border-hairline bg-white px-4 py-[18px] sm:gap-3.5 sm:p-6">
              <div className="flex items-center gap-3">
                <StepCircle n={i + 1} size="sm" />
                <h3 className="text-[18px] font-semibold text-ink">{a.title}</h3>
              </div>
              <p className="text-[15px] leading-normal text-ink-secondary">{a.what}</p>
              <div className="flex flex-col gap-1 border-t border-(--rule) pt-3">
                <span className="eyebrow text-[11px]!">Here</span>
                <span className="text-[14px] leading-normal text-ink">{a.digital}</span>
              </div>
              <div className="flex flex-1 flex-col gap-1 border-t border-(--rule) pt-3">
                <span className="label-muted">Needs real people</span>
                <span className="text-[14px] leading-normal text-ink">{a.physical}</span>
              </div>
              {i === 0 ? (
                <PrimaryLink href={a.practiceHref!} className="w-full md:w-fit">
                  Start practice<span className="sr-only">: {a.title}</span>
                </PrimaryLink>
              ) : (
                <OutlineLink href={a.practiceHref!} className="w-full md:w-fit">
                  Start practice<span className="sr-only">: {a.title}</span>
                </OutlineLink>
              )}
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="gto-outdoor" className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:gap-5 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">Outdoor tasks · {outdoor.length}</p>
          <h2 id="gto-outdoor" className="text-[20px] font-bold text-ink sm:text-[24px]">
            Read here, practise outdoors
          </h2>
          <p className="text-[14px] leading-normal text-ink-secondary sm:text-[15px]">
            <span className="md:hidden">Physical tasks. Tap one to see what you can prepare.</span>
            <span className="hidden md:inline">These are physical tasks. Learn the rules here; train them with a real team.</span>
          </p>
        </div>

        {/* Desktop: one table, so the four facts line up task by task. */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full border-collapse text-left text-[15px]">
            <thead>
              <tr className="label-muted">
                <th scope="col" className="w-[22%] border-b border-ink pr-4 pb-2.5 text-left font-medium">
                  Task
                </th>
                <th scope="col" className="w-[24%] border-b border-ink pr-4 pb-2.5 text-left font-medium">
                  What happens
                </th>
                <th scope="col" className="w-[22%] border-b border-ink pr-4 pb-2.5 text-left font-medium">
                  Prepare here
                </th>
                <th scope="col" className="border-b border-ink pb-2.5 text-left font-medium">
                  Needs outdoor practice
                </th>
              </tr>
            </thead>
            <tbody>
              {outdoor.map((a, i) => {
                const last = i === outdoor.length - 1;
                const cell = last ? "pt-4 pb-1" : "border-b border-(--rule) py-4";
                return (
                  <tr key={a.id} className="align-top">
                    <th scope="row" className={`${cell} pr-4 text-left`}>
                      <span className="block font-semibold text-ink">{a.title}</span>
                      <PhysicalTag />
                    </th>
                    <td className={`${cell} pr-4 leading-normal text-ink-secondary`}>{a.what}</td>
                    <td className={`${cell} pr-4 leading-normal text-ink`}>{a.digital}</td>
                    <td className={`${cell} leading-normal text-ink`}>{a.physical}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Phone: one row per task; open it to read what to prepare. */}
        <ul className="flex flex-col md:hidden">
          {outdoor.map((a) => (
            <li key={a.id} className="border-t border-(--rule)">
              <details className="gi-details">
                <summary className="flex min-h-15 items-center gap-3 py-2 text-ink">
                  <span className="flex flex-1 flex-col gap-0.5">
                    <span className="text-[16px] font-semibold">{a.title}</span>
                    <span className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
                      <Dumbbell aria-hidden="true" size={14} />
                      Physical task
                    </span>
                  </span>
                  <ChevronDown aria-hidden="true" size={18} className="gi-chevron text-ink-secondary" />
                </summary>
                <div className="flex flex-col gap-2 pb-4 text-[14px] leading-normal">
                  <span className="text-ink-secondary">{a.what}</span>
                  <span className="text-ink">
                    <span className="eyebrow text-[11px]!">Here · </span>
                    {a.digital}
                  </span>
                  <span className="text-ink">
                    <span className="label-muted">Outdoors · </span>
                    {a.physical}
                  </span>
                </div>
              </details>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
