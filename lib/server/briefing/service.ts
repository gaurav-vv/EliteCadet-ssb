// Pre-session briefings (T107, FR-MENT-01). The session's mentor only: the
// 0023 functions re-check that, and RLS hides briefings from everyone else.

import { getActor } from "@/lib/server/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import type { Briefing, BriefingFacts, BriefingRosterRow, BriefingStatus, BriefingSummary, Level } from "@/types/briefing";

type Row = Record<string, unknown>;
const NOT_FOUND = "That session or student isn't available.";
const fail = <T>(code: "unauthorized" | "not_found" | "validation_error", message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });
const o = (v: unknown): Row => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Row) : {});
const arr = (v: unknown): Row[] => (Array.isArray(v) ? v.map(o) : []);
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const num = (v: unknown) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const count = (v: unknown) => num(v) ?? 0;
const LEVELS: Level[] = ["strong", "developing", "needs_attention"];
const level = (v: unknown): Level | null => (LEVELS.includes(v as Level) ? (v as Level) : null);
const STATUSES: BriefingStatus[] = ["preparing", "ready", "unavailable"];

const part = (v: unknown) => {
  const p = o(v);
  const c = num(p.correct);
  const t = num(p.total);
  return c !== null && t ? { correct: c, total: t } : null;
};

/** The facts JSON, checked at the boundary. */
export function toFacts(raw: unknown): BriefingFacts {
  const r = o(raw);
  const s = o(r.student);
  const a = o(r.activity_28d);
  const d = r.diagnostic ? o(r.diagnostic) : null;
  return {
    student: { firstName: str(s.first_name) ?? "the student", entryScheme: str(s.entry_scheme), targetSsbDate: str(s.target_ssb_date), selfReportedStage: str(s.self_reported_stage), dailyStudyMinutes: num(s.daily_study_minutes) },
    mentorReviews: arr(r.mentor_reviews).map((m) => ({
      assessment: str(m.assessment) ?? "Assessment",
      category: str(m.category) ?? "general",
      scorePct: num(m.score_pct),
      reviewedOn: str(m.reviewed_on),
      areasToImprove: str(m.areas_to_improve),
      ratings: arr(m.ratings).flatMap((x) => (level(x.rating) && str(x.dimension) ? [{ dimension: x.dimension as string, rating: level(x.rating)!, recommendation: str(x.recommendation) ?? "" }] : [])),
    })),
    aiPracticeFeedback: arr(r.ai_practice_feedback).map((e) => ({
      practice: str(e.practice) ?? "practice",
      on: str(e.on),
      ratings: arr(e.ratings).flatMap((x) => (level(x.rating) && str(x.dimension) ? [{ dimension: x.dimension as string, rating: level(x.rating)! }] : [])),
      suggestedAction: str(e.suggested_action),
    })),
    activity28d: { practiceQuestions: count(a.practice_questions), timedTests: count(a.timed_tests), aiInterviews: count(a.ai_interviews), lessonsAndLibrary: count(a.lessons_and_library), sessionsAttended: count(a.sessions_attended), sessionsMissed: count(a.sessions_missed) },
    lastActiveOn: str(r.last_active_on),
    diagnostic: d ? { kind: str(d.kind) ?? "baseline", on: str(d.on), knowledge: part(o(d.sections).knowledge), reasoning: part(o(d.sections).reasoning) } : null,
    awaitingMentorReview: count(r.awaiting_mentor_review),
  };
}

/** The AI summary, or null when missing or malformed (the facts still show). */
export function toSummary(raw: unknown): BriefingSummary | null {
  const r = o(raw);
  const overview = str(r.overview);
  const focusPoints = arr(r.focus_points).flatMap((f) => (str(f.point) ? [{ point: str(f.point)!, evidence: str(f.evidence) ?? "" }] : []));
  const questions = (Array.isArray(r.questions) ? r.questions : []).filter((q): q is string => typeof q === "string" && q.trim() !== "");
  return overview && focusPoints.length > 0 ? { overview, focusPoints, questions } : null;
}

async function mentor() {
  const a = await getActor();
  return a && a.profile.role === "mentor" ? a : null;
}

export async function getBriefingRoster(sessionId: string): Promise<ServiceResult<BriefingRosterRow[]>> {
  if (!(await mentor())) return fail("unauthorized", "Only the session's mentor sees briefings.");
  if (!isUuid(sessionId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("session_briefing_roster", { p_session: sessionId });
  if (error?.code === "42501") return fail("not_found", NOT_FOUND);
  if (error) return mapDbError(error, "We couldn't load the students on this session. Please try again.");
  return {
    ok: true,
    data: ((data ?? []) as Row[]).map((r) => ({ studentId: String(r.student_id), name: str(r.full_name) ?? "Student", briefingId: str(r.briefing_id), status: STATUSES.includes(r.status as BriefingStatus) ? (r.status as BriefingStatus) : null, createdAt: str(r.created_at) })),
  };
}

export async function requestBriefing(sessionId: string, studentId: string): Promise<ServiceResult<{ id: string }>> {
  if (!(await mentor())) return fail("unauthorized", "Only the session's mentor prepares briefings.");
  if (!isUuid(sessionId) || !isUuid(studentId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_briefing", { p_session: sessionId, p_student: studentId });
  if (error?.code === "42501") return fail("not_found", NOT_FOUND);
  if (error?.code === "23514") return fail("validation_error", "This session was cancelled, so there's nothing to prepare.");
  if (error) return mapDbError(error, "We couldn't prepare the briefing. Please try again.");
  return { ok: true, data: { id: String(data) } };
}

export async function getBriefing(sessionId: string, studentId: string): Promise<ServiceResult<{ student: BriefingRosterRow; briefing: Briefing | null }>> {
  const roster = await getBriefingRoster(sessionId);
  if (!roster.ok || !roster.data) return roster as ServiceResult<never>;
  const student = roster.data.find((r) => r.studentId === studentId);
  if (!student) return fail("not_found", NOT_FOUND);
  if (!student.briefingId) return { ok: true, data: { student, briefing: null } };
  const supabase = await createClient();
  const { data, error } = await supabase.from("session_briefings").select("id, status, facts, summary, label, created_at").eq("id", student.briefingId).maybeSingle();
  if (error) return mapDbError(error, "We couldn't load the briefing. Please try again.");
  if (!data) return { ok: true, data: { student, briefing: null } };
  const status = STATUSES.includes(data.status as BriefingStatus) ? (data.status as BriefingStatus) : "unavailable";
  return {
    ok: true,
    data: {
      student,
      briefing: { id: String(data.id), studentId, studentName: student.name, status, facts: toFacts(data.facts), summary: status === "ready" ? toSummary(data.summary) : null, label: str(data.label) ?? "AI-prepared briefing", createdAt: String(data.created_at) },
    },
  };
}
