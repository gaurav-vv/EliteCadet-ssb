import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

import { BriefingFactsView, BriefingSummaryView } from "@/components/briefing/briefing-view";
import { FeedbackView } from "@/components/assessments/feedback-view";
import { RatingFields, draftsFrom, type RatingDraft } from "@/components/mentor/assessments/rating-fields";
import { toFacts } from "@/lib/server/briefing/service";
import type { Briefing } from "@/types/briefing";

const facts = toFacts({
  student: { first_name: "Asha", entry_scheme: "cds", self_reported_stage: "final_stretch" },
  mentor_reviews: [{ assessment: "GTO planning", score_pct: 70, reviewed_on: "2026-10-12", ratings: [{ dimension: "gto", rating: "developing", recommendation: "List material" }] }],
  ai_practice_feedback: [],
  activity_28d: { timed_tests: 3 },
  awaiting_mentor_review: 2,
});
const briefing = (over: Partial<Briefing>): Briefing => ({ id: "b", studentId: "s", studentName: "Asha Rao", status: "ready", facts, summary: { overview: "Asha practises steadily.", focusPoints: [{ point: "Plan with every material", evidence: "GTO review: developing" }], questions: ["How would you use the rope?"] }, label: "AI-prepared briefing", createdAt: "2026-10-19T04:00:00Z", ...over });

describe("briefing", () => {
  it("labels the AI summary and ties each point to its evidence", () => {
    render(<BriefingSummaryView briefing={briefing({})} />);
    expect(screen.getByText("AI-prepared briefing")).toBeInTheDocument();
    expect(screen.getByText(/from GTO review: developing/)).toBeInTheDocument();
    expect(screen.getByText(/not an assessment of the student/)).toBeInTheDocument();
  });

  it("says so when the summary is still coming or unavailable", () => {
    const { rerender } = render(<BriefingSummaryView briefing={briefing({ status: "preparing", summary: null })} />);
    expect(screen.getByText(/The facts below are ready now/)).toBeInTheDocument();
    rerender(<BriefingSummaryView briefing={briefing({ status: "unavailable", summary: null })} />);
    expect(screen.getByText(/isn.t available right now/)).toBeInTheDocument();
  });

  it("shows the gathered facts, including empty sections honestly", () => {
    render(<BriefingFactsView facts={facts} />);
    expect(screen.getByText(/Entry: CDS/)).toBeInTheDocument();
    expect(screen.getByText(/final stretch/)).toBeInTheDocument();
    expect(screen.getByText("2 submissions waiting for a mentor review")).toBeInTheDocument();
    expect(screen.getByText("GTO: developing")).toBeInTheDocument();
    expect(screen.getByText("3 timed tests")).toBeInTheDocument();
    expect(screen.getByText("0 AI interviews")).toBeInTheDocument();
    expect(screen.getByText("No AI practice feedback yet.")).toBeInTheDocument();
  });
});

describe("structured mentor feedback", () => {
  it("puts the assessment's area first and reveals evidence and recommendation once rated", () => {
    let drafts: RatingDraft[] = draftsFrom([], "gto");
    expect(drafts.map((d) => d.dimension)[0]).toBe("gto");
    const { rerender } = render(<RatingFields drafts={drafts} onChange={(d) => (drafts = d)} />);
    expect(screen.queryByLabelText("What you saw")).toBeNull();
    fireEvent.click(screen.getAllByLabelText("Developing")[0]);
    rerender(<RatingFields drafts={drafts} onChange={(d) => (drafts = d)} />);
    expect(drafts[0].rating).toBe("developing");
    expect(screen.getByLabelText("What you saw")).toBeInTheDocument();
    expect(screen.getByLabelText("Recommendation")).toBeInTheDocument();
  });

  it("shows the student each rating with what was seen and what to do next", () => {
    render(<FeedbackView maxScore={10} feedback={{ id: "f", mentorName: "Maj. R", score: 7, strengths: "Roles", improvementAreas: "Rope", comments: null, status: "reviewed", reviewedAt: "2026-10-12T06:00:00Z", dimensions: [{ dimension: "gto", rating: "developing", evidence: "Missed the helper rope", recommendation: "List the material first" }] }} />);
    expect(screen.getByText("Mentor evaluation by area")).toBeInTheDocument();
    expect(screen.getByText("· Developing", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Missed the helper rope")).toBeInTheDocument();
    expect(screen.getByText("List the material first")).toBeInTheDocument();
  });
});
