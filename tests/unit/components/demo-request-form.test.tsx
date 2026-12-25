import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/actions/demo-requests", () => ({ submitDemoRequestAction: vi.fn() }));

import { DemoRequestForm } from "@/components/public/demo-request-form";

describe("DemoRequestForm: interest cards", () => {
  it("starts on the given interest and switches with the cards", async () => {
    render(<DemoRequestForm initialInterest="student" />);
    expect(screen.getByRole("radio", { name: /preparing for the SSB/i })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: /run an academy/i }));
    expect(screen.getByRole("radio", { name: /run an academy/i })).toBeChecked();
    expect(screen.getByLabelText("Academy or institution")).toBeRequired();
  });
});
