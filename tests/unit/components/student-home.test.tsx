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
    targetSsbDate: null,
    daysToTarget: null,
    journeyDays: null,
    focus: null,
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
    expect(screen.getAllByText(/Finish your starting-point check/).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText("0 days")).not.toBeInTheDocument();
    expect(screen.queryByText(/0 of 7/)).not.toBeInTheDocument();
    expect(screen.getByText(/You're all done for today/)).toBeInTheDocument();
  });

  it("shows failed values as — with a retry, and never says 'all done' when the steps failed", () => {
    render(<StudentHome d={dash({ streakDays: null, readiness: null, stepsIncomplete: true })} nowIso={NOW} />);
    expect(screen.getAllByText(/Couldn't load\./).length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByRole("button", { name: "Try again" }).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText("We couldn't load today's steps. Please try again.")).toBeInTheDocument();
    expect(screen.queryByText(/You're all done for today/)).not.toBeInTheDocument();
  });

  it("shows real numbers once there are some", () => {
    render(<StudentHome d={dash({ streakDays: 4, summary: { ...summary, reviewedCount: 2 }, readiness: { dimensions: [dim("strong"), dim("improving"), dim("developing")], generatedAt: NOW } as StudentDashboard["readiness"] })} nowIso={NOW} />);
    expect(screen.getByText("4 days")).toBeInTheDocument();
    expect(screen.getByText("Reviews from your mentor")).toBeInTheDocument();
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
    // Each area shows its state in words, not by colour alone.
    for (const word of ["Strong", "Improving", "Developing"]) expect(screen.getAllByText(word).length).toBeGreaterThanOrEqual(2); // in the legend and beside the area
    expect(screen.getByRole("img", { name: /Readiness by area: Psychology, strong/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "2 of 3 areas strong or improving" })).toBeInTheDocument();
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
    expect(within(steps).getByRole("link", { name: /Start/ })).toHaveAttribute("href", "/student/practice/contests");
    expect(within(steps).getByText(/Do this first · Practise/)).toBeInTheDocument();
  });

  it("shows how far through the practice set the first step is, and where it continues", () => {
    const mission = { dayNumber: 2, title: "Psychology", href: "/student/practice/day-2/wat", done: 12, total: 30 };
    render(<StudentHome d={dash({ mission, today: [{ title: "Continue Day 2: Psychology", reason: "12 of 30 done in this practice set.", href: mission.href }] as StudentDashboard["today"] })} nowIso={NOW} />);
    const steps = screen.getByRole("region", { name: "What to do next" });
    expect(within(steps).getByText(/Do this first · Day 2 · Psychology/)).toBeInTheDocument();
    expect(within(steps).getByRole("img", { name: "12 of 30 done in this practice set" })).toBeInTheDocument();
    expect(within(steps).getByRole("link", { name: /Continue at question 13/ })).toHaveAttribute("href", mission.href);
  });

  it("counts down to the saved SSB date, and asks for one when there is none", () => {
    const { unmount } = render(<StudentHome d={dash({ targetSsbDate: "2027-02-05", daysToTarget: 41 })} nowIso={NOW} />);
    expect(screen.getByText("41")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "6 weeks to go" })).toBeInTheDocument();
    expect(screen.getByText("days to go")).toBeInTheDocument();
    expect(screen.getByText("Fri 5 February 2027")).toBeInTheDocument();
    unmount();
    render(<StudentHome d={dash()} nowIso={NOW} />);
    expect(screen.getByText("When is your SSB?")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add date" })).toHaveAttribute("href", "/student/profile");
    expect(screen.queryByText("days to go")).not.toBeInTheDocument();
  });

  it("shows the five days with real progress and marks the current day", () => {
    const journeyDays = [
      { dayId: "day-1", dayNumber: 1, title: "Reporting & Screening", done: 10, total: 10 },
      { dayId: "day-2", dayNumber: 2, title: "Psychology", done: 42, total: 120 },
      { dayId: "day-3", dayNumber: 3, title: "GTO Tasks I", done: 0, total: 20 },
      { dayId: "day-4", dayNumber: 4, title: "GTO Tasks II & Interview", done: 0, total: 20 },
      { dayId: "day-5", dayNumber: 5, title: "Conference", done: 0, total: 0 },
    ];
    render(<StudentHome d={dash({ journeyDays, mission: { dayNumber: 2, title: "WAT", href: "/x", done: 42, total: 120 } })} nowIso={NOW} />);
    const track = screen.getByRole("list", { name: "The five SSB days" });
    expect(within(track).getByRole("link", { name: /Day 1: Reporting & Screening\. All done/ })).toHaveAttribute("href", "/student/practice/day-1");
    expect(within(track).getByRole("link", { name: /Day 2: Psychology\. 42 of 120 questions\. You are here/ })).toHaveAttribute("aria-current", "step");
    expect(within(track).getByRole("link", { name: /Day 5: Conference\. Guides and tasks/ })).toBeInTheDocument();
    expect(screen.getByText(/You're on Day 2/)).toBeInTheDocument();
  });

  it("shows a retry when the journey couldn't load", () => {
    render(<StudentHome d={dash({ journeyDays: null })} nowIso={NOW} />);
    expect(screen.getByText(/couldn't load your progress through the five days/)).toBeInTheDocument();
  });

  it("puts the area with the most to gain first, with its real next step", () => {
    const focus = { dimension: "interview", name: "Interview", state: "needs_attention", why: "x", action: { title: "Do a guided AI interview", reason: "y", href: "/student/practice/interview/ai" } } as StudentDashboard["focus"];
    render(<StudentHome d={dash({ focus, readiness: { dimensions: [dim("needs_attention")], generatedAt: NOW } as StudentDashboard["readiness"] })} nowIso={NOW} />);
    expect(screen.getByText("Most to gain · Interview")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Start" })).toHaveAttribute("href", "/student/practice/interview/ai");
    expect(screen.getByText(/not an SSB result/)).toBeInTheDocument();
  });

  it("greets a student who still has set-up to do as new, and leads with the starting-point check", () => {
    const today = [{ title: "Take the starting-point diagnostic", reason: "About 15 minutes.", href: "/student/diagnostic" }] as StudentDashboard["today"];
    render(<StudentHome d={dash({ today })} nowIso={NOW} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Welcome, Asha");
    expect(screen.getByText(/Start with a short check of where you are today/)).toBeInTheDocument();
  });

  it("lists recent activity, newest first, with a plain 'ago'", () => {
    const recentActivity = [{ id: "a", title: 'Feedback on "Self description"', detail: "Score 7/10", at: "2026-12-26T02:30:00.000Z", href: "/student/assessments/a" }];
    render(<StudentHome d={dash({ recentActivity })} nowIso={NOW} />);
    expect(screen.getByRole("link", { name: /Feedback on "Self description"/ })).toHaveAttribute("href", "/student/assessments/a");
    expect(screen.getByText("2 hours ago · Score 7/10")).toBeInTheDocument();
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
    expect(screen.getByText(/Do this first · Day 1/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Continue at question 4/ })).toHaveAttribute("data-variant", "default");
    // The contest that isn't live is a quiet row with its opening time, not a second highlight.
    expect(screen.getByText(/Weekly contest #3/)).toBeInTheDocument();
  });

  it("shows a streak that couldn't load as — with a retry", () => {
    render(<PracticeCentre {...base} streak={null} contest={null} />);
    expect(screen.getAllByText(/Couldn't load\./).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole("button", { name: "Try again" }).length).toBeGreaterThanOrEqual(1);
  });

  it("tells a new student to start, with no progress bar and no made-up resume point", () => {
    const fresh = { ...journey, overall: { done: 0, total: 10 }, mission: { dayNumber: 1, title: "OIR practice", href: "/x", done: 0, total: 10 } };
    render(<PracticeCentre {...base} streak={0} journey={fresh} contest={null} />);
    expect(screen.getByRole("link", { name: /^Start/ })).toHaveAttribute("href", "/x");
    expect(screen.queryByText(/You stopped at question/)).not.toBeInTheDocument();
    expect(screen.getByText(/Answer one question today to start a streak/)).toBeInTheDocument();
  });

  it("resumes at the next unanswered question and says what is saved", () => {
    render(<PracticeCentre {...base} contest={null} />);
    expect(screen.getByText(/You stopped at question 4\. Your 3 answers are saved\./)).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: /3 of 10 done/ }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("img", { name: "30% of the five days done" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Practised on each of the last 2 days" })).toBeInTheDocument();
  });

  it("shows open assessments with the next due date, and the diagnostic state", () => {
    const { unmount } = render(<PracticeCentre {...base} contest={null} assessments={{ count: 2, nextDueAt: "2026-12-28T12:00:00.000Z" }} diagnostic={{ takenAt: "2026-11-12T08:00:00.000Z", nextAllowedAt: "2026-12-30T08:00:00.000Z" }} />);
    expect(screen.getByText("2 open · next due Mon 28 Dec")).toBeInTheDocument();
    expect(screen.getByText("Taken 12 Nov. Retake opens 30 Dec.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See your results/ })).toHaveAttribute("href", "/student/diagnostic");
    unmount();
    render(<PracticeCentre {...base} contest={null} assessments={{ count: 0, nextDueAt: null }} diagnostic={{ takenAt: null, nextAllowedAt: null }} />);
    expect(screen.getByText(/Nothing open/)).toBeInTheDocument();
    expect(screen.getByText("Not taken yet. About 15 minutes.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Start the diagnostic/ })).toBeInTheDocument();
  });

  it("draws solved problems as a donut with the numbers beside it, and the activity grid from real days", () => {
    const stats = { solved: { easy: 9, medium: 6, hard: 2 }, total: { easy: 20, medium: 25, hard: 15 }, days: [{ day: "2026-12-26", count: 2 }] };
    render(<PracticeCentre {...base} contest={null} stats={stats} problems={[]} />);
    expect(screen.getByRole("img", { name: "17 of 60 problems solved" })).toBeInTheDocument();
    expect(screen.getByText("9 of 20")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /You answered problems on 1 of the last 5 weeks' days/ })).toBeInTheDocument();
  });

  it("shows assessments and diagnostic that couldn't load with a retry, not as empty", () => {
    render(<PracticeCentre {...base} contest={null} />);
    expect(screen.queryByText(/Nothing open/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/Couldn't load\./).length).toBeGreaterThanOrEqual(2);
  });
});
