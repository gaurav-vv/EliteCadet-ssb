import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
const establish = vi.fn();
vi.mock("@/lib/api/auth", () => ({
  establishRecoverySession: () => establish(),
  updatePassword: vi.fn(async () => ({ ok: true })),
  pendingInviteEmail: vi.fn(async () => null),
  logIn: vi.fn(),
}));

import { ResetPasswordForm } from "@/components/auth/reset-password-form";

describe("ResetPasswordForm", () => {
  it("lets the visitor show and hide the password", async () => {
    establish.mockResolvedValue("ready");
    render(<ResetPasswordForm />);
    const input = await screen.findByLabelText("New password");
    expect(input).toHaveAttribute("type", "password");
    // One show/hide button per field (new password, then confirmation).
    expect(screen.getAllByRole("button", { name: "Show password" })).toHaveLength(2);
    await userEvent.click(screen.getAllByRole("button", { name: "Show password" })[0]);
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByLabelText("Confirm password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("button", { name: "Hide password" })).toBeInTheDocument();
  });

  it("asks for the password twice and does not save when they differ", async () => {
    establish.mockResolvedValue("ready");
    render(<ResetPasswordForm />);
    await userEvent.type(await screen.findByLabelText("New password"), "abcdef1");
    await userEvent.type(screen.getByLabelText("Confirm password"), "abcdef2");
    await userEvent.click(screen.getByRole("button", { name: "Save new password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/match/i);
    expect(push).not.toHaveBeenCalled();
  });

  it("shows the expired-link state with a way to request a new link", async () => {
    establish.mockResolvedValue("invalid");
    render(<ResetPasswordForm />);
    expect(await screen.findByRole("heading", { name: /expired or was already used/i })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Request a new link" })).toHaveAttribute("href", "/forgot-password");
  });
});
