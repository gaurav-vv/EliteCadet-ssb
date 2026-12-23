import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilterChip } from "@/components/ui/filter-chip";

describe("FilterChip", () => {
  it("marks the selected chip with aria-pressed, data-active and a check icon", () => {
    render(<FilterChip label="I'm a student" selected />);
    const chip = screen.getByRole("button", { name: "I'm a student" });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    expect(chip).toHaveAttribute("data-active", "true");
    // Icon is decorative; the pressed state carries the meaning for screen readers.
    const icon = chip.querySelector("svg");
    expect(icon).not.toBeNull();
    expect(icon).toHaveAttribute("aria-hidden", "true");
  });

  it("shows an unselected chip with no check icon and aria-pressed false", () => {
    render(<FilterChip label="I run an academy" />);
    const chip = screen.getByRole("button", { name: "I run an academy" });
    expect(chip).toHaveAttribute("aria-pressed", "false");
    expect(chip).toHaveAttribute("data-active", "false");
    expect(chip.querySelector("svg")).toBeNull();
  });

  it("has a 44px minimum touch target and the control radius", () => {
    render(<FilterChip label="All" />);
    const chip = screen.getByRole("button", { name: "All" });
    expect(chip.className).toContain("min-h-11");
    expect(chip.className).toContain("rounded-control");
    expect(chip.className).not.toContain("rounded-pill");
  });

  it("calls onClick when pressed", async () => {
    const onClick = vi.fn();
    const user = userEvent.setup();
    render(<FilterChip label="All" onClick={onClick} />);
    await user.click(screen.getByRole("button", { name: "All" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
