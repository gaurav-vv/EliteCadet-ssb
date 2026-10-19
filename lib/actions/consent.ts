"use server";

import { revalidatePath } from "next/cache";
import { correctDateOfBirth, recordConsent, setMyDateOfBirth, withdrawConsent } from "@/lib/server/consent/service";

const todayIst = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

export async function setMyDateOfBirthAction(dob: string) {
  const r = await setMyDateOfBirth(dob, todayIst());
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

export async function recordConsentAction(studentId: string, input: { guardianName: string; relationship: string; method: string }) {
  const r = await recordConsent(studentId, input);
  if (r.ok) revalidatePath(`/academy/students/${studentId}`);
  return r;
}

export async function withdrawConsentAction(studentId: string, reason: string) {
  const r = await withdrawConsent(studentId, reason);
  if (r.ok) revalidatePath(`/academy/students/${studentId}`);
  return r;
}

export async function correctDateOfBirthAction(studentId: string, dob: string, reason: string) {
  const r = await correctDateOfBirth(studentId, dob, reason, todayIst());
  if (r.ok) revalidatePath(`/academy/students/${studentId}`);
  return r;
}
