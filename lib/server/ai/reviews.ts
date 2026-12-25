// A mentor's review of an AI evaluation (0030; PRD §10.6, §12.12): kept
// beside the AI's, never replacing it, and final where they disagree. The
// database checks the reviewer teaches the student.

import { getActor } from "@/lib/server/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import type { AiRating, AiReviewVerdict } from "@/types/ai";

const VERDICTS: AiReviewVerdict[] = ["agree", "partly", "disagree"];
const RATINGS: AiRating[] = ["needs_attention", "developing", "strong"];

export type ReviewOverride = { dimension: string; rating: AiRating; reason: string };

export function validateReview(verdict: unknown, note: unknown, overrides: unknown): { ok: true; value: { verdict: AiReviewVerdict; note: string; overrides: ReviewOverride[] } } | { ok: false; error: string } {
  if (!VERDICTS.includes(verdict as AiReviewVerdict)) return { ok: false, error: "Choose whether you agree." };
  const n = String(note ?? "").trim();
  if (n.length < 3 || n.length > 2000) return { ok: false, error: "Add a note for the student (3–2,000 characters)." };
  const list = (Array.isArray(overrides) ? overrides : []).slice(0, 12);
  const clean: ReviewOverride[] = [];
  for (const o of list) {
    const x = (typeof o === "object" && o !== null ? o : {}) as Record<string, unknown>;
    if (typeof x.dimension !== "string" || !x.dimension) continue;
    if (!RATINGS.includes(x.rating as AiRating)) return { ok: false, error: "Choose a rating for each correction." };
    const reason = String(x.reason ?? "").trim();
    if (reason.length < 3 || reason.length > 500) return { ok: false, error: "Give a short reason for each correction." };
    if (clean.some((c) => c.dimension === x.dimension)) continue;
    clean.push({ dimension: x.dimension, rating: x.rating as AiRating, reason });
  }
  if (verdict === "agree" && clean.length > 0) return { ok: false, error: "If you agree, there's nothing to correct — choose “partly” instead." };
  if (verdict === "disagree" && clean.length === 0) return { ok: false, error: "Correct at least one rating you disagree with." };
  return { ok: true, value: { verdict: verdict as AiReviewVerdict, note: n, overrides: clean } };
}

export async function reviewAiEvaluation(evaluationId: string, verdict: unknown, note: unknown, overrides: unknown): Promise<ServiceResult<null>> {
  const a = await getActor();
  if (!a || a.profile.role !== "mentor") return { ok: false, error: { code: "unauthorized", message: "Only a mentor reviews AI feedback." } };
  if (!isUuid(evaluationId)) return { ok: false, error: { code: "not_found", message: "That feedback isn't available." } };
  const v = validateReview(verdict, note, overrides);
  if (!v.ok) return { ok: false, error: { code: "validation_error", message: v.error } };
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_ai_evaluation", { p_evaluation: evaluationId, p_verdict: v.value.verdict, p_note: v.value.note, p_overrides: v.value.overrides });
  if (error?.code === "42501") return { ok: false, error: { code: "not_found", message: "That feedback isn't available." } };
  if (error?.code === "23514") return { ok: false, error: { code: "validation_error", message: "Check the corrections: each needs a rating and a reason." } };
  if (error) return mapDbError(error, "We couldn't save your review. Please try again.");
  return { ok: true, data: null };
}
