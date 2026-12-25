// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn(), queue: [] as unknown[] }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: db.rpc, from: db.from }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));

import { getActor } from "@/lib/server/auth/guard";
import { addLesson, saveCourse, saveDraft, transition } from "@/lib/server/courses/admin";
import { completeLesson, getCourse, getLesson, listCourses } from "@/lib/server/courses/learn";

function builder() {
  const result = db.queue.shift() ?? { data: [], error: null };
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "in", "order", "limit"]) q[m] = vi.fn(() => q);
  q.maybeSingle = vi.fn(async () => result);
  q.then = (resolve: (v: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return q;
}
const as = (role: string) => ({ id: "u1", email: null, profile: { id: "u1", role, fullName: "U", academyId: null, status: "active" } });
const L1 = "11111111-1111-4111-8111-111111111111";
const L2 = "22222222-2222-4222-8222-222222222222";
const L3 = "33333333-3333-4333-8333-333333333333";
const V = "99999999-9999-4999-8999-999999999999";

// One published course: module 1 has L1 (v-a) and an unpublished lesson, module 2 has L2 (v-b), L3 (v-c).
const course = {
  slug: "olqs",
  title: "OLQs",
  summary: "",
  competency: "self_awareness",
  position: 1,
  modules: [
    { title: "Second", position: 2, lessons: [{ id: L3, position: 2, published_version_id: "v-c", published: { title: "C", format: "text", duration_minutes: 4 } }, { id: L2, position: 1, published_version_id: "v-b", published: [{ title: "B", format: "video", duration_minutes: null }] }] },
    { title: "First", position: 1, lessons: [{ id: L1, position: 1, published_version_id: "v-a", published: { title: "A", format: "text", duration_minutes: 5 } }, { id: "draft-only", position: 2, published_version_id: null, published: null }] },
  ],
};

beforeEach(() => {
  vi.mocked(getActor).mockReset().mockResolvedValue(as("student") as never);
  db.queue = [];
  db.rpc.mockReset().mockResolvedValue({ data: null, error: null });
  db.from.mockReset().mockImplementation(() => builder());
});

describe("learning", () => {
  it("shows only published lessons, in order, with progress pinned to the version read", async () => {
    db.queue.push({ data: course, error: null }, { data: [{ lesson_id: L1, version_id: "v-a" }, { lesson_id: L2, version_id: "old" }], error: null });
    const r = await getCourse("olqs");
    expect(r.data?.modules.map((m) => m.title)).toEqual(["First", "Second"]);
    expect(r.data?.modules.flatMap((m) => m.lessons.map((l) => [l.title, l.progress]))).toEqual([
      ["A", "done"],
      ["B", "updated"],
      ["C", "not_started"],
    ]);
  });

  it("counts a lesson read in an earlier version as started", async () => {
    db.queue.push({ data: [course], error: null }, { data: [{ lesson_id: L2, version_id: "old" }], error: null });
    expect((await listCourses()).data?.[0]).toMatchObject({ lessons: 3, completed: 1 });
  });

  it("reports the next lesson to read and the minutes left, from stated lengths", async () => {
    db.queue.push({ data: [course], error: null }, { data: [{ lesson_id: L1, version_id: "v-a" }], error: null });
    // Course order: L1 (done, 5 min), L2 (no length), L3 (4 min).
    expect((await listCourses()).data?.[0]).toMatchObject({ next: { id: L2, title: "B", number: 2 }, minutesLeft: 4 });
  });

  it("does not look up progress for non-students", async () => {
    vi.mocked(getActor).mockResolvedValue(as("mentor") as never);
    db.queue.push({ data: [course], error: null });
    expect((await listCourses()).data?.[0].completed).toBe(0);
    expect(db.from).toHaveBeenCalledTimes(1);
  });

  it("opens the published version and points to the next lesson across modules", async () => {
    db.queue.push({ data: course, error: null }, { data: [], error: null }, { data: { published_version_id: "v-a" }, error: null }, { data: { version: 2, title: "A", format: "text", body: "Body", video_url: null, duration_minutes: 5 }, error: null });
    const r = await getLesson("olqs", L1);
    expect(r.data).toMatchObject({ title: "A", version: 2, progress: "not_started", nextLessonId: L2 });
  });

  it("refuses lessons that aren't published in that course and bad addresses", async () => {
    expect((await getCourse("Bad Slug!")).error?.code).toBe("not_found");
    db.queue.push({ data: course, error: null }, { data: [], error: null });
    expect((await getLesson("olqs", "33333333-3333-4333-8333-000000000000")).error?.code).toBe("not_found");
  });

  it("only students record completions", async () => {
    expect((await completeLesson(L1)).ok).toBe(true);
    expect(db.rpc).toHaveBeenCalledWith("complete_lesson", { p_lesson: L1 });
    vi.mocked(getActor).mockResolvedValue(as("super_admin") as never);
    expect((await completeLesson(L1)).error?.code).toBe("unauthorized");
  });
});

describe("authoring", () => {
  beforeEach(() => vi.mocked(getActor).mockResolvedValue(as("super_admin") as never));

  it("is for super admins only", async () => {
    for (const role of ["student", "mentor", "academy_admin"]) {
      vi.mocked(getActor).mockResolvedValue(as(role) as never);
      expect((await addLesson(L1, "A lesson")).error?.code).toBe("unauthorized");
      expect((await transition(V, "approved", "")).error?.code).toBe("unauthorized");
    }
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("validates a course before saving it", async () => {
    expect((await saveCourse({ slug: "Bad Slug", title: "OLQs", summary: "", competency: "general", status: "draft" })).error?.code).toBe("validation_error");
    expect((await saveCourse({ slug: "olqs", title: "OLQs", summary: "", competency: "astrology", status: "draft" })).error?.code).toBe("validation_error");
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "23505", message: "dup" } });
    expect((await saveCourse({ slug: "olqs", title: "OLQs", summary: "", competency: "general", status: "draft" })).error?.message).toBe("Another course already uses that address.");
  });

  it("returns field errors without calling the database", async () => {
    const r = await saveDraft(V, { title: "x", format: "text", body: "" });
    expect(r.fieldErrors?.title).toBeTruthy();
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("passes the database's reason through when a step is refused", async () => {
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "another reviewer must approve your own lesson" } });
    expect((await transition(V, "approved", "")).error?.message).toBe("Another reviewer must approve your own lesson.");
    expect(db.rpc).toHaveBeenCalledWith("transition_lesson_version", { p_version: V, p_to: "approved", p_note: null });
  });

  it("only allows the known steps", async () => {
    expect((await transition(V, "deprecated", "")).error?.code).toBe("validation_error");
  });
});
