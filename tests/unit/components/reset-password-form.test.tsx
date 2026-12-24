import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const establish = vi.fn();
vi.mock("@/lib/api/auth", () => ({
  establishRecoverySession: () => establish(),
  updatePassword: vi.fn(async () => ({ ok: true })),
}));

import { ResetPasswordForm } from "@/components/auth/reset-password-form";

describe("ResetPasswordForm", () => {
  it("lets the visitor show and hide the password", async () => {
    establish.mockResolvedValue("ready");
    render(<ResetPasswordForm />);
    const input = await screen.findByLabelText("New password");
    expect(input).toHaveAttribute("type", "password");
    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toBeInTheDocument();
  });

  it("shows the expired-link state with a way to request a new link", async () => {
    establish.mockResolvedValue("invalid");
    render(<ResetPasswordForm />);
    expect(await screen.findByRole("heading", { name: /expired or was already used/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
  });
});
