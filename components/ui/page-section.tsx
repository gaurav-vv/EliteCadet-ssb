import { cn } from "cn";

// The owner's reference pattern (2026-10-20): every block is a small label,
// a serif heading and one plain sentence, then its content. Blocks alternate
// white and light grey so the page reads top to bottom, one idea at a time.
export function PageSection({
  eyebrow,
  title,
  intro,
  tone = "white",
  action,
  headingLevel = 2,
  children,
  className,
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  tone?: "white" | "grey";
  action?: React.ReactNode;
  headingLevel?: 1 | 2;
  children?: React.ReactNode;
  className?: string;
}) {
  const H = headingLevel === 1 ? "h1" : "h2";
  return (
    <section className={cn("flex flex-col gap-5 rounded-panel p-5 sm:p-8", tone === "grey" ? "bg-surface-base" : "border border-hairline bg-white", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-2xl flex-col gap-1.5">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <H className={cn("font-bold text-ink", headingLevel === 1 ? "text-[28px] sm:text-[34px]" : "text-[22px] sm:text-[26px]")}>{title}</H>
          {intro && <p className="text-[15px] text-ink-secondary">{intro}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A big number with a short caption ("12 days" / "practice streak"). */
export function BigStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="font-[family-name:var(--font-serif)] text-[30px] leading-none font-bold text-ink">{value}</span>
      <span className="text-[13px] text-ink-secondary">{label}</span>
    </div>
  );
}
