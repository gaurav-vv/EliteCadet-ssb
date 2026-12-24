import Link from "next/link";
import { cn } from "cn";
import { ArrowLeft } from "lucide-react";
import "@/styles/t123-me.css";

// The page heading of every Me page (T123, Field Manual): a back link to the
// tab's page, a mono eyebrow, the serif title and one plain sentence.
export function MeHeader({ back, eyebrow, title, intro }: { back?: { href: string; label: string }; eyebrow: string; title: string; intro?: string }) {
  return (
    <div className="flex flex-col gap-2 sm:gap-2.5">
      {back && (
        <Link href={back.href} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          <ArrowLeft aria-hidden="true" size={16} />
          {back.label}
        </Link>
      )}
      <p className="eyebrow">{eyebrow}</p>
      <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">{title}</h1>
      {intro && <p className="max-w-[760px] text-[15px] leading-relaxed text-ink-secondary sm:text-[17px]">{intro}</p>}
    </div>
  );
}

/** A mono label, a serif heading and an optional sentence: the head of every block. */
export function BlockHead({ id, label, title, intro, size = "md" }: { id: string; label?: string; title: string; intro?: string; size?: "md" | "sm" }) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <p className="label-muted">{label}</p>}
      <h2 id={id} className={size === "sm" ? "text-[20px] font-bold text-ink sm:text-[22px]" : "text-[21px] font-bold text-ink sm:text-[24px]"}>
        {title}
      </h2>
      {intro && <p className="text-[14px] leading-normal text-ink-secondary sm:text-[15px]">{intro}</p>}
    </div>
  );
}

/** White panel with a hairline, the Field Manual card for one block (extra classes merge over it). */
export function panel(...extra: string[]): string {
  return cn("flex flex-col rounded-panel border border-hairline bg-white", ...extra);
}
