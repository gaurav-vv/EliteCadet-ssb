"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { markNotificationReadAction } from "@/lib/actions/notifications";
import type { NotificationRecord } from "@/types/notifications";
import { safeAction } from "@/lib/utils/safe-action";

const WHEN = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "Asia/Kolkata",
});

export function NotificationList({
  initial,
  fieldManual = false,
}: {
  initial: NotificationRecord[];
  fieldManual?: boolean;
}) {
  const router = useRouter();
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const unread = items.filter((n) => !n.readAt).length;

  const markAll = () =>
    start(async () => {
      const result = await safeAction(markNotificationReadAction());
      if (result.ok) {
        setItems((list) =>
          list.map((n) => ({
            ...n,
            readAt: n.readAt ?? new Date().toISOString(),
          })),
        );
        setError(null);
        router.refresh();
      } else
        setError(
          result.error?.message ??
            "We couldn't update notifications. Please try again.",
        );
    });

  const open = (n: NotificationRecord) => {
    if (!n.readAt) {
      setItems((list) =>
        list.map((x) =>
          x.id === n.id ? { ...x, readAt: new Date().toISOString() } : x,
        ),
      );
      void safeAction(markNotificationReadAction(n.id));
    }
    if (n.href) router.push(n.href);
  };

  if (items.length === 0) {
    return (
      <div
        className={
          fieldManual
            ? "rounded-panel border border-hairline bg-white"
            : "glass-regular rounded-card"
        }
      >
        <EmptyState
          icon={<Bell aria-hidden="true" size={22} />}
          title={fieldManual ? "You are all caught up" : "You're all caught up"}
          description="Sessions, assessments, feedback and batch changes show up here."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p
          className={
            fieldManual
              ? "inline-flex items-center gap-2 text-[15px] font-semibold text-brand-accent"
              : "text-[13px] text-ink-secondary"
          }
          aria-live="polite"
        >
          {fieldManual && unread > 0 && (
            <span
              aria-hidden="true"
              className="size-2.5 rounded-full bg-brand-accent"
            />
          )}
          {unread === 0 ? "All read" : `${unread} unread`}
        </p>
        {unread > 0 && (
          <Button
            type="button"
            variant="outline"
            size={fieldManual ? "primary" : undefined}
            onClick={markAll}
            disabled={pending}
            className={
              fieldManual
                ? "border-brand-accent bg-white text-brand-accent"
                : "min-h-11"
            }
          >
            Mark all read
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <ul
        className={
          fieldManual
            ? "flex flex-col overflow-hidden rounded-panel border border-hairline bg-white px-2 py-2 sm:px-5"
            : "glass-regular flex flex-col divide-y divide-hairline overflow-hidden rounded-card"
        }
      >
        {items.map((n) => (
          <li
            key={n.id}
            className={
              fieldManual
                ? "border-t border-(--rule) first:border-t-0"
                : undefined
            }
          >
            <button
              type="button"
              onClick={() => open(n)}
              className={
                fieldManual
                  ? "flex min-h-14 w-full items-start gap-3.5 px-2 py-4 text-left hover:bg-(--tint-selected)"
                  : "row-hover-tint flex min-h-14 w-full items-start gap-3 px-5 py-4 text-left"
              }
            >
              <span
                aria-hidden="true"
                className={
                  n.readAt
                    ? "mt-1.5 size-2.5 shrink-0"
                    : "mt-1.5 size-2.5 shrink-0 rounded-full bg-brand-accent"
                }
              />
              <span className="min-w-0 flex-1">
                <span
                  className={
                    fieldManual
                      ? `block text-[16px] text-ink ${n.readAt ? "font-medium" : "font-bold"}`
                      : "block text-sm text-ink"
                  }
                >
                  {n.title}
                  {!n.readAt && <span className="sr-only"> (unread)</span>}
                </span>
                {n.body && (
                  <span
                    className={
                      fieldManual
                        ? "block text-[14px] text-ink-secondary"
                        : "block text-[13px] text-ink-secondary"
                    }
                  >
                    {n.body}
                  </span>
                )}
              </span>
              <span
                className={
                  fieldManual
                    ? "shrink-0 text-[13px] text-ink-secondary"
                    : "shrink-0 text-[12px] text-ink-secondary"
                }
              >
                {WHEN.format(new Date(n.createdAt))}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
