// T123: the Me page leads with the student's real plan (stage, SSB date,
// focus, daily time) and one main action, then their records and details.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/lib/server/roadmap/service", () => ({ getMyRoadmap: vi.fn() }));
vi.mock("@/lib/server/student/preferences", () => ({ getMyPreferences: vi.fn() }));
vi.mock("@/lib/server/notifications/service", () => ({ getMyUnreadCount: vi.fn() }));

import MePage from "@/app/student/me/page";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import { getMyRoadmap } from "@/lib/server/roadmap/service";
import { getMyPreferences } from "@/lib/server/student/preferences";

const roadmap = {
  stage: { id: "core_preparation", label: "Core preparation", explanation: "Work steadily on your weaker areas." },
  selfReportedStage: "Preparing for a while",
  daysToTarget: 41,
  focus: [
    { dimension: "gto", name: "GTO", state: "needs_attention", why: "1 mentor review averaging 42%.", action: { title: "Do a GPE", reason: "", href: "/student/practice/gto/gpe" } },
    { dimension: "interview", name: "Interview", state: "developing", why: "", action: { title: "Do an AI interview", reason: "", href: "/student/practice/interview/ai" } },
  ],
  weekPlan: [],
  today: [],
  basedOn: [],
};
const prefs = { fullName: "Asha Rao", entryScheme: "nda", targetSsbDate: "2027-02-03", preparationStage: "in_progress", preferredLanguage: "en", dailyStudyMinutes: 60, goals: "", onboarded: true };

beforeEach(() => {
  vi.mocked(getMyRoadmap).mockResolvedValue({ ok: true, data: roadmap } as never);
  vi.mocked(getMyPreferences).mockResolvedValue({ ok: true, data: prefs } as never);
  vi.mocked(getMyUnreadCount).mockResolvedValue(3);
});

describe("/student/me", () => {
  it("shows the real plan with one filled action and the student's details", async () => {
    render(await MePage());
    expect(screen.getByRole("heading", { level: 1, name: "Your preparation" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Core preparation" })).toBeInTheDocument();
    expect(screen.getByText("In 41 days")).toBeInTheDocument();
    expect(screen.getByText("GTO, Interview")).toBeInTheDocument();
    expect(screen.getByText("1 hour")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open your plan/ })).toHaveAttribute("href", "/student/roadmap");
    expect(screen.getByText("3 Feb 2027")).toBeInTheDocument();
    expect(screen.getByText("NDA")).toBeInTheDocument();
    expect(screen.getAllByText("3 unread").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: /Edit your details/ })).toHaveAttribute("href", "/student/profile");
  });

  it("says when the plan couldn't load, keeping the way to it", async () => {
    vi.mocked(getMyRoadmap).mockResolvedValue({ ok: false, error: { code: "server_error", message: "We couldn't build your roadmap. Please try again." } } as never);
    vi.mocked(getMyUnreadCount).mockResolvedValue(0);
    render(await MePage());
    expect(screen.getByText(/couldn't build your roadmap/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open your plan/ })).toBeInTheDocument();
    expect(screen.queryByText(/unread/)).not.toBeInTheDocument();
  });
});
