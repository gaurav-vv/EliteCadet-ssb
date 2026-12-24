import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn() }) }));
const post = vi.fn();
vi.mock("@/lib/actions/discussion", () => ({ postContributionAction: (...a: unknown[]) => post(...a), moveOnAction: vi.fn(async () => ({ ok: true })) }));

import { GdRoom } from "@/components/discussion/gd-room";
import type { GdView } from "@/types/discussion";

const base: GdView = {
  id: "s1",
  topic: "Online classes can replace classroom teaching.",
  maxTurns: 5,
  status: "active",
  createdAt: "2026-10-20T10:00:00Z",
  studentTurns: 1,
  waitingSince: null,
  feedback: { status: "none" },
  messages: [
    { id: "1", seq: 1, speaker: "moderator", body: "The topic is…", createdAt: "t" },
    { id: "2", seq: 2, speaker: "student", body: "Online helps reach.", createdAt: "t" },
    { id: "3", seq: 3, speaker: "arjun", body: "Many villages lack internet.", createdAt: "t" },
  ],
};

beforeEach(() => {
  post.mockReset();
  refresh.mockReset();
});

describe("Group Discussion room", () => {
  it("marks every AI participant as simulated, and shows which point the student is on", () => {
    render(<GdRoom view={base} />);
    expect(screen.getByText("Arjun").parentElement).toHaveTextContent("Simulated");
    expect(screen.getAllByText("Simulated")).toHaveLength(1);
    expect(screen.getByText("Your point 2 of 5")).toBeInTheDocument();
  });

  it("keeps the student's text if adding it fails", async () => {
    post.mockResolvedValueOnce({ ok: false, error: { message: "The discussion has moved on. Reload to see the latest — your text is still here." } });
    render(<GdRoom view={base} />);
    fireEvent.change(screen.getByLabelText(/Make one clear point/), { target: { value: "Hybrid works." } });
    fireEvent.click(screen.getByRole("button", { name: "Speak" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("still here"));
    expect(screen.getByLabelText(/Make one clear point/)).toHaveValue("Hybrid works.");
  });

  it("waits while the others respond, and the last point is labelled as such", () => {
    const { rerender } = render(<GdRoom view={{ ...base, waitingSince: new Date().toISOString() }} />);
    expect(screen.getByRole("status")).toHaveTextContent("The others are responding");
    expect(screen.queryByLabelText(/Make one clear point/)).toBeNull();
    rerender(<GdRoom view={{ ...base, studentTurns: 4 }} />);
    expect(screen.getByRole("button", { name: "Make my last point" })).toBeInTheDocument();
  });
});

describe("transcript for a mentor", () => {
  it("names the student's messages for the reader", async () => {
    const { GdTranscript } = await import("@/components/discussion/gd-room");
    render(<GdTranscript messages={base.messages} studentLabel="Student" />);
    expect(screen.getByText("Student")).toBeInTheDocument();
    expect(screen.queryByText("You")).toBeNull();
  });
});
