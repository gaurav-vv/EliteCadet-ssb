import { cn } from "cn";
import type { AiFeedbackState } from "@/types/ai";

type Status = AiFeedbackState["status"];

// The feedback state of a past attempt in the psychology and Lecturette
// history lists (T123): a marker plus words, never colour alone (AGENTS.md §7.10).
// Ready is a filled green dot, on its way an outlined dot, unavailable a dash.
export function FeedbackStatus({ status, labels, className }: { status: Status; labels: Partial<Record<Status, string>>; className?: string }) {
  const label = labels[status];
  if (!label) return null;
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2 text-[13px] sm:text-[14px]", status === "ready" ? "font-semibold text-ink" : "text-ink-secondary", className)}>
      {status === "ready" && <span aria-hidden="true" className="size-2 rounded-full bg-brand-accent" />}
      {status === "pending" && <span aria-hidden="true" className="size-2 rounded-full border-[1.5px] border-ink-secondary" />}
      {(status === "unavailable" || status === "none") && <span aria-hidden="true" className="h-0.5 w-2.5 bg-ink-secondary" />}
      {label}
    </span>
  );
}
