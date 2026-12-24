// Audit item 16: students with no academy get honest Sessions / Assessments /
// Progress states (no "wait for your mentor"), and Progress says so when the
// readiness profile fails to load instead of silently dropping the block.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));
vi.mock("@/lib/server/sessions/service", () => ({ getMyStudentSessions: vi.fn() }));
vi.mock("@/lib/server/dashboards/service", () => ({ getStudentDashboard: vi.fn() }));
vi.mock("@/lib/server/assessments/service", () => ({ getStudentAssessments: vi.fn() }));
vi.mock("@/lib/server/progress/service", () => ({ getMyProgress: vi.fn() }));
vi.mock("@/lib/server/readiness/service", () => ({ getMyReadiness: vi.fn() }));
vi.mock("@/components/progress/readiness-profile", () => ({ ReadinessProfileView: () => <section aria-label="Readiness profile" /> }));

import StudentSessionsPage from "@/app/student/sessions/page";
import StudentAssessmentsPage from "@/app/student/assessments/page";
import ProgressPage from "@/app/student/progress/page";
import { getActor } from "@/lib/server/auth/guard";
import { getMyStudentSessions } from "@/lib/server/sessions/service";
import { getStudentDashboard } from "@/lib/server/dashboards/service";
import { getStudentAssessments } from "@/lib/server/assessments/service";
import { getMyProgress } from "@/lib/server/progress/service";
import { getMyReadiness } from "@/lib/server/readiness/service";

type ActorResult = Awaited<ReturnType<typeof getActor>>;
const actor = (academyId: string | null): ActorResult => ({
  id: "s1",
  email: "cadet@example.com",
  profile: { id: "s1", role: "student", fullName: "Cadet", academyId, status: "active" },
});

const progress = {
  summary: { reviewedCount: 0, avgScorePct: null, sessionsPresent: 0, sessionsAbsent: 0, attendancePct: null, contentCompleted: 0, lastSubmissionAt: null },
  trend: [],
  categories: [],
  strength: null,
  weakArea: null,
  recentFeedback: [],
  recommendations: [],
};

beforeEach(() => {
  vi.mocked(getStudentDashboard).mockResolvedValue({ ok: true, data: { summary: progress.summary } } as never);
  vi.mocked(getMyStudentSessions).mockResolvedValue({ ok: true, data: [] } as never);
  vi.mocked(getStudentAssessments).mockResolvedValue({ ok: true, data: [] } as never);
  vi.mocked(getMyProgress).mockResolvedValue({ ok: true, data: progress } as never);
  vi.mocked(getMyReadiness).mockResolvedValue({ ok: true, data: { dimensions: [], generatedAt: "2026-12-24T00:00:00Z" } } as never);
});

const sessions = async () => render(await StudentSessionsPage({ searchParams: Promise.resolve({}) }));

describe("/student/sessions", () => {
  it("tells a student with no academy that sessions come with an academy, and links to Practice", async () => {
    vi.mocked(getActor).mockResolvedValue(actor(null));
    await sessions();
    expect(screen.getByText("Sessions come with an academy")).toBeInTheDocument();
    expect(screen.getByText(/they can add you with cadet@example\.com/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Keep practising" })).toHaveAttribute("href", "/student/practice");
    expect(screen.queryByText(/when your mentor schedules/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/with your mentor/i)).not.toBeInTheDocument();
  });

  it("keeps the mentor wording for a student in an academy", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("a1"));
    await sessions();
    expect(screen.getByText("No upcoming sessions")).toBeInTheDocument();
    expect(screen.queryByText("Sessions come with an academy")).not.toBeInTheDocument();
  });
});

describe("/student/assessments", () => {
  it("tells a student with no academy that assessments come with an academy, and links to Practice", async () => {
    vi.mocked(getActor).mockResolvedValue(actor(null));
    render(await StudentAssessmentsPage());
    expect(screen.getByText("Assessments come with an academy")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Keep practising" })).toHaveAttribute("href", "/student/practice");
    expect(screen.queryByText(/when your mentor opens one/i)).not.toBeInTheDocument();
  });

  it("keeps the mentor wording for a student in an academy", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("a1"));
    render(await StudentAssessmentsPage());
    expect(screen.getByText("No assessments yet")).toBeInTheDocument();
  });
});

describe("/student/progress", () => {
  it("shows a retry message when the readiness profile fails to load, keeping the rest of the page", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("a1"));
    vi.mocked(getMyReadiness).mockResolvedValue({ ok: false, error: { code: "server_error", message: "boom" } } as never);
    render(await ProgressPage());
    expect(screen.getByText(/couldn't load your readiness profile/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByText("No reviewed scores yet")).toBeInTheDocument();
    expect(screen.queryByText("boom")).not.toBeInTheDocument();
  });

  it("shows the readiness profile when it loads", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("a1"));
    render(await ProgressPage());
    expect(screen.getByRole("region", { name: "Readiness profile" })).toBeInTheDocument();
    expect(screen.queryByText(/couldn't load your readiness profile/i)).not.toBeInTheDocument();
    expect(screen.getByText(/your trend starts once your mentor reviews it/i)).toBeInTheDocument();
  });

  it("gives a student with no academy an honest hint about mentor-reviewed scores", async () => {
    vi.mocked(getActor).mockResolvedValue(actor(null));
    render(await ProgressPage());
    expect(screen.getByText(/which come with an academy/i)).toBeInTheDocument();
    expect(screen.queryByText(/your trend starts once your mentor reviews it/i)).not.toBeInTheDocument();
  });
});
