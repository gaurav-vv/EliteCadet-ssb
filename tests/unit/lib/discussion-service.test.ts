// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), queue: [] as unknown[] }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: db.from, rpc: db.rpc }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));
vi.mock("@/lib/server/academy-people/service", () => ({ getMyMentee: vi.fn() }));

import { getMyMentee } from "@/lib/server/academy-people/service";
import { getActor } from "@/lib/server/auth/guard";
import { getMenteeDiscussion, getMyDiscussion, moveOn, postContribution, startDiscussion, toMessage } from "@/lib/server/ai/discussion";
import { SPEAKERS } from "@/lib/practice/discussion";

const ME = "11111111-1111-4111-8111-111111111111";
const SID = "22222222-2222-4222-8222-222222222222";
const MID = "33333333-3333-4333-8333-333333333333";
const actor = (role: string) => ({ id: ME, email: null, profile: { id: ME, role, fullName: "S", academyId: "a", status: "active" } });

function builder() {
  const result = db.queue.shift() ?? { data: [], error: null };
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "order", "limit"]) q[m] = vi.fn(() => q);
  q.maybeSingle = vi.fn(async () => result);
  q.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return q;
}

beforeEach(() => {
  vi.mocked(getActor).mockReset();
  vi.mocked(getMyMentee).mockReset();
  db.queue = [];
  db.from.mockReset();
  db.rpc.mockReset();
  db.from.mockImplementation(() => builder());
  db.rpc.mockResolvedValue({ data: SID, error: null });
});

describe("participants", () => {
  it("labels exactly the three AI participants as simulated", () => {
    expect(Object.entries(SPEAKERS).filter(([, s]) => s.simulated).map(([k]) => k)).toEqual(["arjun", "meera", "kabir"]);
  });

  it("drops malformed messages", () => {
    expect(toMessage({ id: MID, seq: 2, speaker: "meera", body: "A point.", created_at: "2026-10-20T10:00:00Z" })).toMatchObject({ speaker: "meera", seq: 2 });
    expect(toMessage({ id: MID, seq: 2, speaker: "someone", body: "x" })).toBeNull();
  });
});

describe("student actions", () => {
  beforeEach(() => vi.mocked(getActor).mockResolvedValue(actor("student") as never));

  it("starts a discussion on a topic and explains the daily limit", async () => {
    expect((await startDiscussion("gd-3")).data).toEqual({ id: SID });
    expect(db.rpc).toHaveBeenCalledWith("start_gd_session", { p_topic: "gd-3" });
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "23514", message: "daily limit", details: "gd_daily_limit" } });
    expect((await startDiscussion("gd-3")).error?.message).toMatch(/6 discussions a day/);
    expect((await startDiscussion("../x")).error?.code).toBe("validation_error");
  });

  it("adds a point through the database function, keeping the text when the discussion moved on", async () => {
    db.rpc.mockResolvedValueOnce({ data: null, error: null });
    expect((await postContribution(SID, "Hybrid classes work best.")).ok).toBe(true);
    expect(db.rpc).toHaveBeenCalledWith("post_gd_message", { p_session: SID, p_body: "Hybrid classes work best." });
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "23514", message: "wait" } });
    expect((await postContribution(SID, "Again")).error?.message).toMatch(/still here/);
    expect((await postContribution(SID, " ")).error?.code).toBe("validation_error");
    expect((await postContribution(SID, "x".repeat(1501))).error?.code).toBe("validation_error");
    expect((await postContribution("nope", "A point")).error?.code).toBe("not_found");
  });

  it("can hand the floor to the moderator", async () => {
    db.rpc.mockResolvedValueOnce({ data: true, error: null });
    expect((await moveOn(SID)).ok).toBe(true);
    expect(db.rpc).toHaveBeenCalledWith("skip_gd_wait", { p_session: SID });
  });

  it("shows a waiting state after the student's point, and feedback only once it has ended", async () => {
    db.queue.push(
      { data: { id: SID, topic: "Online classes can replace classroom teaching.", max_turns: 5, status: "active", created_at: "2026-10-20T10:00:00Z" }, error: null },
      { data: [{ id: MID, seq: 1, speaker: "moderator", body: "The topic is…", created_at: "t1" }, { id: "m2", seq: 2, speaker: "student", body: "My point.", created_at: "t2" }], error: null },
      { data: [], error: null },
      { data: [], error: null },
    );
    const view = (await getMyDiscussion(SID)).data!;
    expect(view).toMatchObject({ status: "active", studentTurns: 1, waitingSince: "t2", feedback: { status: "none" } });
  });

  it("nobody but a student can act", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("mentor") as never);
    expect((await startDiscussion("gd-1")).error?.code).toBe("unauthorized");
    expect((await postContribution(SID, "A point")).error?.code).toBe("unauthorized");
    expect((await getMyDiscussion(SID)).error?.code).toBe("unauthorized");
  });
});

describe("mentor view", () => {
  it("is scoped to the mentor's own mentees", async () => {
    vi.mocked(getMyMentee).mockResolvedValue({ ok: false, error: { code: "not_found", message: "No such student." } } as never);
    expect((await getMenteeDiscussion(ME, SID)).error?.code).toBe("not_found");
    expect(db.from).not.toHaveBeenCalled();
  });
});
