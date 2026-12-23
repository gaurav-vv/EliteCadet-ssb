// @vitest-environment node
// Problem set (T119): pure helpers in lib/problems/catalog.ts, and the service
// against a mocked Supabase client — role checks before any call, validation
// of what the database returns, and plain-language errors.
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: db.rpc, from: db.from }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));

import { getActor } from "@/lib/server/auth/guard";
import { acceptance, activityGrid, dailyProblem, filterProblems, istDay, parseFilters, streakFromDays, tagLabel, tagsIn } from "@/lib/problems/catalog";
import * as service from "@/lib/server/problems/service";
import type { ProblemSummary } from "@/types/problems";

const ME = "11111111-1111-4111-8111-111111111111";
const KEY = "2b7d9c1e-0000-4000-8000-000000000000";
const actor = (role: string) => ({ id: ME, email: null, profile: { id: ME, role, fullName: "A", academyId: "acad", status: "active" } });

const p = (n: number, over: Partial<ProblemSummary> = {}): ProblemSummary => ({
  key: `pr-${String(n).padStart(3, "0")}`,
  number: n,
  prompt: `Question ${n}`,
  difficulty: "easy",
  tags: ["number-series"],
  tried: null,
  solved: null,
  status: null,
  ...over,
});

const LIST = [
  p(1, { status: "solved" }),
  p(2, { difficulty: "medium", tags: ["analogy"], status: "tried" }),
  p(3, { difficulty: "hard", tags: ["coding-decoding", "letter-series"], prompt: "If CAT is DBU" }),
  p(4, { status: "solved_after_solution", tags: ["custom-topic"] }),
];

beforeEach(() => {
  vi.mocked(getActor).mockReset();
  db.rpc.mockReset();
  db.from.mockReset();
});

describe("filters", () => {
  it("parses the query string and ignores anything unexpected", () => {
    expect(parseFilters({ difficulty: "hard", tag: "analogy", status: "todo", q: "  cat " })).toEqual({ difficulty: "hard", tag: "analogy", status: "todo", q: "cat" });
    expect(parseFilters({ difficulty: "extreme", tag: "<script>", status: "x" })).toEqual({ difficulty: "all", tag: "all", status: "all", q: "" });
    expect(parseFilters({ difficulty: ["medium", "hard"] }).difficulty).toBe("medium");
  });

  it("filters by difficulty, topic, status and text or number", () => {
    const all = parseFilters({});
    expect(filterProblems(LIST, all)).toHaveLength(4);
    expect(filterProblems(LIST, { ...all, difficulty: "hard" }).map((x) => x.number)).toEqual([3]);
    expect(filterProblems(LIST, { ...all, tag: "letter-series" }).map((x) => x.number)).toEqual([3]);
    expect(filterProblems(LIST, { ...all, status: "solved" }).map((x) => x.number)).toEqual([1, 4]);
    expect(filterProblems(LIST, { ...all, status: "tried" }).map((x) => x.number)).toEqual([2]);
    expect(filterProblems(LIST, { ...all, status: "todo" }).map((x) => x.number)).toEqual([3]);
    expect(filterProblems(LIST, { ...all, q: "cat" }).map((x) => x.number)).toEqual([3]);
    expect(filterProblems(LIST, { ...all, q: "2" }).map((x) => x.number)).toEqual([2]);
  });

  it("lists known topics first, then others", () => {
    expect(tagsIn(LIST)).toEqual(["number-series", "letter-series", "coding-decoding", "analogy", "custom-topic"]);
    expect(tagLabel("custom-topic")).toBe("Custom topic");
    expect(tagLabel("odd-one-out")).toBe("Odd one out");
  });
});

describe("acceptance, daily problem, streak, activity", () => {
  it("shows acceptance only when counts are present", () => {
    expect(acceptance({ tried: null, solved: null })).toBeNull();
    expect(acceptance({ tried: 8, solved: 6 })).toBe(75);
  });

  it("gives everyone the same daily problem on an IST day", () => {
    const list = Array.from({ length: 50 }, (_, i) => p(i + 1));
    expect(dailyProblem(list, "2026-12-23")).toEqual(dailyProblem(list, "2026-12-23"));
    const days = new Set(Array.from({ length: 20 }, (_, i) => dailyProblem(list, `2026-12-${String(i + 1).padStart(2, "0")}`)?.key));
    expect(days.size).toBeGreaterThan(5);
    expect(dailyProblem([], "2026-12-23")).toBeNull();
  });

  it("uses the IST calendar day", () => {
    expect(istDay("2026-12-23T19:00:00Z")).toBe("2026-12-24");
    expect(istDay("2026-12-23T18:00:00Z")).toBe("2026-12-23");
  });

  it("counts a streak ending today or yesterday, broken by a gap", () => {
    const d = (day: string, count = 1) => ({ day, count });
    expect(streakFromDays([d("2026-12-21"), d("2026-12-22"), d("2026-12-23")], "2026-12-23")).toBe(3);
    expect(streakFromDays([d("2026-12-21"), d("2026-12-22")], "2026-12-23")).toBe(2);
    expect(streakFromDays([d("2026-12-20"), d("2026-12-22", 0)], "2026-12-23")).toBe(0);
    expect(streakFromDays([d("2026-12-30"), d("2026-12-31"), d("2027-01-01")], "2027-01-01")).toBe(3);
  });

  it("builds 84 days ending today, oldest first", () => {
    const grid = activityGrid([{ day: "2026-12-23", count: 4 }], "2026-12-23");
    expect(grid).toHaveLength(84);
    expect(grid.at(-1)).toEqual({ day: "2026-12-23", count: 4 });
    expect(grid[0]?.day).toBe("2026-10-01");
    expect(grid.slice(0, -1).every((x) => x.count === 0)).toBe(true);
  });
});

describe("service", () => {
  it("only a student submits, reveals, has stats or joins the leaderboard", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("mentor") as never);
    expect((await service.submitProblem("pr-001", "pr-001-a", KEY)).error?.code).toBe("unauthorized");
    expect((await service.revealSolution("pr-001")).error?.code).toBe("unauthorized");
    expect((await service.getMyProblemStats()).error?.code).toBe("unauthorized");
    expect((await service.setMyLeaderboardOptIn(true)).error?.code).toBe("unauthorized");
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.from).not.toHaveBeenCalled();
  });

  it("a signed-out caller reads nothing", async () => {
    vi.mocked(getActor).mockResolvedValue(null);
    expect((await service.getProblemList()).error?.code).toBe("unauthorized");
    expect((await service.getLeaderboard("all")).error?.code).toBe("unauthorized");
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("rejects bad keys before calling the database", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    expect((await service.getProblem("../etc")).error?.code).toBe("not_found");
    expect((await service.submitProblem("pr-001", "pr-001-a", "short")).error?.code).toBe("validation_error");
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("keeps only well-formed rows from the list", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    db.rpc.mockResolvedValue({
      data: [
        { key: "pr-001", number: 1, prompt: "Q1", difficulty: "easy", tags: ["analogy"], tried: 6, solved: 3, my_status: "solved" },
        { key: "pr-002", number: "2", prompt: "Q2", difficulty: "weird", tags: null, tried: null, solved: null, my_status: "nonsense" },
        { key: null, number: 3, prompt: "broken" },
      ],
      error: null,
    });
    const result = await service.getProblemList();
    expect(db.rpc).toHaveBeenCalledWith("problem_list");
    expect(result.data).toEqual([
      { key: "pr-001", number: 1, prompt: "Q1", difficulty: "easy", tags: ["analogy"], tried: 6, solved: 3, status: "solved" },
      { key: "pr-002", number: 2, prompt: "Q2", difficulty: null, tags: [], tried: null, solved: null, status: null },
    ]);
  });

  it("an unsolved problem arrives without its answer", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    db.rpc.mockResolvedValue({
      data: { key: "pr-001", number: 1, prompt: "Q", options: [{ id: "a", label: "1" }, { id: "b", label: "2" }], difficulty: "easy", tags: [], topic: "Series", status: null, tries: 0, prevKey: null, nextKey: "pr-002", correctOptionId: null, solution: null },
      error: null,
    });
    const r = await service.getProblem("pr-001");
    expect(r.data?.correctOptionId).toBeNull();
    expect(r.data?.solution).toBeNull();
    expect(r.data?.nextKey).toBe("pr-002");
  });

  it("maps database refusals to plain language", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "EC429", message: "too many answers in a minute" } });
    expect((await service.submitProblem("pr-001", "pr-001-a", KEY)).error?.message).toMatch(/a lot of answers/);
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "EC428", message: "try first" } });
    expect((await service.revealSolution("pr-001")).error?.message).toMatch(/Try the problem once/);
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "guardian consent is needed before you can continue" } });
    expect((await service.submitProblem("pr-001", "pr-001-a", KEY)).error?.message).toMatch(/guardian/);
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "P0002", message: "no such problem" } });
    expect((await service.getProblem("pr-999")).error?.code).toBe("not_found");
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "XX000", message: "internal detail" } });
    const failed = await service.getProblemList();
    expect(failed.error?.code).toBe("server_error");
    expect(failed.error?.message).not.toMatch(/internal detail/);
  });

  it("reads stats and leaderboard rows defensively", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    db.rpc.mockResolvedValueOnce({ data: { solved: { easy: 2 }, total: { easy: 45, medium: 52, hard: 20 }, days: [{ day: "2026-12-23", count: 3 }, { day: "bad", count: 1 }] }, error: null });
    expect((await service.getMyProblemStats()).data).toEqual({ solved: { easy: 2, medium: 0, hard: 0 }, total: { easy: 45, medium: 52, hard: 20 }, days: [{ day: "2026-12-23", count: 3 }] });
    db.rpc.mockResolvedValueOnce({ data: [{ rank: 1, name: "Asha", solved: 9, is_me: false }, { rank: 2, name: "Ravi", solved: 4, is_me: true }, { rank: null, name: "x" }], error: null });
    expect((await service.getLeaderboard("week")).data).toEqual([
      { rank: 1, name: "Asha", solved: 9, isMe: false },
      { rank: 2, name: "Ravi", solved: 4, isMe: true },
    ]);
    expect(db.rpc).toHaveBeenLastCalledWith("problem_leaderboard", { p_period: "week" });
  });
});
