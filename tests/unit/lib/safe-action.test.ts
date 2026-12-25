import { describe, expect, it } from "vitest";
import { NETWORK_MESSAGE, safeAction } from "@/lib/utils/safe-action";

describe("safeAction", () => {
  it("turns a dropped connection into a plain failure the form can show", async () => {
    expect(await safeAction(Promise.reject(new TypeError("Failed to fetch")))).toMatchObject({ ok: false, error: { code: "network", message: NETWORK_MESSAGE } });
    expect(await safeAction(Promise.resolve({ ok: true, data: 1 }))).toEqual({ ok: true, data: 1 });
  });
});
