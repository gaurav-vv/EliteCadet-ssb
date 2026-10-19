import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/actions/ai-reviews", () => ({ reviewAiEvaluationAction: vi.fn() }));

import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { reviewAiEvaluationAction } from "@/lib/actions/ai-reviews";
import { validateReview } from "@/lib/server/ai/reviews";
import type { AiEvaluation } from "@/types/ai";

const base: AiEvaluation = {
  id: "11111111-1111-4111-8111-111111111111",
  label: "AI-generated practice evaluation",
  overallConfidence: "medium",
  createdAt: "2026-10-19T00:00:00Z",
  feedback: { observation: "Most stories end with a plan.", evidence: "Story 2.", impact: "Shows action.", improvementAction: "Add an outcome.", recommendedPractice: "Write three endings." },
  dimensions: [
    { id: "action", name: "Action toward the goal", rating: "developing", confidence: "medium", evidence: [], note: "Some stories act." },
    { id: "outcome", name: "Outcome", rating: "strong", confidence: "medium", evidence: [], note: "Clear endings." },
  ],
  review: null,
};
const reviewed: AiEvaluation = { ...base, review: { verdict: "partly", note: "Your planning is better than this says.", mentorName: "Maj. Rao", updatedAt: "2026-10-19T06:00:00Z", overrides: [{ dimension: "action", rating: "strong", reason: "The hero plans first in three stories." }] } };

describe("mentor review of AI feedback", () => {
  it("shows the student their mentor's view first, and the corrected rating as final next to the AI's", () => {
    render(<AiFeedbackView state={{ status: "ready", evaluation: reviewed }} />);
    expect(screen.getByRole("heading", { name: "Your mentor's view" })).toBeInTheDocument();
    expect(screen.getByText("Maj. Rao: Agrees in part")).toBeInTheDocument();
    expect(screen.getByText("Mentor: Strong")).toBeInTheDocument();
    expect(screen.getByText("AI: Developing")).toBeInTheDocument();
    expect(screen.getByText("Mentor: The hero plans first in three stories.")).toBeInTheDocument();
    // The AI's evaluation is still shown in full.
    expect(screen.getByText("Most stories end with a plan.")).toBeInTheDocument();
  });

  it("offers the review form only to a reviewing mentor", () => {
    const { rerender } = render(<AiFeedbackView state={{ status: "ready", evaluation: base }} audience="mentor" />);
    expect(screen.queryByRole("form", { name: /Your review/ })).toBeNull();
    rerender(<AiFeedbackView state={{ status: "ready", evaluation: base }} audience="mentor" reviewable />);
    expect(screen.getByRole("form", { name: "Your review of this AI feedback" })).toBeInTheDocument();
    rerender(<AiFeedbackView state={{ status: "ready", evaluation: base }} reviewable />);
    expect(screen.queryByRole("form", { name: /Your review/ })).toBeNull();
  });

  it("sends corrections only for the ratings the mentor changed", async () => {
    vi.mocked(reviewAiEvaluationAction).mockResolvedValue({ ok: true, data: null });
    render(<AiFeedbackView state={{ status: "ready", evaluation: base }} audience="mentor" reviewable />);
    fireEvent.click(screen.getByLabelText("I agree in part"));
    fireEvent.change(screen.getByLabelText("Your rating for Action toward the goal"), { target: { value: "strong" } });
    fireEvent.change(screen.getByLabelText("Why"), { target: { value: "Plans first in three stories." } });
    fireEvent.change(screen.getByLabelText("Note for the student"), { target: { value: "Better than it says." } });
    fireEvent.click(screen.getByRole("button", { name: "Save review" }));
    await waitFor(() => expect(reviewAiEvaluationAction).toHaveBeenCalledWith(base.id, "partly", "Better than it says.", [{ dimension: "action", rating: "strong", reason: "Plans first in three stories." }]));
    expect(await screen.findByText("Review saved. The student can see it.")).toBeInTheDocument();
  });
});

describe("validateReview", () => {
  it("needs a note, ratings with reasons, and consistency with the verdict", () => {
    expect(validateReview("agree", "x", []).ok).toBe(false);
    expect(validateReview("maybe", "Looks fine", []).ok).toBe(false);
    expect(validateReview("disagree", "Not right", []).ok).toBe(false);
    expect(validateReview("agree", "Fine", [{ dimension: "action", rating: "strong", reason: "Because" }]).ok).toBe(false);
    expect(validateReview("partly", "Mixed", [{ dimension: "action", rating: "great", reason: "Because" }]).ok).toBe(false);
    expect(validateReview("partly", "Mixed", [{ dimension: "action", rating: "strong", reason: "" }]).ok).toBe(false);
    expect(validateReview("disagree", "  Not right  ", [{ dimension: "action", rating: "strong", reason: "Plans first" }, { dimension: "action", rating: "developing", reason: "dup" }])).toEqual({ ok: true, value: { verdict: "disagree", note: "Not right", overrides: [{ dimension: "action", rating: "strong", reason: "Plans first" }] } });
  });
});
