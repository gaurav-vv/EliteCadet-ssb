"use server";

import { revalidatePath } from "next/cache";
import { reviewAiEvaluation } from "@/lib/server/ai/reviews";

export async function reviewAiEvaluationAction(evaluationId: string, verdict: string, note: string, overrides: { dimension: string; rating: string; reason: string }[]) {
  const r = await reviewAiEvaluation(evaluationId, verdict, note, overrides);
  if (r.ok) revalidatePath("/mentor/mentees", "layout");
  return r;
}
