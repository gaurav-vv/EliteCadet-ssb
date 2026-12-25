import { cn } from "cn";

// "Step N of M" for any multi-part task (AGENTS.md §7.0): the label says
// where you are, the bar shows how far, and finished steps are filled.
export function StepIndicator({ current, steps, className }: { current: number; steps: string[]; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <p className="eyebrow" aria-live="polite">
        Step {current} of {steps.length} · {steps[current - 1]}
      </p>
      <ol className="flex gap-1.5" aria-label="Steps">
        {steps.map((label, i) => (
          <li key={label} className="flex-1">
            <span aria-hidden="true" className={cn("block h-1.5 rounded-full", i < current ? "bg-brand-accent" : "bg-hairline")} />
            <span className="sr-only">
              {label}
              {i + 1 < current ? " (done)" : i + 1 === current ? " (current)" : ""}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
