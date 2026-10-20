import Link from "next/link";
import { ShieldCheck } from "lucide-react";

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
    <Link href={href} aria-label={`SSB Path ${workspaceLabel} — home`} className="flex shrink-0 items-center gap-2.5 rounded-control py-1 no-underline">
      <span className="flex size-9 items-center justify-center rounded-control bg-ink">
        <ShieldCheck aria-hidden="true" size={20} className="text-white" />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="font-[family-name:var(--font-serif)] text-[18px] font-bold text-ink">SSB Path</span>
        <span className="eyebrow text-[10px]!">{workspaceLabel}</span>
      </span>
    </Link>
  );
}
