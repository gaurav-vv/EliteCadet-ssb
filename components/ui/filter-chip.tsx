import { Check } from "lucide-react";

interface FilterChipProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
}

// data-active drives the CSS in app/globals.css — a conditional border-*
// Tailwind class here would be silently beaten by .glass-thin's own
// unlayered border declaration (AGENTS.md §7.12). The check icon makes the
// selected state readable without relying on colour (§7.10).
export function FilterChip({ label, selected = false, onClick }: FilterChipProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      data-active={selected}
      className="filter-chip glass-thin inline-flex min-h-11 items-center gap-1.5 rounded-control px-3.5 text-[13px] font-medium whitespace-nowrap text-ink-secondary"
    >
      {selected && <Check aria-hidden="true" className="size-3.5 shrink-0" />}
      {label}
    </button>
  );
}
