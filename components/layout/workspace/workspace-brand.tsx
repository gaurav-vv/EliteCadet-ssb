import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { BrandLogo } from "@/components/layout/brand-logo";

interface WorkspaceBrandProps {
  // The workspace's home, e.g. "/student".
  href: string;
  // Shown beside the wordmark so the signed-in role is obvious at a glance
  // (specs.md §8a.1), e.g. "Student", "Academy".
  workspaceLabel: string;
}

// The wordmark on the white top bar: serif name, mono role label.
export function WorkspaceBrand({ href, workspaceLabel }: WorkspaceBrandProps) {
  return (
    <Link href={href} aria-label={`EliteCadet ${workspaceLabel} — home`} className="flex shrink-0 items-center gap-2.5 rounded-control py-1 no-underline">
      <BrandLogo size={36} className="shrink-0" />
      <span className="flex flex-col leading-tight">
        <span className="font-[family-name:var(--font-serif)] text-[18px] font-bold text-ink">EliteCadet</span>
        <span className="eyebrow text-[10px]!">{workspaceLabel}</span>
      </span>
    </Link>
  );
}
