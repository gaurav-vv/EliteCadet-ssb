// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const nav = vi.hoisted(() => ({ redirect: vi.fn((url: string) => { throw new Error(`REDIRECT ${url}`); }) }));
vi.mock("next/navigation", () => ({ redirect: nav.redirect }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/server/contests/service", () => ({ startContest: vi.fn(), answerContest: vi.fn(), finishContest: vi.fn() }));

import { startContestAction } from "@/lib/actions/contests";
import { startContest } from "@/lib/server/contests/service";

const ID = "11111111-1111-4111-8111-111111111111";
const form = () => {
  const f = new FormData();
  f.set("contestId", ID);
  return f;
};

beforeEach(() => vi.clearAllMocks());

describe("startContestAction", () => {
  it("goes to the attempt when the start works", async () => {
    vi.mocked(startContest).mockResolvedValue({ ok: true, data: {} as never });
    await expect(startContestAction(form())).rejects.toThrow(`REDIRECT /student/practice/contests/${ID}`);
  });

  it("treats any refusal as a failed start", async () => {
    for (const code of ["unauthorized", "validation_error", "not_found", "server_error"] as const) {
      vi.mocked(startContest).mockResolvedValueOnce({ ok: false, error: { code, message: "x" } });
      await expect(startContestAction(form())).rejects.toThrow("REDIRECT /student/practice/contests?error=start");
    }
  });
});
