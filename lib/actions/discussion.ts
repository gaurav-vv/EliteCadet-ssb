"use server";

// Group Discussion Server Actions — thin entry points over lib/server/ai/discussion.ts.

import { revalidatePath } from "next/cache";
import * as service from "@/lib/server/ai/discussion";

export async function startDiscussionAction(topicKey: unknown) {
  return service.startDiscussion(topicKey);
}

export async function postContributionAction(sessionId: string, body: unknown) {
  const result = await service.postContribution(sessionId, body);
  if (result.ok) revalidatePath(`/student/practice/gto/gd/${sessionId}`);
  return result;
}

export async function moveOnAction(sessionId: string) {
  const result = await service.moveOn(sessionId);
  if (result.ok) revalidatePath(`/student/practice/gto/gd/${sessionId}`);
  return result;
}
