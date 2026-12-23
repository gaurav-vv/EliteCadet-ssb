// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => ({ rpc: db.rpc, from: db.from }) }));
vi.mock("@/lib/server/auth/guard", () => ({ getActor: vi.fn() }));

import { getActor } from "@/lib/server/auth/guard";
import { ageOn, getMyConsent, getMyConsentStatus, recordConsent, setMyDateOfBirth, validateDob } from "@/lib/server/consent/service";
import { NETWORK_MESSAGE, safeAction } from "@/lib/utils/safe-action";

const as = (role: string, academyId: string | null = "a") => ({ id: "u1", email: null, profile: { id: "u1", role, fullName: "U", academyId, status: "active" } });
const S = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.mocked(getActor).mockReset().mockResolvedValue(as("student") as never);
  db.rpc.mockReset().mockResolvedValue({ data: "ok", error: null });
});

describe("guardian consent", () => {
  it("works out age by calendar date in IST", () => {
    expect(ageOn("2008-10-20", "2026-10-19")).toBe(17);
    expect(ageOn("2008-10-19", "2026-10-19")).toBe(18);
    expect(validateDob("2014-01-01", "2026-10-19")).toEqual({ ok: false, error: "Enter your real date of birth (age 13 to 40)." });
    expect(validateDob("not a date", "2026-10-19").ok).toBe(false);
    expect(validateDob("2009-05-05", "2026-10-19")).toEqual({ ok: true, value: "2009-05-05" });
  });

  it("only students give a date of birth; the result says whether consent is needed", async () => {
    db.rpc.mockResolvedValueOnce({ data: "needs_consent", error: null });
    expect((await setMyDateOfBirth("2010-01-01", "2026-10-19")).data).toEqual({ status: "needs_consent" });
    expect(db.rpc).toHaveBeenCalledWith("set_my_date_of_birth", { p_dob: "2010-01-01" });
    vi.mocked(getActor).mockResolvedValue(as("mentor") as never);
    expect((await setMyDateOfBirth("2010-01-01", "2026-10-19")).error?.code).toBe("unauthorized");
  });

  it("the status check never blocks staff, and a failed check doesn't lock a student out of reading", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "XX000", message: "boom" } });
    expect(await getMyConsentStatus()).toBe("ok");
    vi.mocked(getActor).mockResolvedValue(as("mentor") as never);
    expect(await getMyConsentStatus()).toBeNull();
  });

  it("says whether the student has an academy, so the waiting page names who records consent", async () => {
    db.rpc.mockResolvedValue({ data: "needs_consent", error: null });
    expect(await getMyConsent()).toEqual({ status: "needs_consent", hasAcademy: true });
    vi.mocked(getActor).mockResolvedValue(as("student", null) as never);
    expect(await getMyConsent()).toEqual({ status: "needs_consent", hasAcademy: false });
    vi.mocked(getActor).mockResolvedValue(as("super_admin", null) as never);
    expect(await getMyConsent()).toBeNull();
  });

  it("a second date of birth is refused, naming who can correct it", async () => {
    db.rpc.mockResolvedValue({ data: null, error: { code: "23514", message: "already recorded" } });
    expect((await setMyDateOfBirth("2010-01-01", "2026-10-19")).error?.message).toMatch(/ask your academy/);
    vi.mocked(getActor).mockResolvedValue(as("student", null) as never);
    const r = await setMyDateOfBirth("2010-01-01", "2026-10-19");
    expect(r.error?.message).toMatch(/EliteCadet team can correct it/);
    expect(r.error?.message).not.toMatch(/academy/);
  });

  it("a super admin records consent for a student with no academy", async () => {
    vi.mocked(getActor).mockResolvedValue(as("super_admin", null) as never);
    db.rpc.mockResolvedValueOnce({ data: null, error: null });
    expect((await recordConsent(S, { guardianName: "Meera Rao", relationship: "mother", method: "signed_digital_form" })).ok).toBe(true);
    expect(db.rpc).toHaveBeenCalledWith("record_guardian_consent", { p_student: S, p_guardian_name: "Meera Rao", p_relationship: "mother", p_method: "signed_digital_form" });
  });

  it("records consent only from the academy, with a parent or guardian and a signed form", async () => {
    vi.mocked(getActor).mockResolvedValue(as("academy_admin") as never);
    expect((await recordConsent(S, { guardianName: "M", relationship: "mother", method: "signed_paper_form" })).error?.code).toBe("validation_error");
    expect((await recordConsent(S, { guardianName: "Meera Rao", relationship: "aunt", method: "signed_paper_form" })).error?.code).toBe("validation_error");
    expect((await recordConsent(S, { guardianName: "Meera Rao", relationship: "mother", method: "verbal" })).error?.code).toBe("validation_error");
    db.rpc.mockResolvedValueOnce({ data: null, error: null });
    expect((await recordConsent(S, { guardianName: "Meera Rao", relationship: "mother", method: "signed_paper_form" })).ok).toBe(true);
    db.rpc.mockResolvedValueOnce({ data: null, error: { code: "42501", message: "not allowed" } });
    expect((await recordConsent(S, { guardianName: "Meera Rao", relationship: "mother", method: "signed_paper_form" })).error?.code).toBe("not_found");
    vi.mocked(getActor).mockResolvedValue(as("mentor") as never);
    expect((await recordConsent(S, { guardianName: "Meera Rao", relationship: "mother", method: "signed_paper_form" })).error?.code).toBe("unauthorized");
  });
});

describe("safeAction", () => {
  it("turns a dropped connection into a plain failure the form can show", async () => {
    expect(await safeAction(Promise.reject(new TypeError("Failed to fetch")))).toMatchObject({ ok: false, error: { code: "network", message: NETWORK_MESSAGE } });
    expect(await safeAction(Promise.resolve({ ok: true, data: 1 }))).toEqual({ ok: true, data: 1 });
  });
});
