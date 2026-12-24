import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

const nav = vi.hoisted(() => ({ refresh: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
vi.mock("@/lib/actions/ai-mentor", () => ({ askAction: vi.fn(), retryAction: vi.fn(), rateAction: vi.fn(), escalateAction: vi.fn() }));

import { MentorChat } from "@/components/ai-mentor/mentor-chat";
import { askAction, escalateAction } from "@/lib/actions/ai-mentor";
import type { MentorConversation, MentorMessage } from "@/types/ai-mentor";

const base: MentorMessage = { id: "m2", seq: 2, role: "assistant", body: "There are fifteen OLQs.", status: "done", sources: [{ id: "v", lessonId: "l1", courseSlug: "olqs", title: "The fifteen OLQs", version: 2 }], evidence: [{ statement: "Fifteen OLQs in four factors", from: "lesson", ref: "v" }, { statement: "GTO is a focus", from: "your_plan", ref: "focus" }], escalateSuggested: false, escalateReason: null, escalated: false, helpful: null, createdAt: "2026-10-19T06:00:00Z" };
const conv = (...messages: Partial<MentorMessage>[]): MentorConversation => ({ id: "c1", title: "OLQs", lastMessageAt: "2026-10-19T06:00:00Z", messages: [{ ...base, id: "m1", seq: 1, role: "student", body: "What are the OLQs?" }, ...messages.map((m) => ({ ...base, ...m }))] });

beforeEach(() => {
  nav.refresh.mockReset();
  nav.push.mockReset();
});

describe("MentorChat", () => {
  it("labels AI replies and shows the evidence and lesson links on request", () => {
    render(<MentorChat conversation={conv({})} />);
    expect(screen.getByText(/AI-generated guidance, not an SSB assessment/)).toBeInTheDocument();
    expect(screen.queryByText("Fifteen OLQs in four factors")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Why\? Show the evidence/ }));
    expect(screen.getByText("Fifteen OLQs in four factors")).toBeInTheDocument();
    expect(screen.getByText("Your plan:")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "The fifteen OLQs (version 2)" })).toHaveAttribute("href", "/student/learn/olqs/l1");
  });

  it("while a reply is coming, says so and holds the next question", () => {
    render(<MentorChat conversation={conv({ status: "pending", body: "" })} />);
    expect(screen.getByRole("status")).toHaveTextContent(/approved lessons/);
    fireEvent.change(screen.getByLabelText("Your question"), { target: { value: "And WAT?" } });
    expect(screen.getByRole("button", { name: "Waiting for the reply" })).toBeDisabled();
  });

  it("a failed reply keeps the question and offers to try again", () => {
    render(<MentorChat conversation={conv({ status: "failed", body: "" })} />);
    expect(screen.getByText(/Your question is saved/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });

  it("suggests asking the mentor when flagged, and sends it on request", async () => {
    vi.mocked(escalateAction).mockResolvedValue({ ok: true, data: null });
    render(<MentorChat conversation={conv({ escalateSuggested: true, escalateReason: "disputed evaluation" })} />);
    expect(screen.getByText(/This is one for your mentor \(disputed evaluation\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ask my mentor" }));
    await waitFor(() => expect(escalateAction).toHaveBeenCalledWith("m2"));
    expect(await screen.findByText(/Sent to your mentor\. Their answer/)).toBeInTheDocument();
  });

  it("shows a mentor's answer as the mentor's, not the AI's", () => {
    render(<MentorChat conversation={conv({ id: "m3", seq: 3, role: "mentor", body: "Let's talk on Friday." })} />);
    expect(screen.getByRole("article", { name: "Answer from your mentor" })).toHaveTextContent("Let's talk on Friday.");
  });

  it("a new conversation starts from a suggestion and opens it", async () => {
    vi.mocked(askAction).mockResolvedValue({ ok: true, data: { conversationId: "c9" } });
    render(<MentorChat conversation={null} />);
    fireEvent.click(screen.getByRole("button", { name: "What are the OLQs, and how are they assessed?" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/student/mentor?c=c9"));
  });

  it("keeps the typed question when sending fails", async () => {
    vi.mocked(askAction).mockResolvedValue({ ok: false, error: { code: "validation_error", message: "Wait for the current reply first." } });
    render(<MentorChat conversation={conv({})} />);
    fireEvent.change(screen.getByLabelText("Your question"), { target: { value: "And WAT?" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Wait for the current reply first.");
    expect(screen.getByLabelText("Your question")).toHaveValue("And WAT?");
  });
});
