// AI feedback on psychology practice (T102). Evaluations are written by the
// worker (0017/0018). The student sees their own; a mentor sees a mentee's
// (getMyMentee scope + RLS). Academy admins never see feedback text. The only
// write here is a student asking for failed feedback again (0050).

import { getMyMentee } from "@/lib/server/academy-people/service";
import { getActor } from "@/lib/server/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import { PSYCHOLOGY_ACTIVITIES } from "@/lib/practice/activities";
import type { AiConfidence, AiDimension, AiEvaluation, AiFeedbackState, AiRating, AiReview, AiReviewVerdict, PsychologyAttemptSummary, PsychologyAttemptView } from "@/types/ai";

type Row = Record<string, unknown>;
type Test = PsychologyAttemptView["test"];
const TESTS: Test[] = ["tat", "wat", "srt", "sdt"];
const EVALUATED: Test[] = [...TESTS, "lecturette", "gpe"];
const RATINGS: AiRating[] = ["needs_attention", "developing", "strong"];
const LEVELS: AiConfidence[] = ["low", "medium", "high"];
const NOT_FOUND = "That practice attempt isn't available.";
const fail = <T>(code: "unauthorized" | "not_found" | "validation_error", message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });

const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : "");
const isTest = (v: unknown): v is Test => typeof v === "string" && (EVALUATED as string[]).includes(v);
export const testTitle = (t: Test) => (t === "lecturette" ? "Lecturette" : t === "gpe" ? "Group Planning Exercise" : (PSYCHOLOGY_ACTIVITIES.find((a) => a.testType === t)?.title ?? t.toUpperCase()));

/** Every AI evaluation read includes its id and any mentor review (0030). */
export const EVAL_COLUMNS = "id, dimensions, feedback, overall_confidence, created_at, review:ai_evaluation_reviews(verdict, note, overrides, updated_at, mentor:profiles!ai_evaluation_reviews_mentor_id_fkey(full_name))";

const VERDICTS: AiReviewVerdict[] = ["agree", "partly", "disagree"];

export function toReview(raw: unknown): AiReview | null {
  const r = (Array.isArray(raw) ? raw[0] : raw) as Row | null | undefined;
  if (!r || !VERDICTS.includes(r.verdict as AiReviewVerdict) || typeof r.note !== "string") return null;
  const mentor = (Array.isArray(r.mentor) ? r.mentor[0] : r.mentor) as Row | null | undefined;
  const overrides = (Array.isArray(r.overrides) ? r.overrides : []).flatMap((o: unknown) => {
    const x = (typeof o === "object" && o !== null ? o : {}) as Row;
    return typeof x.dimension === "string" && RATINGS.includes(x.rating as AiRating) && typeof x.reason === "string" ? [{ dimension: x.dimension, rating: x.rating as AiRating, reason: str(x.reason, 500) }] : [];
  });
  return { verdict: r.verdict as AiReviewVerdict, note: str(r.note, 2000), mentorName: typeof mentor?.full_name === "string" && mentor.full_name ? mentor.full_name : null, updatedAt: str(r.updated_at, 40), overrides };
}

// Validate stored JSON at the boundary: anything malformed is dropped rather
// than shown half-rendered.
export function toEvaluation(row: Row): AiEvaluation | null {
  if (!Array.isArray(row.dimensions) || typeof row.feedback !== "object" || row.feedback === null) return null;
  const f = row.feedback as Row;
  const dimensions = (row.dimensions as unknown[]).flatMap((d): AiDimension[] => {
    if (typeof d !== "object" || d === null) return [];
    const x = d as Row;
    if (typeof x.dimension !== "string" || !RATINGS.includes(x.rating as AiRating) || !LEVELS.includes(x.confidence as AiConfidence)) return [];
    return [{ id: x.dimension, name: str(x.name, 80) || x.dimension, rating: x.rating as AiRating, confidence: x.confidence as AiConfidence, evidence: Array.isArray(x.evidence) ? x.evidence.map((e) => str(e, 400)).filter(Boolean) : [], note: str(x.note, 400) }];
  });
  const feedback = { observation: str(f.observation, 600), evidence: str(f.evidence, 600), impact: str(f.impact, 600), improvementAction: str(f.improvement_action, 600), recommendedPractice: str(f.recommended_practice, 600) };
  if (dimensions.length === 0 || Object.values(feedback).some((v) => !v)) return null;
  return {
    id: str(row.id, 40),
    label: "AI-generated practice evaluation",
    dimensions,
    feedback,
    overallConfidence: LEVELS.includes(row.overall_confidence as AiConfidence) ? (row.overall_confidence as AiConfidence) : "low",
    createdAt: str(row.created_at, 40),
    review: toReview(row.review),
  };
}

/** A student may ask for failed feedback again this many times per attempt (0050 enforces it). */
export const MAX_FEEDBACK_RETRIES = 3;

/** Present when the job read included its id and retry count (practice attempts do). */
export interface AiFeedbackRetry {
  jobId: string;
  triesLeft: number;
}

/**
 * AiFeedbackState plus, when feedback failed for good, what the student can do
 * about it. Assignable to AiFeedbackState, so every existing consumer keeps working.
 */
export type AiFeedbackViewState = AiFeedbackState | { status: "unavailable"; retry: AiFeedbackRetry | null };

export function feedbackState(job: Row | undefined, evaluation: Row | undefined): AiFeedbackViewState {
  const parsed = evaluation ? toEvaluation(evaluation) : null;
  if (parsed) return { status: "ready", evaluation: parsed };
  if (!job) return { status: "none" };
  if (job.status === "succeeded") return { status: "unavailable" }; // stored but unreadable: can't be re-run
  if (job.status !== "dead") return { status: "pending" };
  // Only a dead job can be queued again, and only if this read knows which job it is.
  if (typeof job.id !== "string" || typeof job.student_retries !== "number") return { status: "unavailable" };
  return { status: "unavailable", retry: { jobId: job.id, triesLeft: Math.max(0, MAX_FEEDBACK_RETRIES - job.student_retries) } };
}

function itemsFrom(job: Row | undefined): { prompt: string; response: string }[] | null {
  const items = (job?.input as Row | undefined)?.items;
  if (!Array.isArray(items)) return null;
  return items.flatMap((it) => (typeof it === "object" && it !== null ? [{ prompt: str((it as Row).prompt), response: str((it as Row).response, 5000) }] : []));
}

async function loadAttempt(attemptId: string, studentId: string): Promise<ServiceResult<PsychologyAttemptView>> {
  const supabase = await createClient();
  const { data: attempt, error } = await supabase.from("practice_attempts").select("id, bank_slug, mode, answers, submitted_at").eq("id", attemptId).eq("student_id", studentId).maybeSingle();
  if (error) return mapDbError(error, "We couldn't load this attempt. Please try again.");
  if (!attempt || attempt.mode !== "test" || !isTest(attempt.bank_slug)) return fail("not_found", NOT_FOUND);

  const [jobs, evaluations] = await Promise.all([
    supabase.from("ai_jobs").select("id, status, input, student_retries").eq("subject_type", "practice_attempt").eq("subject_id", attemptId).order("created_at", { ascending: false }).limit(1),
    supabase.from("ai_evaluations").select(EVAL_COLUMNS).eq("subject_type", "practice_attempt").eq("subject_id", attemptId).order("created_at", { ascending: false }).limit(1),
  ]);
  const failed = jobs.error ?? evaluations.error;
  if (failed) return mapDbError(failed, "We couldn't load the feedback. Please try again.");
  const job = (jobs.data ?? [])[0] as Row | undefined;

  // The job holds a snapshot of the questions; without one (nothing was
  // written) fall back to the bank's current wording.
  let items = itemsFrom(job);
  if (!items) {
    const answers = Array.isArray(attempt.answers) ? (attempt.answers as Row[]) : [];
    const ids = answers.map((a) => a.itemId).filter((id): id is string => typeof id === "string" && isUuid(id));
    const { data: rows } = ids.length > 0 ? await supabase.from("practice_items").select("id, prompt").in("id", ids) : { data: [] };
    const prompts = new Map(((rows ?? []) as Row[]).map((r) => [r.id as string, str(r.prompt)]));
    items = answers.map((a) => ({ prompt: prompts.get(a.itemId as string) ?? "Question no longer available", response: str(a.response, 5000) }));
  }

  return {
    ok: true,
    data: { id: attempt.id, test: attempt.bank_slug, title: testTitle(attempt.bank_slug), submittedAt: str(attempt.submitted_at, 40), items, feedback: feedbackState(job, (evaluations.data ?? [])[0] as Row | undefined) },
  };
}

export async function getMyPsychologyAttempt(attemptId: string): Promise<ServiceResult<PsychologyAttemptView>> {
  const me = await getActor();
  if (!me || me.profile.role !== "student") return fail("unauthorized", "Only a student can open their practice feedback.");
  if (!isUuid(attemptId)) return fail("not_found", NOT_FOUND);
  return loadAttempt(attemptId, me.id);
}

export async function getMenteePsychologyAttempt(studentId: string, attemptId: string): Promise<ServiceResult<PsychologyAttemptView>> {
  if (!isUuid(attemptId)) return fail("not_found", NOT_FOUND);
  const scope = await getMyMentee(studentId); // "not found" unless in this mentor's batches
  if (!scope.ok) return scope as ServiceResult<never>;
  return loadAttempt(attemptId, studentId);
}

const RETRY_NOT_FOUND = "That feedback isn't available.";

/**
 * The student asks for feedback that failed to be prepared again. The database
 * checks they own it, that consent is in place and that they have tries left.
 * Their answers were stored before the job existed, so nothing is lost either way.
 */
export async function retryMyFeedback(jobId: string): Promise<ServiceResult<{ status: "queued" | "pending" }>> {
  const me = await getActor();
  if (!me || me.profile.role !== "student") return fail("unauthorized", "Only a student can ask for their feedback again.");
  if (!isUuid(jobId)) return fail("not_found", RETRY_NOT_FOUND);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("retry_my_ai_feedback", { p_job: jobId });
  if (error) {
    if (error.code === "54000") return fail("validation_error", `You've already tried ${MAX_FEEDBACK_RETRIES} times for this attempt. Your answers are saved.`);
    if (error.code === "23514") return fail("validation_error", "This feedback can't be prepared again. Your answers are saved.");
    // Not theirs / unknown job: one plain answer. A consent refusal gets the shared consent message.
    if (error.code === "42501" && !/consent/i.test(error.message ?? "")) return fail("not_found", RETRY_NOT_FOUND);
    return mapDbError(error, "We couldn't try again just now. Please check your connection and tap Try again.");
  }
  return { ok: true, data: { status: data === "pending" ? "pending" : "queued" } };
}

export async function getMyPsychologyHistory(limit = 20, banks: Test[] = TESTS): Promise<ServiceResult<PsychologyAttemptSummary[]>> {
  const me = await getActor();
  if (!me || me.profile.role !== "student") return fail("unauthorized", "Only a student has practice history.");
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("practice_attempts")
    .select("id, bank_slug, answers, submitted_at")
    .eq("student_id", me.id)
    .eq("mode", "test")
    .in("bank_slug", banks)
    .order("submitted_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 50));
  if (error) return mapDbError(error, "We couldn't load your practice history. Please try again.");
  const attempts = (data ?? []) as Row[];
  const ids = attempts.map((a) => a.id as string);
  const [jobs, evaluations] = ids.length
    ? await Promise.all([
        supabase.from("ai_jobs").select("subject_id, status").eq("subject_type", "practice_attempt").in("subject_id", ids),
        supabase.from("ai_evaluations").select(`subject_id, ${EVAL_COLUMNS}`).eq("subject_type", "practice_attempt").in("subject_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const jobBy = new Map(((jobs.data ?? []) as Row[]).map((j) => [j.subject_id as string, j]));
  const evalBy = new Map(((evaluations.data ?? []) as Row[]).map((e) => [e.subject_id as string, e]));
  return {
    ok: true,
    data: attempts.flatMap((a): PsychologyAttemptSummary[] => {
      if (!isTest(a.bank_slug)) return [];
      const answers = Array.isArray(a.answers) ? (a.answers as Row[]) : [];
      return [{
        id: a.id as string,
        test: a.bank_slug,
        title: testTitle(a.bank_slug),
        submittedAt: str(a.submitted_at, 40),
        answered: answers.filter((x) => str(x.response).trim() !== "").length,
        total: answers.length,
        feedback: feedbackState(jobBy.get(a.id as string), evalBy.get(a.id as string)).status,
      }];
    }),
  };
}
