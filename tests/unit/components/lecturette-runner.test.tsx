import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/lib/actions/practice", () => ({ submitAttemptAction: vi.fn() }));

import { LecturetteRunner } from "@/components/practice/lecturette-runner";
import { submitAttemptAction } from "@/lib/actions/practice";

const topics = [
  { key: "lec-e-1", prompt: "My favourite sport" },
  { key: "lec-m-3", prompt: "Water conservation in India" },
  { key: "lec-m-4", prompt: "Disaster management" },
  { key: "lec-h-1", prompt: "Cyber security" },
];

beforeEach(() => vi.useFakeTimers());
// The countdown ticks once a second, each tick scheduled after the last render.
const tick = async (seconds: number) => {
  for (let i = 0; i < seconds; i++) {
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
  }
};
afterEach(() => vi.useRealTimers());

describe("LecturetteRunner", () => {
  it("runs choose → prepare → speak → recap and submits the plan, recap and speaking time", async () => {
    vi.mocked(submitAttemptAction).mockResolvedValue({ ok: true, data: { id: "a1", correct: null, total: 1, submittedAt: "t" } });
    render(<LecturetteRunner topics={topics} />);
    expect(screen.getByText("Step 1 of 4 · Pick a topic")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Water conservation in India/ }));
    expect(screen.getByText("Step 2 of 4 · Preparation")).toBeInTheDocument();
    expect(screen.getByText("Step 2 of 4 · Prepare")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Your notes/), { target: { value: "Intro: water stress" } });
    // Preparation ends on its own after three minutes.
    await tick(180);
    expect(screen.getByText("Step 3 of 4 · Speak aloud now")).toBeInTheDocument();
    await tick(155);
    expect(screen.getByText(/30 seconds left/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "I've finished" }));
    expect(screen.getByText(/You spoke for 2:35/)).toBeInTheDocument();
    expect(screen.getByText("Step 4 of 4 · Recap and submit")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("What I said"), { target: { value: "Rainwater harvesting and drip irrigation." } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Submit for feedback" }));
    });
    const [slug, mode, , answers] = vi.mocked(submitAttemptAction).mock.calls[0];
    expect([slug, mode]).toEqual(["lecturette", "test"]);
    expect(answers).toEqual([{ key: "lec-m-3", response: "PREPARATION NOTES\nIntro: water stress\n\nWHAT I SAID\nRainwater harvesting and drip irrigation.\n\nSPEAKING TIME: 2 min 35 s" }]);
    expect(nav.push).toHaveBeenCalledWith("/student/practice/lecturette/results/a1");
  });

  it("stops the talk on its own if it runs well over time", async () => {
    render(<LecturetteRunner topics={topics} />);
    fireEvent.click(screen.getByRole("button", { name: /Cyber security/ }));
    fireEvent.click(screen.getByRole("button", { name: "I'm ready to speak" }));
    await tick(215);
    expect(screen.getByText(/You spoke for 3:30/)).toBeInTheDocument();
  });

  it("keeps the notes and recap if submitting fails", async () => {
    vi.mocked(submitAttemptAction).mockRejectedValue(new TypeError("offline"));
    render(<LecturetteRunner topics={topics} />);
    fireEvent.click(screen.getByRole("button", { name: /My favourite sport/ }));
    fireEvent.click(screen.getByRole("button", { name: "I'm ready to speak" }));
    fireEvent.click(screen.getByRole("button", { name: "I've finished" }));
    fireEvent.change(screen.getByLabelText("What I said"), { target: { value: "Cricket teaches teamwork." } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Submit for feedback" }));
    });
    expect(screen.getByRole("alert")).toHaveTextContent(/couldn't reach the server/);
    expect(screen.getByLabelText("What I said")).toHaveValue("Cricket teaches teamwork.");
  });
});
