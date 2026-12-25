// A numbered circle, the Field Manual's list marker (AGENTS.md §7.0, T123). "first" is the one
// "do this first" step on a screen, "done" a finished one, "here" the current one on a track and
// "muted" one not reached yet. The number is decoration: the row's own text says which step it is.
export type StepCircleTone = "default" | "first" | "done" | "here" | "muted";

export function StepCircle({ children, tone = "default", size = "md" }: { children: React.ReactNode; tone?: StepCircleTone; size?: "sm" | "md" | "lg" }) {
  return (
    <span aria-hidden="true" className="step-circle" data-tone={tone === "default" ? undefined : tone} data-size={size === "md" ? undefined : size}>
      {children}
    </span>
  );
}
