"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell, CalendarDays, Check, ClipboardList, FileText, Sparkles, UserRound, Users, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { markNotificationReadAction } from "@/lib/actions/notifications";
import type { NotificationKind, NotificationRecord } from "@/types/notifications";
import { safeAction } from "@/lib/utils/safe-action";
import "@/styles/t123-me.css";

const ICON: Record<NotificationKind, LucideIcon> = {
  session_scheduled: CalendarDays,
  session_cancelled: CalendarDays,
  assessment_published: ClipboardList,
  submission_received: Check,
  feedback_reviewed: Check,
  batch_assigned: Users,
  content_request_new: FileText,
  content_request_update: FileText,
  ai_feedback_ready: Sparkles,
  ai_mentor_question: UserRound,
  ai_mentor_answer: UserRound,
  ai_feedback_reviewed: UserRound,
};

const DAY_KEY = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "Asia/Kolkata" });
const TIME = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
const DAY = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

type Group = "Today" | "Yesterday" | "Earlier";

// The student's notifications (T123, Field Manual): grouped by IST day, newest
// first, unread rows marked "New" in words. Opening one marks it read and goes
// to it. `nowIso` comes from the server so the grouping matches on both sides.
export function StudentNotificationList({ initial, nowIso, limit }: { initial: NotificationRecord[]; nowIso: string; limit: number }) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const unread = items.filter((n) => !n.readAt).length;

  const today = DAY_KEY.format(new Date(nowIso));
  const yesterday = DAY_KEY.format(new Date(new Date(nowIso).getTime() - 86_400_000));
  const groupOf = (iso: string): Group => {
    const key = DAY_KEY.format(new Date(iso));
    return key === today ? "Today" : key === yesterday ? "Yesterday" : "Earlier";
  };

  const markAll = () =>
    start(async () => {
      const result = await safeAction(markNotificationReadAction());
      if (result.ok) {
        setItems((list) => list.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() })));
        setError(null);
        router.refresh();
      } else setError(result.error?.message ?? "We couldn't update notifications. Please try again.");
    });

  const open = (n: NotificationRecord) => {
    if (!n.readAt) {
      setItems((list) => list.map((x) => (x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x)));
      void safeAction(markNotificationReadAction(n.id));
    }
    if (n.href) router.push(n.href);
  };

  if (items.length === 0) {
    return (
      <section aria-label="Your notifications" className="rounded-panel border border-hairline bg-white">
        <EmptyState icon={<Bell aria-hidden="true" size={22} />} title="You're all caught up" description="Sessions, assessments, feedback and batch changes show up here." />
      </section>
    );
  }

  const groups = items.map((n) => groupOf(n.createdAt));
  return (
    <section aria-label="Your notifications" className="flex flex-col rounded-panel border border-hairline bg-white px-4 pt-3.5 pb-1.5 sm:px-8 sm:pt-6 sm:pb-3">
      <div className="flex min-h-12 items-center justify-between gap-3 pb-2.5 sm:min-h-13 sm:pb-3">
        <p aria-live="polite" className="text-[15px] font-semibold text-ink sm:text-[16px]">
          {unread === 0 ? "All read" : `${unread} unread`}
        </p>
        {unread > 0 && (
          <Button type="button" size="primary" onClick={markAll} disabled={pending}>
            Mark all read
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="pb-3 text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <ul>
        {items.map((n, i) => {
          const group = groups[i];
          const head = i === 0 || group !== groups[i - 1];
          const Icon = ICON[n.kind] ?? Bell;
          const when = group === "Earlier" ? DAY.format(new Date(n.createdAt)) : TIME.format(new Date(n.createdAt));
          return (
            <li key={n.id}>
              {head && <p className="label-muted border-t border-ink pt-3.5 pb-1.5 sm:pt-4.5 sm:pb-2">{group}</p>}
              <button type="button" onClick={() => open(n)} className="flex min-h-16 w-full items-start gap-3 border-b border-(--rule) py-3.5 text-left text-ink hover:bg-surface-base sm:gap-4 sm:py-4">
                <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-control border border-hairline sm:size-10">
                  <Icon size={18} className="text-ink" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="notice-title text-[15px] leading-snug sm:text-[16px]" data-unread={!n.readAt}>
                      {n.title}
                    </span>
                    {!n.readAt && <NewTag className="hidden sm:inline-flex" />}
                  </span>
                  {n.body && <span className="text-[14px] leading-normal text-ink-secondary sm:text-[15px]">{n.body}</span>}
                  <span className="flex items-center gap-2.5 text-[13px] text-ink-secondary sm:hidden">
                    {when}
                    {!n.readAt && <NewTag />}
                  </span>
                </span>
                <span className="hidden shrink-0 pt-0.5 text-[14px] text-ink-secondary sm:inline">{when}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {items.length >= limit && <p className="pt-4 pb-2 text-[14px] text-ink-secondary">Showing your {limit} most recent updates.</p>}
    </section>
  );
}

function NewTag({ className = "inline-flex" }: { className?: string }) {
  return (
    <span className={`${className} items-center gap-1.5 font-[family-name:var(--font-label)] text-[11px] font-medium tracking-[0.12em] text-brand-accent uppercase`}>
      <span aria-hidden="true" className="size-2 rounded-full bg-brand-accent" />
      New
    </span>
  );
}
