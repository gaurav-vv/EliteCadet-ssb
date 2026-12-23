// Guardian consent (T109). The database (0037) decides the status and refuses
// a student's writes until it is 'ok'; this service reads it and records
// consent for the academy — or, for a student who signed up without an academy,
// for a super admin (0048, specs.md §8a.3d). The student layout uses
// getMyConsentStatus() to send students to /onboarding/consent first.

import { getActor } from "@/lib/server/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import { CONSENT_METHODS, RELATIONSHIPS, type ConsentMethod, type ConsentStatus, type GuardianRelationship, type MyConsentState, type StudentConsentRecord } from "@/types/consent";

const STATUSES: ConsentStatus[] = ["needs_dob", "needs_consent", "ok"];
const fail = <T>(code: "unauthorized" | "not_found" | "validation_error", message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });
const str = (v: unknown) => (typeof v === "string" && v ? v : null);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Age in whole years on `todayIst` (YYYY-MM-DD), from a YYYY-MM-DD date of birth. */
export function ageOn(dob: string, todayIst: string): number {
  const [y, m, d] = dob.split("-").map(Number);
  const [ty, tm, td] = todayIst.split("-").map(Number);
  return ty - y - (tm < m || (tm === m && td < d) ? 1 : 0);
}

export function validateDob(raw: unknown, todayIst: string): { ok: true; value: string } | { ok: false; error: string } {
  const v = String(raw ?? "").trim();
  if (!DATE.test(v) || Number.isNaN(Date.parse(`${v}T00:00:00Z`))) return { ok: false, error: "Enter your date of birth." };
  const age = ageOn(v, todayIst);
  if (age < 13 || age > 40) return { ok: false, error: "Enter your real date of birth (age 13 to 40)." };
  return { ok: true, value: v };
}

export async function getMyConsentStatus(): Promise<ConsentStatus | null> {
  return (await getMyConsent())?.status ?? null;
}

/** The student's status plus whether they belong to an academy (who records consent). */
export async function getMyConsent(): Promise<MyConsentState | null> {
  const a = await getActor();
  if (!a || a.profile.role !== "student") return null;
  const hasAcademy = Boolean(a.profile.academyId);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("consent_status", { p_student: a.id });
  // If the check itself fails, don't lock the student out of reading; the
  // database still refuses any write until consent is in place, and the app
  // turns that refusal into one plain sentence pointing here (mapDbError).
  if (error) {
    console.error(`[consent] status check failed: code=${error.code ?? "none"}`);
    return { status: "ok", hasAcademy };
  }
  return { status: STATUSES.includes(data as ConsentStatus) ? (data as ConsentStatus) : "ok", hasAcademy };
}

export async function setMyDateOfBirth(raw: unknown, todayIst: string): Promise<ServiceResult<{ status: ConsentStatus }>> {
  const a = await getActor();
  if (!a || a.profile.role !== "student") return fail("unauthorized", "Only a student gives a date of birth.");
  const v = validateDob(raw, todayIst);
  if (!v.ok) return fail("validation_error", v.error);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_my_date_of_birth", { p_dob: v.value });
  if (error?.code === "23514") return fail("validation_error", a.profile.academyId ? "Your date of birth is already recorded. If it's wrong, ask your academy to correct it." : "Your date of birth is already recorded. If it's wrong, the EliteCadet team can correct it.");
  if (error) return mapDbError(error, "We couldn't save your date of birth. Please try again.");
  return { ok: true, data: { status: STATUSES.includes(data as ConsentStatus) ? (data as ConsentStatus) : "needs_consent" } };
}

async function academyAdmin() {
  const a = await getActor();
  return a && (a.profile.role === "academy_admin" || a.profile.role === "super_admin") ? a : null;
}

export async function getStudentConsent(studentId: string, todayIst: string = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10)): Promise<ServiceResult<StudentConsentRecord>> {
  if (!(await academyAdmin())) return fail("unauthorized", "Only the student's academy manages consent.");
  if (!isUuid(studentId)) return fail("not_found", "That student isn't available.");
  const supabase = await createClient();
  const [status, row] = await Promise.all([
    supabase.rpc("consent_status", { p_student: studentId }),
    supabase.from("student_consents").select("date_of_birth, guardian_name, guardian_relationship, consent_method, recorded_at, withdrawn_at, withdrawn_reason").eq("student_id", studentId).maybeSingle(),
  ]);
  if (status.error?.code === "42501") return fail("not_found", "That student isn't available.");
  const error = status.error ?? row.error;
  if (error) return mapDbError(error, "We couldn't load the consent record. Please try again.");
  const r = (row.data ?? {}) as Record<string, unknown>;
  const dob = str(r.date_of_birth);
  return {
    ok: true,
    data: {
      status: STATUSES.includes(status.data as ConsentStatus) ? (status.data as ConsentStatus) : "needs_dob",
      dateOfBirth: dob,
      minor: dob ? ageOn(dob, todayIst) < 18 : false,
      guardianName: str(r.guardian_name),
      relationship: (str(r.guardian_relationship) as GuardianRelationship | null) ?? null,
      method: (str(r.consent_method) as ConsentMethod | null) ?? null,
      recordedAt: str(r.recorded_at),
      withdrawnAt: str(r.withdrawn_at),
      withdrawnReason: str(r.withdrawn_reason),
    },
  };
}

export async function recordConsent(studentId: string, input: { guardianName: unknown; relationship: unknown; method: unknown }): Promise<ServiceResult<null>> {
  if (!(await academyAdmin())) return fail("unauthorized", "Only the student's academy records consent.");
  if (!isUuid(studentId)) return fail("not_found", "That student isn't available.");
  const name = String(input.guardianName ?? "").trim();
  if (name.length < 2 || name.length > 120) return fail("validation_error", "Enter the guardian's full name.");
  if (!(String(input.relationship) in RELATIONSHIPS)) return fail("validation_error", "Choose the guardian's relationship.");
  if (!(String(input.method) in CONSENT_METHODS)) return fail("validation_error", "Choose how consent was given.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("record_guardian_consent", { p_student: studentId, p_guardian_name: name, p_relationship: input.relationship, p_method: input.method });
  if (error?.code === "42501") return fail("not_found", "That student isn't available.");
  if (error?.code === "23514") return fail("validation_error", "The student needs to give their date of birth first.");
  return error ? mapDbError(error, "We couldn't record consent. Please try again.") : { ok: true, data: null };
}

export async function withdrawConsent(studentId: string, reason: unknown): Promise<ServiceResult<null>> {
  if (!(await academyAdmin())) return fail("unauthorized", "Only the student's academy manages consent.");
  if (!isUuid(studentId)) return fail("not_found", "That student isn't available.");
  const r = String(reason ?? "").trim();
  if (r.length < 3) return fail("validation_error", "Give a reason for withdrawing consent.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("withdraw_guardian_consent", { p_student: studentId, p_reason: r.slice(0, 500) });
  if (error?.code === "42501") return fail("not_found", "That student isn't available.");
  if (error?.code === "23514") return fail("validation_error", "There is no active consent to withdraw.");
  return error ? mapDbError(error, "We couldn't withdraw consent. Please try again.") : { ok: true, data: null };
}

export async function correctDateOfBirth(studentId: string, raw: unknown, reason: unknown, todayIst: string): Promise<ServiceResult<null>> {
  if (!(await academyAdmin())) return fail("unauthorized", "Only the student's academy manages consent.");
  if (!isUuid(studentId)) return fail("not_found", "That student isn't available.");
  const v = validateDob(raw, todayIst);
  if (!v.ok) return fail("validation_error", v.error.replace("your real", "a"));
  const r = String(reason ?? "").trim();
  if (r.length < 3) return fail("validation_error", "Give a reason for the correction.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("correct_date_of_birth", { p_student: studentId, p_dob: v.value, p_reason: r.slice(0, 500) });
  if (error?.code === "42501") return fail("not_found", "That student isn't available.");
  return error ? mapDbError(error, "We couldn't correct the date of birth. Please try again.") : { ok: true, data: null };
}
