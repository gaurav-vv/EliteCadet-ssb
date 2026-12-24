// T123: the student's own progress page — the one next step, the evidence
// behind each readiness area, and the trend as a chart or a table.
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/components/progress/score-trend-chart-lazy", () => ({ ScoreTrendChart: () => <div role="img" aria-label="Score trend chart" /> }));

import { StudentProgressView } from "@/components/me/student-progress";
import type { StudentProgress } from "@/types/progress";
import type { ReadinessProfile } from "@/types/readiness";

const empty: StudentProgress = {
  summary: { reviewedCount: 0, avgScorePct: null, sessionsPresent: 0, sessionsAbsent: 0, attendancePct: null, contentCompleted: 4, lastSubmissionAt: null },
  trend: [],
  categories: [],
  strength: null,
  weakArea: null,
  recentFeedback: [],
};
const point = { assessmentId: "a1", title: "SRT set 3", category: "psychology" as const, scorePct: 80, score: 24, maxScore: 30, reviewedAt: "2026-12-19T06:00:00Z", improvementAreas: "Say how you would follow through.", strengths: "Quick, practical responses." };
const reviewed: StudentProgress = { ...empty, summary: { ...empty.summary, reviewedCount: 1, avgScorePct: 80 }, trend: [point], categories: [{ category: "psychology", avgPct: 80, count: 1 }], recentFeedback: [point] };
const readiness: ReadinessProfile = {
  generatedAt: "2026-12-24T00:00:00Z",
  dimensions: [{ id: "gto", name: "GTO", state: "needs_attention", confidence: "low", evidence: ["1 mentor review averaging 42%."], next: "Do a timed Group Planning Exercise." }],
};

describe("StudentProgressView", () => {
  it("with no academy and no scores, the one next step is Practice", () => {
    render(<StudentProgressView progress={empty} recommendations={[]} readiness={readiness} noAcademy />);
    expect(screen.getByRole("heading", { name: "No reviewed scores yet" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Go to Practice/ })).toHaveAttribute("href", "/student/practice");
    expect(screen.getByRole("heading", { name: "Want mentor reviews?" })).toBeInTheDocument();
  });

  it("puts the first recommendation first and keeps each area's evidence and state in words", () => {
    render(<StudentProgressView progress={empty} recommendations={[{ title: "Do a timed GPE", reason: "GTO is your lowest reviewed area.", href: "/student/practice/gto/gpe" }]} readiness={readiness} noAcademy={false} />);
    expect(screen.getByRole("link", { name: /Start/ })).toHaveAttribute("href", "/student/practice/gto/gpe");
    expect(screen.queryByRole("link", { name: /Go to Assessments/ })).not.toBeInTheDocument();
    expect(screen.getAllByText("Needs attention").length).toBeGreaterThan(0);
    expect(screen.getAllByText("1 mentor review averaging 42%.").length).toBeGreaterThan(0);
  });

  it("switches the reviewed-score trend between chart and table", () => {
    render(<StudentProgressView progress={reviewed} recommendations={[]} readiness={readiness} noAcademy={false} />);
    expect(screen.getByRole("img", { name: "Score trend chart" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View as table" }));
    expect(screen.getByRole("table", { name: "Reviewed scores" })).toHaveTextContent("24/30 (80%)");
    expect(screen.getByRole("button", { name: "View as chart" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Quick, practical responses.")).toBeInTheDocument();
  });
});
