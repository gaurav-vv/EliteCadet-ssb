// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const sb = vi.hoisted(() => ({ from: vi.fn(), insert: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ from: sb.from }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));

import { getActor } from "@/lib/server/auth/guard";
import { createAcademyDocument, validateDocument } from "@/lib/server/content/academy-service";

const as = (role: string, academyId: string | null = "ac-1") => ({ id: "u1", email: null, profile: { id: "u1", role, fullName: "U", academyId, status: "active" } });

beforeEach(() => {
  vi.mocked(getActor).mockReset().mockResolvedValue(as("academy_admin") as never);
  const chain = { insert: sb.insert, select: vi.fn(() => chain), single: vi.fn(async () => ({ data: { id: "d1" }, error: null })) };
  sb.insert.mockReset().mockReturnValue(chain);
  sb.from.mockReset().mockReturnValue(chain);
});

describe("academy documents", () => {
  it("validates title, category and audience", () => {
    expect(validateDocument({ title: "x", description: "", category: "general", targetRole: "both" }).ok).toBe(false);
    expect(validateDocument({ title: "Timetable", description: "", category: "astrology", targetRole: "both" }).ok).toBe(false);
    expect(validateDocument({ title: "Timetable", description: "", category: "general", targetRole: "everyone" }).ok).toBe(false);
    expect(validateDocument({ title: "  Timetable  ", description: "", category: "general", targetRole: "both" })).toEqual({ ok: true, value: { title: "Timetable", description: null, category: "general", target_role: "both" } });
  });

  it("creates a draft owned by the admin's own academy, never another", async () => {
    expect((await createAcademyDocument({ title: "Timetable", description: "", category: "general", targetRole: "both" })).data).toEqual({ id: "d1" });
    expect(sb.insert).toHaveBeenCalledWith(expect.objectContaining({ owner_type: "academy", owner_academy_id: "ac-1", owner_id: "u1", status: "draft", type: "document" }));
  });

  it("is for academy admins only", async () => {
    for (const role of ["student", "mentor", "super_admin"]) {
      vi.mocked(getActor).mockResolvedValue(as(role) as never);
      expect((await createAcademyDocument({ title: "Timetable", description: "", category: "general", targetRole: "both" })).error?.code).toBe("unauthorized");
    }
    expect(sb.insert).not.toHaveBeenCalled();
  });
});
