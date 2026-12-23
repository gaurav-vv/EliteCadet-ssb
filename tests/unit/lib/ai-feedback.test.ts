// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ from: vi.fn(), rpc: vi.fn(), queue: [] as unknown[], calls: [] as { table: string; q: Record<string, ReturnType<typeof vi.fn>> }[] }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: db.from, rpc: db.rpc }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));
vi.mock("@/lib/server/academy-people/service", () => ({ getMyMentee: vi.fn() }));

import { getMyMentee } from "@/lib/server/academy-people/service";
import { getActor } from "@/lib/server/auth/guard";
import { feedbackState, getMenteePsychologyAttempt, getMyPsychologyAttempt, getMyPsychologyHistory, retryMyFeedback, toEvaluation } from "@/lib/server/ai/feedback";

const ME = "11111111-1111-4111-8111-111111111111";
const ATT = "22222222-2222-4222-8222-222222222222";
const actor = (role: string) => ({ id: ME, email: null, profile: { id: ME, role, fullName: "S", academyId: "a", status: "active" } });
const evalRow = {
  dimensions: [{ dimension: "action", name: "Action toward the goal", rating: "developing", confidence: "medium", evidence: ["he plans"], note: "Most stories act." }],
  feedback: { observation: "o", evidence: "e", impact: "i", improvement_action: "a", recommended_practice: "p" },
  overall_confidence: "medium",
  created_at: "2026-10-19T00:00:00Z",
};

function builder(table: string) {
  const result = db.queue.shift() ?? { data: [], error: null };
  const q: Record<string, ReturnType<typeof vi.fn>> = {};
  for (const m of ["select", "eq", "in", "order", "limit"]) q[m] = vi.fn(() => q);
  q.maybeSingle = vi.fn(async () => result);
  (q as unknown as { then: unknown }).then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  db.calls.push({ table, q });
  return q;
}

beforeEach(() => {
  vi.mocked(getActor).mockReset();
  vi.mocked(getMyMentee).mockReset();
  db.queue = [];
  db.calls = [];
  db.from.mockReset();
  db.rpc.mockReset();
  db.from.mockImplementation((t: string) => builder(t));
});

describe("boundary validation", () => {
  it("always labels an evaluation as an AI practice evaluation", () => {
    expect(toEvaluation(evalRow)).toMatchObject({ label: "AI-generated practice evaluation", overallConfidence: "medium" });
    expect(toEvaluation(evalRow)?.dimensions[0]).toEqual({ id: "action", name: "Action toward the goal", rating: "developing", confidence: "medium", evidence: ["he plans"], note: "Most stories act." });
  });

  it("drops malformed evaluations and unknown ratings instead of half-rendering", () => {
    expect(toEvaluation({ ...evalRow, feedback: { observation: "o" } })).toBeNull();
    expect(toEvaluation({ ...evalRow, dimensions: [{ ...evalRow.dimensions[0], rating: "92%" }] })).toBeNull();
  });

  it("maps job + evaluation to a feedback state", () => {
    expect(feedbackState(undefined, undefined)).toEqual({ status: "none" });
    expect(feedbackState({ status: "queued" }, undefined)).toEqual({ status: "pending" });
    expect(feedbackState({ status: "failed" }, undefined)).toEqual({ status: "pending" });
    expect(feedbackState({ status: "dead" }, undefined)).toEqual({ status: "unavailable" });
    expect(feedbackState({ status: "succeeded" }, evalRow).status).toBe("ready");
  });

  it("a dead job read with its id and retry count can be tried again, up to 3 times", () => {
    const JOB = "33333333-3333-4333-8333-333333333333";
    expect(feedbackState({ id: JOB, status: "dead", student_retries: 0 }, undefined)).toEqual({ status: "unavailable", retry: { jobId: JOB, triesLeft: 3 } });
    expect(feedbackState({ id: JOB, status: "dead", student_retries: 3 }, undefined)).toEqual({ status: "unavailable", retry: { jobId: JOB, triesLeft: 0 } });
    // Stored but unreadable feedback can't be re-run; a running job is still pending.
    expect(feedbackState({ id: JOB, status: "succeeded", student_retries: 0 }, undefined)).toEqual({ status: "unavailable" });
    expect(feedbackState({ id: JOB, status: "queued", student_retries: 1 }, undefined)).toEqual({ status: "pending" });
  });
});

describe("scope", () => {
  it("only a student opens their own attempt", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("mentor") as never);
    expect((await getMyPsychologyAttempt(ATT)).error?.code).toBe("unauthorized");
    expect((await getMyPsychologyHistory()).error?.code).toBe("unauthorized");
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    expect((await getMyPsychologyAttempt("not-a-uuid")).error?.code).toBe("not_found");
    expect(db.from).not.toHaveBeenCalled();
  });

  it("filters by the caller's id and only shows psychology tests", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    db.queue.push({ data: { id: ATT, bank_slug: "interview", mode: "mock", answers: [], submitted_at: "t" }, error: null });
    expect((await getMyPsychologyAttempt(ATT)).error?.code).toBe("not_found");
    expect(db.calls[0].q.eq).toHaveBeenCalledWith("student_id", ME);
  });

  it("returns answers from the job snapshot plus the ready feedback", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    db.queue.push(
      { data: { id: ATT, bank_slug: "tat", mode: "test", answers: [{ itemId: "x", response: "He plans" }], submitted_at: "2026-10-19T00:00:00Z" }, error: null },
      { data: [{ status: "succeeded", input: { items: [{ prompt: "A figure on a hill", response: "He plans" }] } }], error: null },
      { data: [evalRow], error: null },
    );
    const res = await getMyPsychologyAttempt(ATT);
    expect(res.data).toMatchObject({ test: "tat", items: [{ prompt: "A figure on a hill", response: "He plans" }], feedback: { status: "ready" } });
  });

  it("a mentor sees only a mentee's attempt", async () => {
    vi.mocked(getMyMentee).mockResolvedValue({ ok: false, error: { code: "not_found", message: "x" } });
    expect((await getMenteePsychologyAttempt(ME, ATT)).error?.code).toBe("not_found");
    expect(db.from).not.toHaveBeenCalled();
  });
});

describe("trying failed feedback again", () => {
  const JOB = "33333333-3333-4333-8333-333333333333";

  it("only a student, and only a real job id, reaches the database", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("mentor") as never);
    expect((await retryMyFeedback(JOB)).error?.code).toBe("unauthorized");
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    expect((await retryMyFeedback("nope")).error?.code).toBe("not_found");
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("queues it again through the ownership-checking function", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    db.rpc.mockResolvedValue({ data: "queued", error: null });
    expect(await retryMyFeedback(JOB)).toEqual({ ok: true, data: { status: "queued" } });
    expect(db.rpc).toHaveBeenCalledWith("retry_my_ai_feedback", { p_job: JOB });
  });

  it("turns refusals into plain words and never shows database details", async () => {
    vi.mocked(getActor).mockResolvedValue(actor("student") as never);
    const cases: [{ code: string; message: string }, string, RegExp][] = [
      [{ code: "54000", message: "you've already tried 3 times for this attempt" }, "validation_error", /already tried 3 times.*answers are saved/],
      [{ code: "23514", message: "this feedback can't be prepared again" }, "validation_error", /can't be prepared again/],
      [{ code: "42501", message: "not your feedback" }, "not_found", /isn't available/],
      [{ code: "42501", message: "guardian consent is needed before you can continue" }, "unauthorized", /guardian's consent/],
      [{ code: "XX000", message: "connection reset by peer at 10.0.0.3" }, "server_error", /couldn't try again just now/],
    ];
    for (const [error, code, text] of cases) {
      db.rpc.mockResolvedValueOnce({ data: null, error });
      const res = await retryMyFeedback(JOB);
      expect(res.error?.code).toBe(code);
      expect(res.error?.message).toMatch(text);
      expect(res.error?.message).not.toMatch(/10\.0\.0\.3|not your feedback/);
    }
  });
});
