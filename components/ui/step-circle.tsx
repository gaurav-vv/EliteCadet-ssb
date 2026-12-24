// A numbered step circle, the Field Manual's list marker (AGENTS.md §7.0, T123).
// "first" is the one "do this first" step on a screen; "done" a finished step.
// The number is decorative: the step's text must say which step it is.
export function StepCircle({ n, tone = "default", size = "md" }: { n: number | string; tone?: "default" | "first" | "done" | "muted"; size?: "md" | "sm" }) {
  return (
    <span aria-hidden="true" className="step-circle" data-tone={tone === "default" ? undefined : tone} data-size={size === "sm" ? "sm" : undefined}>
      {n}
    </span>
  );
}
