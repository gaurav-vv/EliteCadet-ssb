// Home and the Practice centre (audit items 11, 14, 15): failures show "—" with a retry instead
// of zeros or "all done", new students see what starts each number, students without an academy
// see a practice number instead of mentor reviews, and a live contest is promoted.
import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

import { PracticeCentre } from "@/components/practice/practice-centre";
import { StudentHome } from "@/components/student/student-home";
import type { ContestSummary } from "@/types/contests";
import type { StudentDashboard } from "@/types/dashboards";

const NOW = "2026-12-26T04:30:00.000Z";
const summary = { reviewedCount: 0, avgScorePct: null, sessionsPresent: 0, sessionsAbsent: 0, attendancePct: null, contentCompleted: 0, lastSubmissionAt: null };
const dim = (state: string) => ({ id: "psychology", name: "Psychology", state, confidence: "low", evidence: [], next: null });

function dash(over: Partial<StudentDashboard> = {}): StudentDashboard {
  return {
    firstName: "Asha",
    summary,
    nextSession: null,
    recommendations: [],
    recentActivity: [],
    mission: null,
    today: [],
    readiness: { dimensions: [dim("not_enough_evidence")], generatedAt: NOW } as StudentDashboard["readiness"],
    streakDays: 0,
    stepsIncomplete: false,
    hasAcademy: true,
    problemsSolved: null,
    contest: null,
    ...over,
  };
}

const contest = (over: Partial<ContestSummary> = {}): ContestSummary => ({
  id: "11111111-1111-4111-8111-111111111111",
  number: 3,
  startsAt: "2026-12-25T18:30:00.000Z",
  endsAt: "2026-12-27T18:30:00.000Z",
  durationSeconds: 1800,
  questionCount: 20,
  state: "open",
  participants: 4,
  entry: null,
  ...over,
});

describe("StudentHome", () => {
  it("shows a new student what starts each number, never a row of zeros", () => {
    render(<StudentHome d={dash()} nowIso={NOW} />);
    expect(screen.getByText("Answer one question to start a streak.")).toBeInTheDocument();
    expect(screen.getByText("Submit an assessment to get your first review.")).toBeInTheDocument();
    expect(screen.getByText(/Finish your starting-point check/)).toBeInTheDocument();
    expect(screen.queryByText("0 days")).not.toBeInTheDocument();
    expect(screen.queryByText(/0 of 7/)).not.toBeInTheDocument();
    expect(screen.getByText(/You're all done for today/)).toBeInTheDocument();
  });

  it("shows failed values as — with a retry, and never says 'all done' when the steps failed", () => {
    render(<StudentHome d={dash({ streakDays: null, readiness: null, stepsIncomplete: true })} nowIso={NOW} />);
    expect(screen.getAllByText("Couldn't load.")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: "Try again" }).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText("We couldn't load today's steps. Please try again.")).toBeInTheDocument();
    expect(screen.queryByText(/You're all done for today/)).not.toBeInTheDocument();
  });

  it("shows real numbers once there are some", () => {
    render(<StudentHome d={dash({ streakDays: 4, summary: { ...summary, reviewedCount: 2 }, readiness: { dimensions: [dim("strong"), dim("improving"), dim("developing")], generatedAt: NOW } as StudentDashboard["readiness"] })} nowIso={NOW} />);
    expect(screen.getByText("4 days")).toBeInTheDocument();
    expect(screen.getByText("Reviews from your mentor")).toBeInTheDocument();
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
  });

  it("shows problems solved instead of mentor reviews for a student with no academy", () => {
    render(<StudentHome d={dash({ hasAcademy: false, problemsSolved: 9 })} nowIso={NOW} />);
    expect(screen.queryByText(/from your mentor/)).not.toBeInTheDocument();
    expect(screen.getByText("Problems solved")).toBeInTheDocument();
    expect(screen.getByText("9")).toBeInTheDocument();
  });

  it("adds the open weekly contest as a step", () => {
    render(<StudentHome d={dash({ contest: contest() })} nowIso={NOW} />);
    const steps = screen.getByRole("region", { name: "What to do next" });
    expect(within(steps).getByText("Weekly contest #3 is open")).toBeInTheDocument();
    expect(within(steps).getByRole("link", { name: /Go to the contest/ })).toHaveAttribute("href", "/student/practice/contests");
  });
});

describe("PracticeCentre", () => {
  const journey = {
    bySlug: {},
    overall: { done: 3, total: 10 },
    days: [],
    mission: { dayNumber: 1, title: "OIR Practice", href: "/student/practice/day-1/oir-practice", done: 3, total: 10 },
  };
  const base = { journey, streak: 2, today: "2026-12-26", nowMs: Date.parse(NOW) } as const;

  it("moves a contest the student can start under the Up next card, as the one warm highlight", () => {
    const { container } = render(<PracticeCentre {...base} contest={contest()} />);
    expect(screen.getByText("Open now · Start here")).toBeInTheDocument();
    expect(screen.queryByText("Up next · Start here")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Go to the contest/ })).toHaveAttribute("href", "/student/practice/contests");
    expect(screen.getByRole("link", { name: /Continue/ })).toHaveAttribute("data-variant", "outline");
    // The banner isn't repeated in the problem set section.
    expect(container.querySelectorAll('a[href="/student/practice/contests"]')).toHaveLength(1);
  });

  it("links a contest in progress straight to the attempt", () => {
    const entry = { startedAt: NOW, deadline: "2026-12-26T05:00:00.000Z", finished: false, answered: 5, score: null, seconds: null, rank: null };
    render(<PracticeCentre {...base} contest={contest({ entry })} />);
    expect(screen.getByRole("link", { name: /Resume the contest/ })).toHaveAttribute("href", "/student/practice/contests/11111111-1111-4111-8111-111111111111");
  });

  it("keeps the Up next card as the highlight when the contest isn't live", () => {
    render(<PracticeCentre {...base} contest={contest({ state: "upcoming" })} />);
    expect(screen.getByText("Up next · Start here")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Continue/ })).toHaveAttribute("data-variant", "default");
  });

  it("shows a streak that couldn't load as — with a retry", () => {
    render(<PracticeCentre {...base} streak={null} contest={null} />);
    expect(screen.getByText("Couldn't load.")).toBeInTheDocument();
  });
});
