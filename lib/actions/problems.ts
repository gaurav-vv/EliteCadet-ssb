"use server";

// Problem set Server Actions (T119) — thin entry points; the rules live in
// lib/server/problems/service.ts and the 0046 database functions.

import { revalidatePath } from "next/cache";
import * as service from "@/lib/server/problems/service";

export async function submitProblemAction(key: string, optionId: string, clientKey: string) {
  const result = await service.submitProblem(key, optionId, clientKey);
  if (result.ok) revalidatePath("/student/practice/problems", "layout");
  return result;
}

export async function revealSolutionAction(key: string) {
  const result = await service.revealSolution(key);
  if (result.ok) revalidatePath("/student/practice/problems", "layout");
  return result;
}

export async function setLeaderboardOptInAction(join: boolean) {
  const result = await service.setMyLeaderboardOptIn(join);
  if (result.ok) revalidatePath("/student/practice/problems/leaderboard");
  return result;
}
