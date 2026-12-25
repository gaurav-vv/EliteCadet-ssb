import Image from "next/image";
import { Check } from "lucide-react";
import mentorsPhoto from "@/public/images/landing/mentors.jpg";
import { ProgressRing } from "@/components/charts/progress-ring";

const points = ["Pick up exactly where you stopped", "See your next step and your progress", "Mentors and sessions in one place"];

// The log-in page's left column. The "Do this first" card is an example, labelled as one: it is not
// the visitor's data (AGENTS.md §8).
export function LoginAside() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="eyebrow">Welcome back</p>
        <h1 className="mt-3 text-[1.9rem] font-bold leading-[1.15] tracking-[-0.02em] text-ink sm:text-4xl lg:text-[2.6rem]">Pick up where you left off</h1>
        <p className="mt-3 max-w-[32rem] text-base leading-relaxed text-ink-secondary sm:text-lg">Log in to see today&apos;s step, your sessions and your progress.</p>
      </div>
      <div>
        <p className="label-muted mb-2.5 text-[10px]">Example · what you see after logging in</p>
        <div className="do-first flex items-center gap-4 p-4">
          <ProgressRing pct={40} size={64} stroke={8} tone="warm" label="12 of 30 questions answered">
            <span className="text-sm">12</span>
          </ProgressRing>
          <div>
            <p className="label-warm">1 · Do this first</p>
            <p className="mt-1 font-serif text-[1.0625rem] font-bold leading-snug text-ink">Continue Day 2: Word Association</p>
            <p className="mt-1 text-[13px] text-ink-secondary">Your next step is waiting for you</p>
          </div>
        </div>
      </div>
      <ul className="flex flex-col gap-1.5">
        {points.map((p) => (
          <li key={p} className="flex items-center gap-2.5 text-[0.96875rem] text-ink">
            <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-accent text-white">
              <Check className="size-3" strokeWidth={3} />
            </span>
            {p}
          </li>
        ))}
      </ul>
      <Image src={mentorsPhoto} alt="A mentor explaining a point during an online session" sizes="(min-width: 1024px) 540px, 100vw" className="h-[150px] w-full rounded-xl object-cover sm:h-[190px]" />
    </div>
  );
}
