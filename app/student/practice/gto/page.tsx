import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, Dumbbell, Laptop } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { GTO_ACTIVITIES } from "@/lib/practice/gto";

export const metadata: Metadata = { title: "GTO preparation" };

// FR-GTO-02 (hard rule): every GTO task says plainly what can be prepared
// here and what still needs physical, in-person practice.
export default function GtoPage() {
  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/student/practice/day-3" className="text-xs text-brand-accent hover:underline">
        ← Day 3 — GTO
      </Link>
      <PageHeader eyebrow="Practice · Day 3" title="GTO preparation" subtitle="What you can prepare here, and what you can only practise with real people outdoors." />
      <p className="rounded-control border border-hairline bg-white px-4 py-3 text-[13px] text-ink-secondary">
        <strong className="text-ink">Digital practice is not a substitute for the outdoor tasks.</strong> It helps you plan, prioritise and communicate. Obstacles, carrying and working with a team must be practised physically.
      </p>
      <ul className="grid gap-4 md:grid-cols-2">
        {GTO_ACTIVITIES.map((a) => (
          <li key={a.id} className="glass-regular flex flex-col gap-3 rounded-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold text-ink">{a.title}</h2>
              <span className="inline-flex items-center gap-1.5 rounded-pill border border-hairline px-2.5 py-1 text-[12px] font-medium text-ink">
                {a.physicalTask ? <Dumbbell aria-hidden="true" size={14} /> : a.practiceHref ? <Laptop aria-hidden="true" size={14} /> : <BookOpen aria-hidden="true" size={14} />}
                {a.physicalTask ? "Physical task" : a.practiceHref ? "Practise here" : "Read and prepare"}
              </span>
            </div>
            <p className="text-[13px] text-ink-secondary">{a.what}</p>
            <p className="text-[13px] text-ink">
              <span className="font-medium">Here: </span>
              {a.digital}
            </p>
            <p className="text-[13px] text-ink">
              <span className="font-medium">Needs real practice: </span>
              {a.physical}
            </p>
            {a.practiceHref && (
              <Link href={a.practiceHref} className="inline-flex min-h-11 w-fit items-center text-sm text-brand-accent hover:underline">
                Start practice
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
