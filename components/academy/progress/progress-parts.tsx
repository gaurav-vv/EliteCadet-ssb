import Link from "next/link";
import { BigStat } from "@/components/ui/page-section";

// Shared pieces of the three Academy Progress pages (Field Manual, T123): header with the
// Performance / Assessments / Reports tabs, a numbers panel, and ruled rows.
const TABS = [
  { href: "/academy/performance", label: "Performance" },
  { href: "/academy/assessments", label: "Assessments" },
  { href: "/academy/reports", label: "Reports" },
];

export function ProgressHeader({
  title,
  sub,
  current,
}: {
  title: string;
  sub: string;
  current: string;
}) {
  const tab = "inline-flex min-h-11 items-center text-[15.5px] no-underline";
  return (
    <>
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Progress</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          {title}
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          {sub}
        </p>
      </div>
      <nav
        aria-label="Progress"
        className="flex gap-6 border-b border-hairline"
      >
        {TABS.map((t) =>
          t.href === current ? (
            <Link
              key={t.href}
              href={t.href}
              aria-current="page"
              className={`${tab} -mb-px border-b-[3px] border-brand-accent font-bold text-ink`}
            >
              {t.label}
            </Link>
          ) : (
            <Link
              key={t.href}
              href={t.href}
              className={`${tab} text-ink-secondary`}
            >
              {t.label}
            </Link>
          ),
        )}
      </nav>
    </>
  );
}

export function StatsPanel({
  label,
  items,
}: {
  label: string;
  items: { value: string; label: string }[];
}) {
  return (
    <section
      aria-label={label}
      className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-panel border border-hairline bg-white p-5 sm:grid-cols-4 sm:p-7"
    >
      {items.map((i) => (
        <BigStat key={i.label} value={i.value} label={i.label} />
      ))}
    </section>
  );
}

export function Rows({ children }: { children: React.ReactNode }) {
  return <ul>{children}</ul>;
}

export function Row({
  title,
  sub,
  href,
  children,
}: {
  title: string;
  sub?: string;
  href?: string;
  children?: React.ReactNode;
}) {
  const head = (
    <span className="flex min-w-0 flex-col">
      <span className="text-[16px] font-bold text-ink">{title}</span>
      {sub && <span className="text-[13.5px] text-ink-secondary">{sub}</span>}
    </span>
  );
  return (
    <li className="flex flex-col justify-between gap-2 border-t border-(--rule) py-3.5 first:border-t-0 sm:flex-row sm:items-center sm:gap-4">
      {href ? (
        <Link href={href} className="no-underline hover:underline">
          {head}
        </Link>
      ) : (
        head
      )}
      {children && (
        <span className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[14.5px] text-ink-secondary">
          {children}
        </span>
      )}
    </li>
  );
}

export function Fact({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <span>
      {label} <b className="font-bold text-ink">{value}</b>
    </span>
  );
}

export function Warm({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 font-semibold text-[#a14b05]">
      <span aria-hidden="true" className="size-2 rounded-full bg-current" />
      {children}
    </span>
  );
}
