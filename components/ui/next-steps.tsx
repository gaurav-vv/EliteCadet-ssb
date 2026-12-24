import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";

export interface NextStep {
  title: string;
  why: string;
  href: string;
  /** Button text; defaults to "Start step 1" for the first step and "Open" for the rest. */
  action?: string;
  /** Step 1's small label; defaults to "Step 1 · Do this first" (e.g. "Do this first · Practise"). */
  label?: string;
}

// "1 → 2 → 3": what to do next, in order, as a numbered manual list (AGENTS.md
// §7.0, Field Manual refinement). The first step is the one "do this first"
// card with the screen's single filled button; later steps sit on ruled rows.
export function NextSteps({ steps, doneText }: { steps: NextStep[]; doneText: string }) {
  if (steps.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-card border border-hairline bg-white px-5 py-4 text-sm text-ink">
        <CheckCircle2 aria-hidden="true" size={20} className="text-brand-accent" />
        {doneText}
      </div>
    );
  }
  return (
    <ol className="flex flex-col">
      {steps.map((s, i) =>
        i === 0 ? (
          <li key={s.href} className="do-first flex gap-4 p-5 sm:gap-5 sm:p-6">
            <StepCircle n={1} tone="first" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <p className="eyebrow" data-tone="warm">{s.label ?? "Step 1 · Do this first"}</p>
              <p className="text-[18px] font-semibold text-ink">{s.title}</p>
              <p className="text-[15px] text-ink-secondary">{s.why}</p>
              <Button asChild size="primary" className="mt-2 w-fit no-underline">
                <Link href={s.href}>
                  {s.action ?? "Start step 1"}
                  <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </Button>
            </div>
          </li>
        ) : (
          <li key={s.href} className={i >= 2 ? "border-t border-(--rule)" : undefined}>
            <div className="flex flex-col gap-3 px-1 py-5 sm:flex-row sm:items-start sm:gap-5 sm:px-6">
              <div className="flex min-w-0 flex-1 gap-4 sm:gap-5">
                <StepCircle n={i + 1} />
                <div className="flex min-w-0 flex-col gap-1.5">
                  <p className="label-muted">Step {i + 1}</p>
                  <p className="text-[17px] font-semibold text-ink">{s.title}</p>
                  <p className="text-[15px] text-ink-secondary">{s.why}</p>
                </div>
              </div>
              <Button asChild size="primary" variant="outline" className="ml-13 w-fit shrink-0 no-underline sm:ml-0">
                <Link href={s.href}>{s.action ?? "Open"}</Link>
              </Button>
            </div>
          </li>
        ),
      )}
    </ol>
  );
}
