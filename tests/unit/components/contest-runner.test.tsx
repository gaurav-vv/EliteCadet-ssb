// The weekly contest attempt (audit items 6, 7 and 8): per-question saving that never shows
// "Saved" for an unsaved pick, a finish confirmation that takes focus, and spoken time warnings.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";

const nav = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/lib/actions/contests", () => ({ answerContestAction: vi.fn(), finishContestAction: vi.fn() }));

import { ContestRunner } from "@/components/contests/contest-runner";
import { answerContestAction, finishContestAction } from "@/lib/actions/contests";
import type { ContestQuestion, ContestSheet } from "@/types/contests";

const NOW = Date.parse("2026-12-26T04:30:00Z");
const question = (n: number): ContestQuestion => ({
  key: `ct-00${n}`,
  number: n,
  prompt: `Question prompt ${n}`,
  options: [
    { id: "a", label: `Option A${n}` },
    { id: "b", label: `Option B${n}` },
  ],
  selected: null,
  correct: null,
  correctOptionId: null,
  topic: null,
  solution: null,
});

function sheet(secondsLeft = 18 * 60, count = 3): ContestSheet {
  return {
    contest: {
      id: "11111111-1111-4111-8111-111111111111",
      number: 3,
      startsAt: "2026-12-25T18:30:00Z",
      endsAt: "2026-12-27T18:30:00Z",
      durationSeconds: 1800,
      questionCount: count,
      state: "open",
      participants: 0,
      entry: { startedAt: "2026-12-26T04:18:00Z", deadline: new Date(NOW + secondsLeft * 1000).toISOString(), finished: false, answered: 0, score: null, seconds: null, rank: null },
    },
    questions: Array.from({ length: count }, (_, i) => question(i + 1)),
  };
}

type Answer = Awaited<ReturnType<typeof answerContestAction>>;
const deferred = () => {
  let resolve!: (v: Answer) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<Answer>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};
const flush = () => act(async () => {});
const status = () => screen.getByRole("status").textContent ?? "";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => vi.useRealTimers());

describe("ContestRunner saving", () => {
  it("shows Saving… then Saved, and announces it", async () => {
    const d = deferred();
    vi.mocked(answerContestAction).mockReturnValue(d.promise);
    render(<ContestRunner sheet={sheet()} serverNowMs={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: /Option A1/ }));
    expect(screen.getByRole("button", { name: /Option A1/ })).toHaveTextContent("Saving…");
    await act(async () => d.resolve({ ok: true, data: { answered: 1 } }));
    expect(screen.getByRole("button", { name: /Option A1/ })).toHaveTextContent("Saved");
    expect(status()).toBe("Answer saved.");
  });

  it("a slow failed save never undoes a newer pick", async () => {
    const first = deferred();
    const second = deferred();
    vi.mocked(answerContestAction).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    render(<ContestRunner sheet={sheet()} serverNowMs={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: /Option A1/ }));
    fireEvent.click(screen.getByRole("button", { name: /Option B1/ }));
    await act(async () => second.resolve({ ok: true, data: { answered: 1 } }));
    await act(async () => first.resolve({ ok: false, error: { code: "validation_error", message: "Pick one of the options shown." } }));
    expect(screen.getByRole("button", { name: /Option B1/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: /Option B1/ })).toHaveTextContent("Saved");
    expect(screen.queryByText("Pick one of the options shown.")).not.toBeInTheDocument();
  });

  it("keeps a pick that failed on a bad connection, retries it, and offers Retry", async () => {
    vi.mocked(answerContestAction).mockRejectedValue(new Error("offline"));
    render(<ContestRunner sheet={sheet()} serverNowMs={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: /Option A1/ }));
    await flush();
    const option = screen.getByRole("button", { name: /Option A1/ });
    expect(option).toHaveAttribute("aria-pressed", "true");
    expect(option).toHaveTextContent("Not saved yet");
    expect(option).not.toHaveTextContent(/^.*Saved$/);
    expect(screen.getByText("Not saved yet. Retrying…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();

    // Two automatic retries, then it asks the student.
    await act(async () => vi.advanceTimersByTime(2000));
    await act(async () => vi.advanceTimersByTime(5000));
    expect(answerContestAction).toHaveBeenCalledTimes(3);
    expect(screen.getByText("Not saved yet. Check your connection, then tap Retry.")).toBeInTheDocument();

    vi.mocked(answerContestAction).mockResolvedValue({ ok: true, data: { answered: 1 } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Retry" })));
    expect(screen.getByRole("button", { name: /Option A1/ })).toHaveTextContent("Saved");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("keeps each question's error with that question", async () => {
    vi.mocked(answerContestAction).mockResolvedValueOnce({ ok: false, error: { code: "validation_error", message: "Pick one of the options shown." } });
    render(<ContestRunner sheet={sheet()} serverNowMs={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: /Option A1/ }));
    await flush();
    expect(screen.getByText("Pick one of the options shown.")).toBeInTheDocument();
    // The refused pick is rolled back to what the server holds (nothing).
    expect(screen.getByRole("button", { name: /Option A1/ })).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.queryByText("Pick one of the options shown.")).not.toBeInTheDocument();
  });
});

describe("ContestRunner navigation and finishing", () => {
  it("moves focus to the question after Next or a map tap", () => {
    render(<ContestRunner sheet={sheet()} serverNowMs={NOW} />);
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Question prompt 2");
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 1 }));
    fireEvent.click(screen.getByRole("button", { name: "Question 3, not answered" }));
    expect(document.activeElement).toHaveTextContent("Question prompt 3");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("opens the finish confirmation in place, focuses Yes, and Escape gives focus back", () => {
    render(<ContestRunner sheet={sheet()} serverNowMs={NOW} />);
    const early = screen.getByRole("button", { name: "Finish early" });
    fireEvent.click(early);
    const dialog = screen.getByRole("alertdialog");
    expect(dialog).toHaveAccessibleDescription(/can't change answers after finishing/);
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Yes, finish" }));
    // Only one filled action while confirming: the Previous/Next row is replaced.
    expect(screen.queryByRole("button", { name: "Next" })).not.toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(early);
  });

  it("returns focus to Finish contest on the last question", () => {
    render(<ContestRunner sheet={sheet(18 * 60, 1)} serverNowMs={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: "Finish contest" }));
    fireEvent.click(screen.getByRole("button", { name: "Keep going" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Finish contest" }));
  });

  it("finishes and goes to the contest page", async () => {
    vi.mocked(finishContestAction).mockResolvedValue({ ok: true, data: {} as never });
    render(<ContestRunner sheet={sheet()} serverNowMs={NOW} />);
    fireEvent.click(screen.getByRole("button", { name: "Finish early" }));
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Yes, finish" })));
    expect(nav.push).toHaveBeenCalledWith("/student/practice/contests");
  });
});

describe("ContestRunner time", () => {
  it("announces 5 minutes, 1 minute and time's up, then finishes", async () => {
    vi.mocked(finishContestAction).mockResolvedValue({ ok: true, data: {} as never });
    render(<ContestRunner sheet={sheet(5 * 60 + 2)} serverNowMs={NOW} />);
    await act(async () => vi.advanceTimersByTime(3000));
    expect(status()).toBe("5 minutes left.");
    await act(async () => vi.advanceTimersByTime(4 * 60_000));
    expect(status()).toBe("1 minute left.");
    await act(async () => vi.advanceTimersByTime(60_000));
    expect(status()).toBe("Time's up. Finishing your contest now.");
    expect(finishContestAction).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(1500));
    expect(finishContestAction).toHaveBeenCalledTimes(1);
    expect(nav.push).toHaveBeenCalledWith("/student/practice/contests");
  });

  it("still goes to the results when finishing fails after the deadline (the server has scored it)", async () => {
    vi.mocked(finishContestAction).mockRejectedValue(new Error("offline"));
    render(<ContestRunner sheet={sheet(1)} serverNowMs={NOW} />);
    await act(async () => vi.advanceTimersByTime(1000));
    await act(async () => vi.advanceTimersByTime(1500));
    expect(nav.push).toHaveBeenCalledWith("/student/practice/contests");
  });
});
