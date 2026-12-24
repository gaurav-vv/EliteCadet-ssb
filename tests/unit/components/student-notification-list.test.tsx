// T123: the student's notifications, grouped by IST day, unread marked "New"
// in words, with "Mark all read" and opening a row going to it.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const nav = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/lib/actions/notifications", () => ({ markNotificationReadAction: vi.fn() }));

import { StudentNotificationList } from "@/components/me/student-notification-list";
import { markNotificationReadAction } from "@/lib/actions/notifications";
import type { NotificationRecord } from "@/types/notifications";

// 24 Dec 2026, 20:00 IST.
const NOW = "2026-12-24T14:30:00Z";
const n = (id: string, createdAt: string, readAt: string | null, extra: Partial<NotificationRecord> = {}): NotificationRecord => ({ id, kind: "session_scheduled", title: `Notice ${id}`, body: null, href: null, readAt, createdAt, ...extra });
const items = [
  n("1", "2026-12-24T13:12:00Z", null, { kind: "ai_feedback_ready", href: "/student/practice/psychology/results/a1" }),
  n("2", "2026-12-23T06:00:00Z", null),
  n("3", "2026-12-20T06:00:00Z", "2026-12-21T06:00:00Z"),
];

beforeEach(() => {
  nav.refresh.mockReset();
  nav.push.mockReset();
  vi.mocked(markNotificationReadAction).mockReset();
});

describe("StudentNotificationList", () => {
  it("groups by day, counts unread and marks unread rows as New in words", () => {
    render(<StudentNotificationList initial={items} nowIso={NOW} limit={100} />);
    expect(screen.getByText("2 unread")).toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("Yesterday")).toBeInTheDocument();
    expect(screen.getByText("Earlier")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Notice 1/ })).toHaveTextContent("New");
    expect(screen.getByRole("button", { name: /Notice 3/ })).not.toHaveTextContent("New");
    expect(screen.queryByText(/most recent updates/)).not.toBeInTheDocument();
  });

  it("marks all read", async () => {
    vi.mocked(markNotificationReadAction).mockResolvedValue({ ok: true, data: null } as never);
    render(<StudentNotificationList initial={items} nowIso={NOW} limit={100} />);
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(await screen.findByText("All read")).toBeInTheDocument();
    expect(markNotificationReadAction).toHaveBeenCalledWith();
    expect(screen.queryByRole("button", { name: "Mark all read" })).not.toBeInTheDocument();
  });

  it("keeps the rows and says so when marking all read fails", async () => {
    vi.mocked(markNotificationReadAction).mockResolvedValue({ ok: false, error: { code: "server_error", message: "We couldn't update notifications. Please try again." } } as never);
    render(<StudentNotificationList initial={items} nowIso={NOW} limit={100} />);
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't update notifications");
    expect(screen.getByText("2 unread")).toBeInTheDocument();
  });

  it("opening an unread row marks it read and goes to it", async () => {
    vi.mocked(markNotificationReadAction).mockResolvedValue({ ok: true, data: null } as never);
    render(<StudentNotificationList initial={items} nowIso={NOW} limit={100} />);
    fireEvent.click(screen.getByRole("button", { name: /Notice 1/ }));
    await waitFor(() => expect(markNotificationReadAction).toHaveBeenCalledWith("1"));
    expect(nav.push).toHaveBeenCalledWith("/student/practice/psychology/results/a1");
    expect(screen.getByText("1 unread")).toBeInTheDocument();
  });

  it("shows the empty state when there is nothing", () => {
    render(<StudentNotificationList initial={[]} nowIso={NOW} limit={100} />);
    expect(screen.getByText("You're all caught up")).toBeInTheDocument();
  });
});
