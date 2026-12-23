"use server";

// Weekly contest Server Actions (T121) — thin entry points; the rules live in
// lib/server/contests/service.ts and the 0047 database functions.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as service from "@/lib/server/contests/service";

const BASE = "/student/practice/contests";

/** Form action: start (or resume) and go to the attempt. Only a consent refusal says "consent". */
export async function startContestAction(formData: FormData) {
  const id = String(formData.get("contestId") ?? "");
  const result = await service.startContest(id);
  if (!result.ok) redirect(`${BASE}?error=${startErrorParam(result.error?.code)}`);
  revalidatePath(BASE);
  redirect(`${BASE}/${id}`);
}

function startErrorParam(code: string | undefined): "consent" | "start" {
  return code === "consent_required" ? "consent" : "start";
}

export async function answerContestAction(id: string, key: string, optionId: string) {
  return service.answerContest(id, key, optionId);
}

export async function finishContestAction(id: string) {
  const result = await service.finishContest(id);
  if (result.ok) revalidatePath(BASE, "layout");
  return result;
}
