import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("@/lib/actions/courses", () => ({ saveDraftAction: vi.fn(), transitionAction: vi.fn(), newVersionAction: vi.fn() }));

import { LessonBody } from "@/components/courses/lesson-body";
import { LessonEditor } from "@/components/courses/lesson-editor";
import type { LessonVersion } from "@/types/courses";

const base: LessonVersion = { id: "v1", version: 1, state: "review", title: "The OLQs", format: "text", body: "## Heading\n\nText", videoUrl: null, durationMinutes: 5, aiDrafted: true, authorId: "me", authorName: "Me", approvedByName: null, updatedAt: "2026-10-19T00:00:00Z", publishedAt: null };

describe("LessonEditor", () => {
  it("won't let the author approve their own lesson", () => {
    render(<LessonEditor lessonId="l1" version={base} me="me" canStartNew={false} />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
    expect(screen.getByText("Another reviewer must approve a lesson you wrote.")).toBeInTheDocument();
    expect(screen.getByText(/drafted with AI help/)).toBeInTheDocument();
  });

  it("lets another reviewer approve, and needs a reason to send back", () => {
    render(<LessonEditor lessonId="l1" version={base} me="someone-else" canStartNew={false} />);
    expect(screen.getByRole("button", { name: "Approve" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Request changes" })).toBeDisabled();
  });

  it("is only editable as a draft; a published version starts a new one", () => {
    const { rerender } = render(<LessonEditor lessonId="l1" version={{ ...base, state: "draft" }} me="me" canStartNew={false} />);
    expect(screen.getByLabelText("Title")).toHaveValue("The OLQs");
    rerender(<LessonEditor lessonId="l1" version={{ ...base, id: "v2", state: "published" }} me="me" canStartNew />);
    expect(screen.queryByLabelText("Title")).toBeNull();
    expect(screen.getByRole("button", { name: "Edit as a new version" })).toBeInTheDocument();
  });
});

describe("LessonBody", () => {
  it("renders lesson text as text, never markup", () => {
    const { container } = render(<LessonBody title="T" format="text" body={"<img src=x onerror=alert(1)>"} videoUrl={null} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
  });

  it("embeds only allowed video hosts", () => {
    const { container, rerender } = render(<LessonBody title="T" format="video" body="" videoUrl="https://youtu.be/dQw4w9WgXcQ" />);
    expect(container.querySelector("iframe")?.getAttribute("src")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    rerender(<LessonBody title="T" format="video" body="" videoUrl="https://evil.example/v" />);
    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByText("This video isn't available.")).toBeInTheDocument();
  });
});
