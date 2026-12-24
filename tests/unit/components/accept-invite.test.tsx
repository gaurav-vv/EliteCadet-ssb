// /accept-invite: opening the page uses nothing (chat-app previews open
// links); only the button goes to the one-time token check.
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
// The aside holds a static photo import that jsdom cannot resolve; it is not what this test is about.
vi.mock("@/components/auth/accept-invite-aside", () => ({ AcceptInviteAside: () => null }));

import AcceptInvitePage from "@/app/(public)/accept-invite/page";

const page = async (token_hash?: string) => render(await AcceptInvitePage({ searchParams: Promise.resolve({ token_hash }) }));

describe("/accept-invite", () => {
  it("offers one button to the token check, with the password page next", async () => {
    await page("abc123def456abc123def456");
    expect(screen.getByRole("heading", { name: /invited to EliteCadet/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set my password" })).toHaveAttribute("href", "/auth/callback?token_hash=abc123def456abc123def456&type=recovery&next=/reset-password");
  });

  it("refuses a missing or odd-looking token", async () => {
    for (const bad of [undefined, "", "short", "<script>x</script>aaaaaaaaaaaaaaaa"]) {
      const { unmount } = await page(bad);
      expect(screen.getByRole("heading", { name: /incomplete/ })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Set my password" })).toBeNull();
      unmount();
    }
  });
});
