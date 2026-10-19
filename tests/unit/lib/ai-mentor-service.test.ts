// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), queue: [] as unknown[] }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: db.rpc, from: db.from }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));
vi.mock("@/lib/server/roadmap/service", () => ({ getMyRoadmap: vi.fn() }));

import { getActor } from "@/lib/server/auth/guard";
import { getMyRoadmap } from "@/lib/server/roadmap/service";
import { answerEscalation, ask, deleteConversation, escalateReply, getConversation, listEscalations, toMessage } from "@/lib/server/ai-mentor/service";

function builder() {
  const result = db.queue.shift() ?? { data: [], error: null };
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit"]) q[m] = vi.fn(() => q);
  q.maybeSingle = vi.fn(async () => result);
  q.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return q;
}
const as = (role: string) => ({ id: "u1", email: null, profile: { id: "u1", role, fullName: "U", academyId: "a", status: "active" } });
const C = "11111111-1111-4111-8111-111111111111";
const M = "22222222-2222-4222-8222-222222222222";
const NOW = "2026-10-19T06:00:00Z";

beforeEach(() => {
  vi.mocked(getActor).mockReset().mockResolvedValue(as("student") as never);
  vi.mocked(getMyRoadmap).mockReset().mockResolvedValue({ ok: true, data: { stage: { id: "foundation", label: "Foundation", explanation: "" }, selfReportedStage: null, daysToTarget: 40, focus: [{ dimension: "gto", name: "GTO", state: "developing", why: "Mentor rated GTO developing", action: { title: "Read the GTO lesson", reason: "", href: "/x" } }], weekPlan: [], today: [{ title: "Take a TAT", reason: "Psychology needs practice", href: "/y" }], basedOn: [] } } as never);
  db.queue = [];
  db.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  db.from.mockReset().mockImplementation(() => builder());
});

describe("AI Mentor service", () => {
  it("sends the question with the student's current plan as context", async () => {
    db.rpc.mockResolvedValueOnce({ data: [{ conversation_id: C, reply_id: M }], error: null });
    expect((await ask(null, "  What are the OLQs?  ", NOW)).data).toEqual({ conversationId: C });
    expect(db.rpc).toHaveBeenCalledWith("send_mentor_message", {
      p_conversation: null,
      p_text: "What are the OLQs?",
      p_plan: { stage: "Foundation", days_to_target: 40, focus: [{ area: "GTO", state: "developing", why: "Mentor rated GTO developing", next: "Read the GTO lesson" }], today: [{ action: "Take a TAT", why: "Psychology needs practice" }] },
    });
  });

  it("explains limits and waits in plain words, and keeps the question on failure", async () => {
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "54000", message: "daily limit" } });
    expect((await ask(C, "Another one", NOW)).error?.message).toMatch(/30 questions/);
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "55000", message: "wait" } });
    expect((await ask(C, "Another one", NOW)).error?.message).toBe("Wait for the current reply first.");
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "XX000", message: "boom" } });
    expect((await ask(C, "Another one", NOW)).error?.message).toMatch(/still in the box/);
    expect((await ask(C, "x", NOW)).error?.code).toBe("validation_error");
  });

  it("is for students; mentors only answer questions sent to them", async () => {
    vi.mocked(getActor).mockResolvedValue(as("mentor") as never);
    expect((await ask(null, "Hello there", NOW)).error?.code).toBe("unauthorized");
    expect((await getConversation(C)).error?.code).toBe("unauthorized");
    expect((await escalateReply(M)).error?.code).toBe("unauthorized");
    expect((await deleteConversation(C)).error?.code).toBe("unauthorized");
    vi.mocked(getActor).mockResolvedValue(as("student") as never);
    expect((await listEscalations()).error?.code).toBe("unauthorized");
    expect((await answerEscalation(M, "An answer")).error?.code).toBe("unauthorized");
  });

  it("reads messages at the boundary, keeping only well-formed sources and evidence", () => {
    const m = toMessage({ id: M, seq: 2, role: "assistant", body: "Fifteen OLQs.", status: "done", sources: [{ id: "v", lesson_id: "l", course_slug: "olqs", title: "OLQs", version: 2 }, { id: "x" }], evidence: [{ statement: "Fifteen", from: "lesson", ref: "v" }, { statement: "Made up", from: "the_internet", ref: "?" }], escalate_suggested: true, escalate_reason: "disputed", helpful: null, created_at: NOW }, new Set([M]));
    expect(m.sources).toEqual([{ id: "v", lessonId: "l", courseSlug: "olqs", title: "OLQs", version: 2 }]);
    expect(m.evidence).toEqual([{ statement: "Fifteen", from: "lesson", ref: "v" }]);
    expect(m).toMatchObject({ escalateSuggested: true, escalateReason: "disputed", escalated: true });
  });

  it("someone else's conversation is simply not found", async () => {
    db.queue.push({ data: null, error: null }, { data: [], error: null }, { data: [], error: null });
    expect((await getConversation(C)).error?.code).toBe("not_found");
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "not your conversation" } });
    expect((await deleteConversation(C)).error?.code).toBe("not_found");
  });

  it("lists a mentor's questions, open ones first and oldest first", async () => {
    vi.mocked(getActor).mockResolvedValue(as("mentor") as never);
    db.queue.push({
      data: [
        { id: "a", student_id: "s", question: "newest open", ai_reply: "r", status: "open", created_at: "2026-10-19T03:00:00Z", student: { full_name: "Asha" } },
        { id: "b", student_id: "s", question: "answered", ai_reply: "r", status: "answered", created_at: "2026-10-18T03:00:00Z", answered_at: "2026-10-18T05:00:00Z", student: [{ full_name: "Asha" }] },
        { id: "c", student_id: "s", question: "oldest open", ai_reply: "r", status: "open", created_at: "2026-10-17T03:00:00Z", student: null },
      ],
      error: null,
    });
    expect((await listEscalations()).data?.map((q) => q.id)).toEqual(["c", "a", "b"]);
  });
});
