interface PageHeaderProps {
  title: string;
  subtitle?: string;
  /** Small label above the title saying where this page sits, e.g. "Practice · GTO" (AGENTS.md §7.0). */
  eyebrow?: string;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
}

// The page-level form of the label → heading → one sentence pattern (§7.0).
// Inside workspaces the h1 is set in the serif face by .workspace-app.
export function PageHeader({ title, subtitle, eyebrow, primaryAction, secondaryActions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex max-w-2xl flex-col gap-1.5">
        {eyebrow && <p className="eyebrow">{eyebrow}</p>}
        <h1 className="text-[28px] leading-tight font-bold text-ink sm:text-[34px]">{title}</h1>
        {subtitle && <p className="text-[15px] text-ink-secondary">{subtitle}</p>}
      </div>
      {(primaryAction || secondaryActions) && (
        <div className="flex shrink-0 items-center gap-2">
          {secondaryActions}
          {primaryAction}
        </div>
      )}
    </div>
  );
}
