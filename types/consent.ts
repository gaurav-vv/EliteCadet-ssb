// Guardian consent for under-18 students (T109, DPDP Act 2023 s.9). Decision
// 2026-10-19: the academy collects the signed form and records it here.
// Decision 2026-12-24 (specs.md §8a.3d): for a student who signed up without an
// academy, a super admin records it instead (0048).

export type ConsentStatus = "needs_dob" | "needs_consent" | "ok";

/** The signed-in student's own consent state, and who will record consent for them. */
export interface MyConsentState {
  status: ConsentStatus;
  // false: signed up on their own, so the EliteCadet team (a super admin) records consent.
  hasAcademy: boolean;
}
export type GuardianRelationship = "mother" | "father" | "legal_guardian";
export type ConsentMethod = "signed_paper_form" | "signed_digital_form";

export const RELATIONSHIPS: Record<GuardianRelationship, string> = { mother: "Mother", father: "Father", legal_guardian: "Legal guardian" };
export const CONSENT_METHODS: Record<ConsentMethod, string> = { signed_paper_form: "Signed paper form", signed_digital_form: "Signed digital form" };

export interface StudentConsentRecord {
  status: ConsentStatus;
  dateOfBirth: string | null;
  minor: boolean;
  guardianName: string | null;
  relationship: GuardianRelationship | null;
  method: ConsentMethod | null;
  recordedAt: string | null;
  withdrawnAt: string | null;
  withdrawnReason: string | null;
}
