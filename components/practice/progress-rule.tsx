import { cn } from "cn";

// A thin Field Manual progress line (T123): a ruled track with a green fill, and the
// value always written next to it or nearby, never shown by the bar alone (AGENTS.md §7.10).
// Used by Home's coverage block and the practice centre.
export function ProgressRule({ value, label, size = "md", className }: { value: number; label: string; size?: "md" | "sm"; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      className={cn("w-full overflow-hidden rounded-pill bg-(--rule)", size === "sm" ? "h-1.5" : "h-2", className)}
    >
      <div className="h-full rounded-pill bg-brand-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}
