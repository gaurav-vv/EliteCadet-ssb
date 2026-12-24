import { afterEach, describe, expect, it, vi } from "vitest";
import { checkAuthHealth } from "@/lib/api/health";

afterEach(() => vi.unstubAllGlobals());

describe("checkAuthHealth", () => {
  it("is not_configured without a Supabase URL", async () => {
    expect(await checkAuthHealth({})).toBe("not_configured");
  });
  it("is ok when the auth service answers", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    expect(await checkAuthHealth({ url: "https://x.supabase.co/", anonKey: "k" })).toBe("ok");
    expect(fetchMock.mock.calls[0][0]).toBe("https://x.supabase.co/auth/v1/health");
  });
  it("is unreachable on a bad status or a network failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false }));
    expect(await checkAuthHealth({ url: "https://x.supabase.co" })).toBe("unreachable");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("down")));
    expect(await checkAuthHealth({ url: "https://x.supabase.co" })).toBe("unreachable");
  });
});
