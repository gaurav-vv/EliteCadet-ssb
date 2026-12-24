import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import "@/styles/t123-gto-interview.css";

// Shared pieces of the GTO and interview pages (T123, Field Manual): the back
// link, the page intro (label → serif heading → one sentence), a section's
// heading block, and the status words of a past attempt.

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 items-center self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline">
      <span aria-hidden="true">←&nbsp;</span>
      {label}
    </Link>
  );
}

/** `compact`: a smaller heading for long titles such as a discussion topic or a situation. */
export function PageIntro({ back, eyebrow, title, intro, action, compact = false, className }: { back?: { href: string; label: string }; eyebrow: string; title: string; intro?: React.ReactNode; action?: React.ReactNode; compact?: boolean; className?: string }) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="flex max-w-3xl flex-col gap-2 sm:gap-2.5">
        {back && <BackLink href={back.href} label={back.label} />}
        <p className="eyebrow">{eyebrow}</p>
        <h1 className={cn("font-bold text-ink", compact ? "text-[23px] leading-[1.3] sm:text-[34px] sm:leading-[1.25]" : "text-[27px] leading-[1.25] sm:text-[40px] sm:leading-[1.2]")}>{title}</h1>
        {intro && <p className="text-[16px] leading-normal text-ink-secondary sm:text-[17px]">{intro}</p>}
      </div>
      {action}
    </div>
  );
}

/** A block's heading: small grey label, serif heading, one plain sentence. */
export function SectionHead({ id, label, title, intro }: { id: string; label?: string; title: string; intro?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <p className="label-muted">{label}</p>}
      <h2 id={id} className="text-[21px] font-bold text-ink sm:text-[24px]">
        {title}
      </h2>
      {intro && <p className="text-[15px] text-ink-secondary">{intro}</p>}
    </div>
  );
}

export type AttemptTone = "ready" | "progress" | "pending" | "none";

/** Status of a past attempt: a dot whose shape changes with the state, plus the words. */
export function AttemptStatus({ tone, label, className }: { tone: AttemptTone; label: string; className?: string }) {
  return (
    <span className={cn("gi-status text-[13px] sm:text-[14px]", className)} data-tone={tone}>
      <span aria-hidden="true" className="gi-dot" />
      {label}
    </span>
  );
}

/** Feedback state of a finished attempt, in words. */
export const FEEDBACK_STATUS: Record<"ready" | "pending" | "unavailable" | "none", { tone: AttemptTone; label: string }> = {
  ready: { tone: "ready", label: "Feedback ready" },
  pending: { tone: "pending", label: "Feedback on its way" },
  unavailable: { tone: "none", label: "Feedback unavailable" },
  none: { tone: "none", label: "No feedback" },
};

/** The page's one filled button, as a link. */
export function PrimaryLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Button asChild size="primary" className={cn("no-underline", className)}>
      <Link href={href}>
        {children}
        <ArrowRight aria-hidden="true" size={16} />
      </Link>
    </Button>
  );
}

/** An outline button, as a link. */
export function OutlineLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Button asChild size="primary" variant="outline" className={cn("no-underline", className)}>
      <Link href={href}>{children}</Link>
    </Button>
  );
}
