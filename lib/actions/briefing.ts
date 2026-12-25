"use server";

import { revalidatePath } from "next/cache";
import { requestBriefing } from "@/lib/server/briefing/service";

export async function requestBriefingAction(sessionId: string, studentId: string) {
  const result = await requestBriefing(sessionId, studentId);
  if (result.ok) revalidatePath(`/mentor/sessions/${sessionId}`, "layout");
  return result;
}
