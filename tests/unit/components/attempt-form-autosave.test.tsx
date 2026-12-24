// AttemptForm saves a draft on its own a moment after typing stops (audit item 4),
// through the same saveAttemptAction as the Save draft button.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({ save: vi.fn(), refresh: vi.fn() }));
vi.mock("@/lib/actions/assessments", () => ({ saveAttemptAction: h.save }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: h.refresh, push: vi.fn() }) }));

import { AttemptForm } from "@/components/student/assessments/attempt-form";

const QUESTIONS = [
  { id: "q1", prompt: "Why do you want to join?" },
  { id: "q2", prompt: "Describe a time you led a team." },
] as never;

beforeEach(() => {
  vi.useFakeTimers();
  h.save.mockReset().mockResolvedValue({ ok: true });
});
afterEach(() => vi.useRealTimers());

describe("AttemptForm autosave", () => {
  it("saves a draft two seconds after typing stops, and warns before leaving until then", async () => {
    render(<AttemptForm assessmentId="as1" questions={QUESTIONS} initial={[]} />);
    fireEvent.change(screen.getByLabelText(/Why do you want to join/), { target: { value: "To serve" } });
    fireEvent.change(screen.getByLabelText(/Why do you want to join/), { target: { value: "To serve the nation" } });
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    expect(h.save).not.toHaveBeenCalled();

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(h.save).toHaveBeenCalledTimes(1);
    expect(h.save).toHaveBeenCalledWith(
      "as1",
      [
        { questionId: "q1", answer: "To serve the nation" },
        { questionId: "q2", answer: "" },
      ],
      false,
    );
    expect(screen.getByText("All changes saved.")).toBeInTheDocument();
    const after = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });

  it("keeps the answers and says so when an autosave fails", async () => {
    h.save.mockResolvedValueOnce({ ok: false, error: { code: "network", message: "offline" } });
    render(<AttemptForm assessmentId="as1" questions={QUESTIONS} initial={[]} />);
    fireEvent.change(screen.getByLabelText(/Describe a time/), { target: { value: "Led the NCC drill" } });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(screen.getByText(/Not saved yet/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Describe a time/)).toHaveValue("Led the NCC drill");
  });

  it("Save draft waits for an autosave already on its way, so older text never lands last", async () => {
    let release: (v: { ok: boolean }) => void = () => undefined;
    h.save.mockImplementationOnce(() => new Promise((resolve) => (release = resolve)));
    render(<AttemptForm assessmentId="as1" questions={QUESTIONS} initial={[]} />);
    const box = screen.getByLabelText(/Why do you want to join/);
    fireEvent.change(box, { target: { value: "To serve" } });
    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(h.save).toHaveBeenCalledTimes(1);
    fireEvent.change(box, { target: { value: "To serve the nation" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    });
    // The explicit save is held until the slower autosave has finished.
    expect(h.save).toHaveBeenCalledTimes(1);
    await act(async () => {
      release({ ok: true });
    });
    expect(h.save).toHaveBeenCalledTimes(2);
    expect(h.save).toHaveBeenLastCalledWith(
      "as1",
      [
        { questionId: "q1", answer: "To serve the nation" },
        { questionId: "q2", answer: "" },
      ],
      false,
    );
  });

  it("shows one question at a time with Step N of M, and the last step opens the submit dialog", async () => {
    render(<AttemptForm assessmentId="as1" questions={QUESTIONS} initial={[]} />);
    expect(screen.getByText("Step 1 of 2")).toBeInTheDocument();
    expect(screen.getByLabelText(/Why do you want to join/)).toBeVisible();
    expect(screen.getByLabelText(/Describe a time/)).not.toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByText("Step 2 of 2")).toBeInTheDocument();
    expect(screen.getByLabelText(/Describe a time/)).toBeVisible();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Review and submit" }));
    });
    expect(screen.getByText(/2 questions are still unanswered/)).toBeInTheDocument();
    expect(h.save).not.toHaveBeenCalled();
  });
});
