import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
import { SessionsHome } from "@/components/student/sessions-home";
import type { SessionRecord } from "@/types/sessions";

const NOW = "2026-12-24T10:00:00.000Z";
const s = (over: Partial<SessionRecord> = {}): SessionRecord => ({ id: "s1", batchId: "b", batchName: null, mentorId: "m", mentorName: "Kavita", title: "Group discussion practice", description: null, startsAt: "2026-12-26T12:30:00.000Z", endsAt: "2026-12-26T13:30:00.000Z", mode: "online", meetingUrl: null, location: null, forWholeBatch: true, status: "scheduled", cancelReason: null, participantIds: [], meetingKind: "batch", actualStartedAt: null, actualEndedAt: null, endedEarly: false, ...over });
const base = { filter: "upcoming" as const, present: 5, absent: 1, nowIso: NOW, noAcademy: false, email: null };

describe("SessionsHome", () => {
  it("shows attendance, the next session with a link, and the list with status in words", () => {
    render(<SessionsHome {...base} upcoming={[s()]} list={[s()]} />);
    expect(screen.getByText("Attended 5 of 6")).toBeInTheDocument();
    expect(screen.getAllByText("In 2 days", { exact: false }).length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /See details/ })).toHaveAttribute("href", "/student/sessions/s1");
    expect(screen.getAllByText("Scheduled").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Past" })).toHaveAttribute("href", "/student/sessions?view=past");
    expect(screen.getByRole("link", { name: "Upcoming" })).toHaveAttribute("aria-current", "page");
  });

  it("says nothing is booked and offers Practice when there are no sessions, with no fake attendance", () => {
    render(<SessionsHome {...base} present={0} absent={0} upcoming={[]} list={[]} />);
    expect(screen.getByText("Your mentor will schedule the next session")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Go to Practice/ })).toHaveAttribute("href", "/student/practice");
    expect(screen.getByText(/attendance appears here/)).toBeInTheDocument();
    expect(screen.getByText("No upcoming sessions")).toBeInTheDocument();
  });

  it("shows a cancelled session's reason, and a retry when the list failed", () => {
    const { unmount } = render(<SessionsHome {...base} filter="cancelled" upcoming={[]} list={[s({ status: "cancelled", cancelReason: "Mentor unwell" })]} />);
    expect(screen.getByText("Cancelled: Mentor unwell")).toBeInTheDocument();
    unmount();
    render(<SessionsHome {...base} upcoming={undefined} list={undefined} error="We couldn't load your sessions. Please try again." present={null} absent={null} />);
    expect(screen.getByText("We couldn't load your sessions. Please try again.")).toBeInTheDocument();
    expect(screen.getByText(/attendance appears here/)).toBeInTheDocument();
  });

  it("keeps the honest message for a student without an academy", () => {
    render(<SessionsHome {...base} noAcademy email="a@b.co" upcoming={[]} list={[]} />);
    expect(screen.getByText("Sessions come with an academy")).toBeInTheDocument();
    expect(screen.getByText(/a@b\.co/)).toBeInTheDocument();
  });
});
