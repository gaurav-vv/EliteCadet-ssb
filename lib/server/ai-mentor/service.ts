// AI Mentor (T108). Students own their conversations; mentors see only the
// questions a student chose to send them. Every write is a 0024 function that
// re-checks the caller; the AI reply itself comes from the worker.

import { getActor } from "@/lib/server/auth/guard";
import { getMyRoadmap } from "@/lib/server/roadmap/service";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import type { MentorConversation, MentorConversationSummary, MentorEscalation, MentorEvidence, MentorMessage, MentorSourceRef } from "@/types/ai-mentor";

type Row = Record<string, unknown>;
const NOT_FOUND = "That conversation isn't available.";
const fail = <T>(code: "unauthorized" | "not_found" | "validation_error", message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });
const str = (v: unknown) => (typeof v === "string" ? v : "");
const arr = (v: unknown): Row[] => (Array.isArray(v) ? v.filter((x): x is Row => typeof x === "object" && x !== null) : []);
const FROM = ["lesson", "your_progress", "your_plan"] as const;

export function toMessage(r: Row, escalatedIds: Set<string> = new Set()): MentorMessage {
  const role = r.role === "assistant" || r.role === "mentor" ? r.role : "student";
  return {
    id: str(r.id),
    seq: Number(r.seq),
    role,
    body: str(r.body),
    status: r.status === "pending" || r.status === "failed" ? r.status : "done",
    sources: arr(r.sources).flatMap((s): MentorSourceRef[] => (str(s.id) && str(s.lesson_id) && str(s.course_slug) ? [{ id: str(s.id), lessonId: str(s.lesson_id), courseSlug: str(s.course_slug), title: str(s.title) || "Lesson", version: Number(s.version) || 1 }] : [])),
    evidence: arr(r.evidence).flatMap((e): MentorEvidence[] => (str(e.statement) && FROM.includes(e.from as (typeof FROM)[number]) ? [{ statement: str(e.statement), from: e.from as MentorEvidence["from"], ref: str(e.ref) }] : [])),
    escalateSuggested: r.escalate_suggested === true,
    escalateReason: str(r.escalate_reason) || null,
    escalated: escalatedIds.has(str(r.id)),
    helpful: typeof r.helpful === "boolean" ? r.helpful : null,
    createdAt: str(r.created_at),
  };
}

async function student() {
  const a = await getActor();
  return a && a.profile.role === "student" ? a : null;
}

// Map the database's refusals to plain messages.
function refused<T>(error: { code?: string; message?: string }, fallback: string): ServiceResult<T> {
  if (error.code === "54000") return fail("validation_error", "You've asked 30 questions in the last day. Please come back tomorrow, or ask your mentor.");
  if (error.code === "55000") return fail("validation_error", "Wait for the current reply first.");
  if (error.code === "23514") return fail("validation_error", error.message && !/violates|relation|constraint/i.test(error.message) ? error.message.charAt(0).toUpperCase() + error.message.slice(1) + "." : fallback);
  if (error.code === "42501") return fail("not_found", NOT_FOUND);
  return mapDbError(error, fallback);
}

/** The student's current plan, as context for the AI (deterministic, from T105). */
async function planContext(nowIso: string): Promise<Record<string, unknown>> {
  const r = await getMyRoadmap(nowIso);
  if (!r.ok || !r.data) return {};
  const p = r.data;
  return {
    stage: p.stage.label,
    days_to_target: p.daysToTarget,
    focus: p.focus.map((f) => ({ area: f.name, state: f.state, why: f.why.slice(0, 200), next: f.action.title })),
    today: p.today.map((a) => ({ action: a.title, why: a.reason.slice(0, 200) })),
  };
}

export async function listConversations(): Promise<ServiceResult<MentorConversationSummary[]>> {
  const me = await student();
  if (!me) return fail("unauthorized", "Only a student uses the AI Mentor.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("ai_mentor_conversations").select("id, title, last_message_at").eq("student_id", me.id).order("last_message_at", { ascending: false }).limit(50);
  if (error) return mapDbError(error, "We couldn't load your conversations. Please try again.");
  return { ok: true, data: ((data ?? []) as Row[]).map((c) => ({ id: str(c.id), title: str(c.title), lastMessageAt: str(c.last_message_at) })) };
}

export async function getConversation(id: string): Promise<ServiceResult<MentorConversation>> {
  const me = await student();
  if (!me) return fail("unauthorized", "Only a student uses the AI Mentor.");
  if (!isUuid(id)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const [c, m, e] = await Promise.all([
    supabase.from("ai_mentor_conversations").select("id, title, last_message_at").eq("id", id).maybeSingle(),
    supabase.from("ai_mentor_messages").select("id, seq, role, body, status, sources, evidence, escalate_suggested, escalate_reason, helpful, created_at").eq("conversation_id", id).order("seq").limit(400),
    supabase.from("ai_mentor_escalations").select("message_id").eq("conversation_id", id),
  ]);
  const error = c.error ?? m.error ?? e.error;
  if (error) return mapDbError(error, "We couldn't load this conversation. Please try again.");
  if (!c.data) return fail("not_found", NOT_FOUND);
  const escalated = new Set(((e.data ?? []) as Row[]).map((x) => str(x.message_id)));
  return { ok: true, data: { id: str(c.data.id), title: str(c.data.title), lastMessageAt: str(c.data.last_message_at), messages: ((m.data ?? []) as Row[]).map((r) => toMessage(r, escalated)) } };
}

export async function ask(conversationId: string | null, text: unknown, nowIso: string): Promise<ServiceResult<{ conversationId: string }>> {
  if (!(await student())) return fail("unauthorized", "Only a student uses the AI Mentor.");
  if (conversationId !== null && !isUuid(conversationId)) return fail("not_found", NOT_FOUND);
  const q = String(text ?? "").trim();
  if (q.length < 2) return fail("validation_error", "Type your question first.");
  if (q.length > 2000) return fail("validation_error", "Keep your question under 2,000 characters.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("send_mentor_message", { p_conversation: conversationId, p_text: q, p_plan: await planContext(nowIso) });
  if (error) return refused(error, "We couldn't send your question. It's still in the box — please try again.");
  const row = (Array.isArray(data) ? data[0] : data) as Row | undefined;
  return { ok: true, data: { conversationId: str(row?.conversation_id) || conversationId || "" } };
}

export async function retryReply(messageId: string, nowIso: string): Promise<ServiceResult<null>> {
  if (!(await student())) return fail("unauthorized", "Only a student uses the AI Mentor.");
  if (!isUuid(messageId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { error } = await supabase.rpc("retry_mentor_reply", { p_message: messageId, p_plan: await planContext(nowIso) });
  return error ? refused(error, "We couldn't try again. Please try once more.") : { ok: true, data: null };
}

export async function rateReply(messageId: string, helpful: boolean): Promise<ServiceResult<null>> {
  if (!(await student())) return fail("unauthorized", "Only a student uses the AI Mentor.");
  if (!isUuid(messageId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { error } = await supabase.rpc("rate_mentor_reply", { p_message: messageId, p_helpful: helpful === true });
  return error ? refused(error, "We couldn't save that. Please try again.") : { ok: true, data: null };
}

export async function escalateReply(messageId: string): Promise<ServiceResult<null>> {
  if (!(await student())) return fail("unauthorized", "Only a student uses the AI Mentor.");
  if (!isUuid(messageId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { error } = await supabase.rpc("escalate_mentor_reply", { p_message: messageId });
  return error ? refused(error, "We couldn't send this to your mentor. Please try again.") : { ok: true, data: null };
}

export async function deleteConversation(id: string): Promise<ServiceResult<null>> {
  if (!(await student())) return fail("unauthorized", "Only a student uses the AI Mentor.");
  if (!isUuid(id)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_mentor_conversation", { p_conversation: id });
  return error ? refused(error, "We couldn't delete the conversation. Please try again.") : { ok: true, data: null };
}

// ---- Mentor ---------------------------------------------------------------------

export async function listEscalations(): Promise<ServiceResult<MentorEscalation[]>> {
  const a = await getActor();
  if (!a || a.profile.role !== "mentor") return fail("unauthorized", "Only a mentor answers students' questions.");
  const supabase = await createClient();
  // RLS: only questions from this mentor's own batch students.
  const { data, error } = await supabase
    .from("ai_mentor_escalations")
    .select("id, student_id, question, ai_reply, status, created_at, answered_at, student:profiles!ai_mentor_escalations_student_id_fkey(full_name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) return mapDbError(error, "We couldn't load students' questions. Please try again.");
  const rows = ((data ?? []) as Row[]).map((r) => {
    const s = (Array.isArray(r.student) ? r.student[0] : r.student) as Row | null;
    return { id: str(r.id), studentId: str(r.student_id), studentName: str(s?.full_name) || "Student", question: str(r.question), aiReply: str(r.ai_reply), status: r.status === "answered" ? "answered" : "open", createdAt: str(r.created_at), answeredAt: str(r.answered_at) || null } as MentorEscalation;
  });
  // Open first, oldest open first (waiting longest); then answered, newest first.
  return { ok: true, data: [...rows.filter((r) => r.status === "open").reverse(), ...rows.filter((r) => r.status === "answered")] };
}

export async function answerEscalation(id: string, answer: unknown): Promise<ServiceResult<null>> {
  const a = await getActor();
  if (!a || a.profile.role !== "mentor") return fail("unauthorized", "Only a mentor answers students' questions.");
  if (!isUuid(id)) return fail("not_found", "That question isn't available.");
  const text = String(answer ?? "").trim();
  if (text.length < 3 || text.length > 4000) return fail("validation_error", "Write an answer (3–4,000 characters).");
  const supabase = await createClient();
  const { error } = await supabase.rpc("answer_mentor_escalation", { p_escalation: id, p_answer: text });
  if (error?.code === "42501") return fail("not_found", "That question isn't available.");
  return error ? refused(error, "We couldn't send your answer. Please try again.") : { ok: true, data: null };
}
