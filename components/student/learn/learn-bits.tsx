import Link from "next/link";
import { CheckCircle2, ChevronLeft } from "lucide-react";
import { cn } from "cn";
import type { LearnLessonRow } from "@/types/courses";

// Small pieces shared by the Learn, course, lesson, Library and News pages
// (Field Manual redesign, T123). Server-safe: no state, no handlers.

/** "‹ Learn": the quiet way back, 44px tall. */
export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 w-fit items-center gap-1 text-[15px] text-ink-secondary no-underline hover:text-ink">
      <ChevronLeft aria-hidden="true" size={18} />
      {label}
    </Link>
  );
}

/** Page heading: mono label → serif title → one plain sentence. */
export function LearnPageHeader({ eyebrow, title, intro, className }: { eyebrow: React.ReactNode; title: string; intro?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex max-w-3xl flex-col gap-2 md:gap-2.5", className)}>
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="text-[27px] leading-tight font-bold text-ink md:text-[40px]">{title}</h1>
      {intro && <p className="text-[16px] leading-normal text-ink-secondary md:text-[17px]">{intro}</p>}
    </div>
  );
}

/** A thin progress bar. Decorative: the words beside it carry the numbers. */
export function ProgressBar({ done, total, size = "md", className }: { done: number; total: number; size?: "md" | "sm"; className?: string }) {
  const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
  return (
    <span aria-hidden="true" className={cn("block w-full overflow-hidden rounded-full bg-[var(--rule)]", size === "sm" ? "h-1.5" : "h-2", className)}>
      <span className="block h-full rounded-full bg-brand-accent" style={{ width: `${pct}%` }} />
    </span>
  );
}

export type CourseState = "not_started" | "in_progress" | "completed";

export const courseState = (completed: number, lessons: number): CourseState => (completed <= 0 ? "not_started" : completed >= lessons ? "completed" : "in_progress");

const COURSE_STATE_LABEL: Record<CourseState, string> = { not_started: "Not started", in_progress: "In progress", completed: "Completed" };

/** Course status as a dot and words (never colour alone). */
export function CourseStatus({ state }: { state: CourseState }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap", state === "completed" ? "text-brand-accent" : state === "in_progress" ? "text-ink" : "text-ink-secondary")}>
      <span
        aria-hidden="true"
        className={cn("size-2 rounded-full border-[1.5px]", state === "completed" ? "border-brand-accent bg-brand-accent" : state === "in_progress" ? "border-ink bg-ink" : "border-ink-secondary bg-transparent")}
      />
      {COURSE_STATE_LABEL[state]}
    </span>
  );
}

/** A lesson's progress for the student, as an icon or dot and words. */
export function LessonStatus({ progress }: { progress: LearnLessonRow["progress"] }) {
  if (progress === "done")
    return (
      <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap text-brand-accent">
        <CheckCircle2 aria-hidden="true" size={16} />
        Completed
      </span>
    );
  if (progress === "updated")
    return (
      <span className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-ink">
        <span aria-hidden="true" className="size-2 shrink-0 rounded-full border-[1.5px] border-ink" />
        Updated since you read it
      </span>
    );
  return <span className="text-[14px] whitespace-nowrap text-ink-secondary">Not started</span>;
}

/** "Reading · 7 min" / "Video". */
export function lessonMeta(l: { format: "text" | "video"; durationMinutes: number | null }, sep = " · ") {
  return `${l.format === "video" ? "Video" : "Reading"}${l.durationMinutes ? `${sep}${l.durationMinutes} min` : ""}`;
}

/** Joins lesson numbers in plain English: "2", "2 and 5", "2, 5 and 7". */
export function joinNumbers(ns: number[]) {
  if (ns.length <= 1) return ns.join("");
  return `${ns.slice(0, -1).join(", ")} and ${ns[ns.length - 1]}`;
}
