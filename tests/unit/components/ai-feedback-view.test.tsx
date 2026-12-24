import { afterEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/lib/actions/practice", () => ({ retryFeedbackAction: vi.fn() }));

import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { retryFeedbackAction } from "@/lib/actions/practice";

const JOB = "33333333-3333-4333-8333-333333333333";

afterEach(() => {
  vi.useRealTimers();
  refresh.mockReset();
  vi.mocked(retryFeedbackAction).mockReset();
});

const evaluation = {
  id: "11111111-1111-4111-8111-111111111111",
  review: null,
  label: "AI-generated practice evaluation",
  overallConfidence: "low" as const,
  createdAt: "2026-10-19T00:00:00Z",
  feedback: { observation: "Most stories end with a plan.", evidence: "Story 2.", impact: "Shows action.", improvementAction: "Add an outcome.", recommendedPractice: "Write three endings." },
  dimensions: [{ id: "action", name: "Action toward the goal", rating: "needs_attention" as const, confidence: "low" as const, evidence: ["he waits"], note: "Few stories act." }],
};

describe("AiFeedbackView", () => {
  it("labels feedback as an AI practice evaluation that says nothing about selection", () => {
    render(<AiFeedbackView state={{ status: "ready", evaluation }} />);
    expect(screen.getByText("AI-generated practice evaluation.")).toBeInTheDocument();
    expect(screen.getByText(/not an SSB assessment and says nothing about selection/)).toBeInTheDocument();
  });

  it("shows ratings as words (never a number) with their evidence and confidence", () => {
    const { container } = render(<AiFeedbackView state={{ status: "ready", evaluation }} />);
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByText("“he waits”")).toBeInTheDocument();
    expect(screen.getAllByText("Low confidence — based on little evidence").length).toBeGreaterThan(0);
    expect(container.textContent).not.toMatch(/\d+\s*%/);
    expect(screen.getByRole("heading", { name: "Observed practice patterns" })).toBeInTheDocument();
  });

  it("explains pending, unavailable and empty states without losing the answers", () => {
    const { rerender } = render(<AiFeedbackView state={{ status: "pending" }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Your answers are saved");
    rerender(<AiFeedbackView state={{ status: "unavailable" }} />);
    expect(screen.getByText("AI feedback isn't available for this attempt")).toBeInTheDocument();
    expect(screen.getByText(/Your answers are saved/)).toBeInTheDocument();
    expect(screen.queryByText(/mentor/i)).not.toBeInTheDocument(); // a student may have no mentor
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<AiFeedbackView state={{ status: "none" }} audience="mentor" />);
    expect(screen.getByText("No feedback for this attempt")).toBeInTheDocument();
  });

  it("offers Try again when feedback failed for good, and re-reads the page once it is queued", async () => {
    vi.mocked(retryFeedbackAction).mockResolvedValue({ ok: true, data: { status: "queued" } });
    render(<AiFeedbackView state={{ status: "unavailable", retry: { jobId: JOB, triesLeft: 2 } }} />);
    expect(screen.getByText("We couldn't prepare feedback this time")).toBeInTheDocument();
    expect(screen.getByText("2 tries left for this attempt.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
    expect(retryFeedbackAction).toHaveBeenCalledWith(JOB);
  });

  it("keeps the button and explains when trying again is refused or the network drops", async () => {
    vi.mocked(retryFeedbackAction).mockResolvedValueOnce({ ok: false, error: { code: "validation_error", message: "You've already tried 3 times for this attempt. Your answers are saved." } });
    render(<AiFeedbackView state={{ status: "unavailable", retry: { jobId: JOB, triesLeft: 1 } }} />);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("already tried 3 times");
    vi.mocked(retryFeedbackAction).mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("couldn't reach the server"));
    expect(screen.getByRole("button", { name: "Try again" })).toBeEnabled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("no Try again once the tries are used up, and never for a mentor", () => {
    const { rerender } = render(<AiFeedbackView state={{ status: "unavailable", retry: { jobId: JOB, triesLeft: 0 } }} />);
    expect(screen.getByText("AI feedback isn't available for this attempt")).toBeInTheDocument();
    expect(screen.getByText(/We tried several times/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(<AiFeedbackView state={{ status: "unavailable", retry: { jobId: JOB, triesLeft: 2 } }} audience="mentor" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("The answers are saved; review them yourself below.")).toBeInTheDocument();
  });

  it("when checking stops, says it's still preparing and Check again starts another round", () => {
    vi.useFakeTimers();
    render(
      <>
        <PendingRefresh active intervalMs={1000} maxMs={3000} />
        <AiFeedbackView state={{ status: "pending" }} />
      </>,
    );
    expect(screen.queryByRole("button", { name: "Check again" })).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(3000));
    expect(refresh).toHaveBeenCalledTimes(3);
    act(() => vi.advanceTimersByTime(1000));
    expect(refresh).toHaveBeenCalledTimes(3); // stopped
    expect(screen.getByText("Still preparing. It's taking longer than usual.")).toBeInTheDocument();
    act(() => fireEvent.click(screen.getByRole("button", { name: "Check again" })));
    expect(refresh).toHaveBeenCalledTimes(4); // checks at once
    expect(screen.queryByRole("button", { name: "Check again" })).not.toBeInTheDocument();
    act(() => vi.advanceTimersByTime(1000));
    expect(refresh).toHaveBeenCalledTimes(5); // ...and polls again
  });
});
