import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api/auth", () => ({ requestPasswordReset: vi.fn(async () => ({ ok: true })) }));

import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

describe("ForgotPasswordForm", () => {
  it("shows the expired-link notice for a known reason", () => {
    render(<ForgotPasswordForm reason="link_invalid" />);
    expect(screen.getByRole("alert")).toHaveTextContent("invalid, expired or already used");
  });

  it("shows the neutral check-your-email message after sending", async () => {
    render(<ForgotPasswordForm />);
    await userEvent.type(screen.getByLabelText("Email"), "a@example.com");
    await userEvent.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByRole("heading", { name: "Check your email" })).toBeInTheDocument();
    expect(screen.getByText(/If an account exists for/)).toBeInTheDocument();
  });
});
