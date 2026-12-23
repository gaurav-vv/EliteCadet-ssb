// Integration: a timed psychology test survives a reload (audit item 4). The
// answers are kept on the device under the student's id, the run resumes
// with the time still running, and the same submission key is reused so a
// retry never files a second attempt.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

const submit = vi.hoisted(() => vi.fn());
vi.mock("@/lib/actions/practice", () => ({ submitAttemptAction: submit }));

import { PracticeSession } from "@/components/practice/practice-session";
import type { PsychologyActivity } from "@/lib/practice/activities";

const ITEMS = [
  { id: "sdt-1", prompt: "What do your parents think of you?" },
  { id: "sdt-2", prompt: "What do your teachers think of you?" },
];
const SUMMARY = { testType: "sdt", title: "SDT — Self-Description", description: "Describe yourself from five points of view." } as unknown as PsychologyActivity;
const T0 = Date.UTC(2026, 11, 24, 10, 0, 0);

function renderSession(ownerId = "student-1") {
  return render(<PracticeSession testType="sdt" summary={SUMMARY} items={ITEMS} timing={{ mode: "budget", totalSeconds: 900 }} ownerId={ownerId} />);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  window.localStorage.clear();
  window.sessionStorage.clear();
  submit.mockReset().mockResolvedValue({ ok: true, data: { id: "a1", correct: null, total: 2, submittedAt: "t" } });
});
afterEach(() => vi.useRealTimers());

describe("PracticeSession resume", () => {
  it("resumes after a reload with the time still running and the answers kept", async () => {
    const first = renderSession();
    fireEvent.click(screen.getByRole("button", { name: /Start SDT/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Your response to item 1" }), { target: { value: "Hard-working and honest." } });
    // The leave-page warning is on while the test runs.
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    first.unmount();

    // Five minutes later the page is opened again.
    vi.setSystemTime(T0 + 300_000);
    renderSession();
    expect(screen.getByRole("heading", { name: "You have a test in progress" })).toBeInTheDocument();
    expect(screen.getByText(/You answered 1 of 2/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Start SDT/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume test" }));
    expect(screen.getByText(/10:00 left/)).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Your response to item 1" })).toHaveValue("Hard-working and honest.");

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Finish now" }));
    });
    expect(submit).toHaveBeenCalledTimes(1);
    const [, , key, answers] = submit.mock.calls[0];
    expect(typeof key).toBe("string");
    expect(answers).toEqual([
      { key: "sdt-1", response: "Hard-working and honest." },
      { key: "sdt-2", response: "" },
    ]);
    expect(screen.getByRole("heading", { name: "Submitted" })).toBeInTheDocument();
    // A sent test leaves no draft behind.
    expect(Object.keys(window.localStorage).filter((k) => k.startsWith("ec-draft"))).toEqual([]);
  });

  it("sends the answers straight away if the time ran out while away", async () => {
    const first = renderSession();
    fireEvent.click(screen.getByRole("button", { name: /Start SDT/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Your response to item 1" }), { target: { value: "Calm." } });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    first.unmount();

    vi.setSystemTime(T0 + 2_000_000);
    renderSession();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Resume test" }));
    });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0][3][0]).toEqual({ key: "sdt-1", response: "Calm." });
  });

  it("never shows one student's draft to another on the same phone", () => {
    const first = renderSession("student-1");
    fireEvent.click(screen.getByRole("button", { name: /Start SDT/ }));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    first.unmount();
    renderSession("student-2");
    expect(screen.queryByRole("heading", { name: "You have a test in progress" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Start SDT/ })).toBeInTheDocument();
  });

  it("keeps the submission key and the answers when sending fails, and retries with the same key", async () => {
    submit.mockResolvedValueOnce({ ok: false, error: { code: "network", message: "We couldn't reach the server." } });
    renderSession();
    fireEvent.click(screen.getByRole("button", { name: /Start SDT/ }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Finish now" }));
    });
    expect(screen.getByText("We couldn't reach the server.")).toBeInTheDocument();
    // Still guarded: the answers haven't been sent.
    const unload = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(unload);
    expect(unload.defaultPrevented).toBe(true);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    });
    expect(submit).toHaveBeenCalledTimes(2);
    expect(submit.mock.calls[1][2]).toBe(submit.mock.calls[0][2]);
  });
});
