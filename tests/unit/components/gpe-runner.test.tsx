import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/lib/actions/practice", () => ({ submitAttemptAction: vi.fn() }));

import { GpeRunner } from "@/components/practice/gpe-runner";
import { submitAttemptAction } from "@/lib/actions/practice";

const scenarios = [
  { key: "gpe-1", title: "Flood at Ramnagar", body: "You are 8 students… a family is stranded." },
  { key: "gpe-3", title: "Railway line at Daulatpur", body: "You are 9 students… a train passes at 16:40." },
];
const tick = async (seconds: number) => {
  for (let i = 0; i < seconds; i++) {
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
  }
};

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("GpeRunner", () => {
  it("reads for five minutes, writes for ten with the situation visible, then submits the plan", async () => {
    vi.mocked(submitAttemptAction).mockResolvedValue({ ok: true, data: { id: "g1", correct: null, total: 1, submittedAt: "t" } });
    render(<GpeRunner scenarios={scenarios} />);
    fireEvent.click(screen.getByRole("button", { name: "Railway line at Daulatpur" }));
    expect(screen.getByText("Reading time")).toBeInTheDocument();
    expect(screen.getByText("Step 2 of 3 · Read")).toBeInTheDocument();
    expect(screen.queryByLabelText("Your plan")).toBeNull();
    await tick(300);
    expect(screen.getByText(/a train passes at 16:40/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Your plan"), { target: { value: "1. Two of us stop the train with a red cloth; 2. first aid at the car." } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Submit plan for feedback" }));
    });
    const [slug, mode, , answers] = vi.mocked(submitAttemptAction).mock.calls[0];
    expect([slug, mode, answers]).toEqual(["gpe", "test", [{ key: "gpe-3", response: "1. Two of us stop the train with a red cloth; 2. first aid at the car." }]]);
    expect(nav.push).toHaveBeenCalledWith("/student/practice/gto/gpe/results/g1");
  });

  it("locks the plan when the ten minutes are up but still lets you hand it in", async () => {
    render(<GpeRunner scenarios={scenarios} />);
    fireEvent.click(screen.getByRole("button", { name: "Flood at Ramnagar" }));
    fireEvent.click(screen.getByRole("button", { name: "Start writing my plan" }));
    fireEvent.change(screen.getByLabelText("Your plan"), { target: { value: "Rescue the family first, then the ankle injury." } });
    await tick(600);
    expect(screen.getByText(/Time's up/)).toBeInTheDocument();
    expect(screen.getByText("Step 3 of 3 · Write your plan")).toBeInTheDocument();
    expect(screen.getByLabelText("Your plan")).toBeDisabled();
    expect(screen.getByRole("button", { name: "Submit plan for feedback" })).toBeEnabled();
  });
});
