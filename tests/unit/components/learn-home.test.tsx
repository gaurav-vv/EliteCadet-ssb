import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));

import { LearnHome } from "@/components/student/learn-home";
import type { LearnCourseSummary } from "@/types/courses";
import type { ReadinessProfile } from "@/types/readiness";

const course = (over: Partial<LearnCourseSummary> = {}): LearnCourseSummary => ({ slug: "int", title: "Interview basics", summary: "How to answer.", competency: "interview", lessons: 8, completed: 2, minutesLeft: 130, next: { id: "l3", title: "Follow-up questions", number: 3 }, ...over });
const readiness = { dimensions: [{ id: "interview", name: "Interview", state: "needs_attention", confidence: "low", evidence: [], next: null }] } as unknown as ReadinessProfile;

describe("LearnHome", () => {
  it("shows overall progress, one next lesson that links to it, and lessons per area beside the state", () => {
    render(<LearnHome courses={[course()]} readiness={readiness} />);
    expect(screen.getByText("2 of 8 lessons done")).toBeInTheDocument();
    expect(screen.getByText("About 2 h 10 min left")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Continue lesson 3/ })).toHaveAttribute("href", "/student/learn/int/l3");
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Interview: 2 of 8 lessons done" })).toBeInTheDocument();
  });

  it("starts a new student at lesson 1 and keeps the page working when readiness failed", () => {
    render(<LearnHome courses={[course({ completed: 0, minutesLeft: 50 })]} readiness={null} />);
    expect(screen.getByRole("link", { name: /Start lesson 3/ })).toBeInTheDocument();
    expect(screen.getByText(/couldn't load how you stand/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "All courses" })).toBeInTheDocument();
  });

  it("says so when every lesson is read, and handles empty and failed course lists", () => {
    const { unmount } = render(<LearnHome courses={[course({ completed: 8, next: null })]} readiness={readiness} />);
    expect(screen.getByText(/read every lesson/)).toBeInTheDocument();
    expect(screen.getByText("Review")).toBeInTheDocument();
    unmount();
    const empty = render(<LearnHome courses={[]} readiness={null} />);
    expect(screen.getByText("Courses are on their way")).toBeInTheDocument();
    empty.unmount();
    render(<LearnHome error="We couldn't load courses. Please try again." readiness={null} />);
    expect(screen.getByText("We couldn't load courses. Please try again.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Library, resources and questions" })).toBeInTheDocument();
  });
});
