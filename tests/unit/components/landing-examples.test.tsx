import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DayRings, ExampleFeedback, ExamplePractise, ExampleProgress, HeroPreview, SSB_DAYS } from "@/components/landing/landing-examples";

describe("landing examples", () => {
  it("lists the five SSB days, each with an accessible state", () => {
    render(<DayRings />);
    const list = screen.getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(SSB_DAYS.map((d) => d.name)).toEqual(["Reporting & Screening", "Psychology", "GTO Tasks I", "GTO Tasks II & Interview", "Conference"]);
    expect(screen.getByRole("img", { name: /Day 1, Reporting & Screening: complete/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Day 2, Psychology: in progress/ })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /Day 5, Conference: not started/ })).toBeInTheDocument();
  });

  it("labels the hero preview as an example, not real data", () => {
    render(<HeroPreview />);
    expect(screen.getByText("Example view · not real student data")).toBeInTheDocument();
    expect(screen.getByText("Continue Day 2: Word Association")).toBeInTheDocument();
  });

  it("marks the feedback example as AI-assisted and never as a selection verdict", () => {
    render(
      <>
        <ExamplePractise />
        <ExampleFeedback />
        <ExampleProgress />
      </>,
    );
    expect(screen.getByText("AI-assisted")).toBeInTheDocument();
    expect(screen.queryByText(/selected|you will pass|you will fail/i)).not.toBeInTheDocument();
  });
});
