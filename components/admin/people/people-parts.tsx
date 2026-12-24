import Link from "next/link";
import { ROLE_LABELS } from "@/types/auth";
import type { Role } from "@/types/auth";
import { formatDay } from "@/lib/utils/format-date";

// Pieces shared by the four Super Admin People pages (Field Manual, T123).
export function PageTitle({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          {title}
        </h1>
        {sub && (
          <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            {sub}
          </p>
        )}
      </div>
      {action}
    </div>
  );
}

export function BackLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
    >
      ‹ {children}
    </Link>
  );
}

export function StatusDot({ active }: { active: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-2 text-[14.5px] font-semibold ${active ? "text-brand-accent" : "text-[#a14b05]"}`}
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-current" />
      {active ? "Active" : "Suspended"}
    </span>
  );
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (
    parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase();
}

export function Avatar({ name }: { name: string }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--tint-selected) text-[14px] font-semibold text-brand-accent"
    >
      {initials(name)}
    </span>
  );
}

export function RoleText({ role }: { role: Role }) {
  return (
    <span className="text-[14.5px] font-semibold text-ink-secondary">
      {ROLE_LABELS[role]}
    </span>
  );
}

export function Facts({
  items,
}: {
  items: { label: string; value: React.ReactNode }[];
}) {
  return (
    <dl className="grid gap-x-10 sm:grid-cols-2">
      {items.map((i) => (
        <div key={i.label} className="border-t border-(--rule) py-3.5">
          <dt className="label-muted mb-1">{i.label}</dt>
          <dd className="text-[16px] text-ink">{i.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function History({
  entries,
  empty,
}: {
  entries: {
    id: string | number;
    action: string;
    details: Record<string, unknown>;
    createdAt: string;
    actorName?: string | null;
  }[];
  empty: string;
}) {
  if (entries.length === 0)
    return <p className="text-[15px] text-ink-secondary">{empty}</p>;
  return (
    <ol>
      {entries.map((e) => (
        <li
          key={e.id}
          className="border-t border-(--rule) py-3.5 first:border-t-0"
        >
          <p className="text-[15.5px] font-bold text-ink">
            {typeof e.details.summary === "string"
              ? e.details.summary
              : e.action}
          </p>
          <p className="text-[14px] text-ink-secondary">
            {formatDay(e.createdAt)} · by {e.actorName || "a super admin"}
          </p>
        </li>
      ))}
    </ol>
  );
}
