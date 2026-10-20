// GTO Group Discussion with simulated participants (FR-GTO-03). All writes go
// through the database functions in 0033, which check ownership, the order of
// speaking and the daily limit themselves; reads follow RLS (the student, and
// the mentors of their batch).

import { getMyMentee } from "@/lib/server/academy-people/service";
import { feedbackState, EVAL_COLUMNS } from "@/lib/server/ai/feedback";
import { getActor } from "@/lib/server/auth/guard";
import { createClient } from "@/lib/supabase/server";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { isUuid } from "@/lib/server/users/validation";
import { GD_DAILY_LIMIT, GD_MAX_CONTRIBUTION, isGdSpeaker } from "@/lib/practice/discussion";
import type { GdMessage, GdSummary, GdTopic, GdView } from "@/types/discussion";

type Row = Record<string, unknown>;
const NOT_FOUND = "That discussion isn't available.";
const fail = <T>(code: "unauthorized" | "not_found" | "validation_error", message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });
const str = (v: unknown, max = 1500) => (typeof v === "string" ? v.slice(0, max) : "");

async function student() {
  const a = await getActor();
  return a && a.profile.role === "student" ? a : null;
}

export function toMessage(r: Row): GdMessage | null {
  if (typeof r.id !== "string" || typeof r.body !== "string" || !isGdSpeaker(r.speaker)) return null;
  return { id: r.id, seq: Number(r.seq) || 0, speaker: r.speaker, body: r.body, createdAt: str(r.created_at, 40) };
}

export async function listGdTopics(): Promise<ServiceResult<GdTopic[]>> {
  if (!(await getActor())) return fail("unauthorized", "Please sign in again.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("practice_items").select("key, prompt").eq("bank_slug", "gd").eq("active", true).order("position");
  if (error) return mapDbError(error, "We couldn't load discussion topics. Please try again.");
  return { ok: true, data: ((data ?? []) as Row[]).map((t) => ({ key: str(t.key, 40), topic: str(t.prompt, 300) })) };
}

export async function startDiscussion(topicKey: unknown): Promise<ServiceResult<{ id: string }>> {
  if (!(await student())) return fail("unauthorized", "Only a student can start a discussion.");
  if (typeof topicKey !== "string" || !/^[a-z0-9-]{2,40}$/.test(topicKey)) return fail("validation_error", "Choose a topic.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_gd_session", { p_topic: topicKey });
  if (error?.code === "23514" && error.details === "gd_daily_limit") return fail("validation_error", `You can start ${GD_DAILY_LIMIT} discussions a day. Come back tomorrow, or finish one you've started.`);
  if (error?.code === "23514") return fail("validation_error", "Choose a topic.");
  if (error) return mapDbError(error, "We couldn't start the discussion. Please try again.");
  return { ok: true, data: { id: String(data) } };
}

export async function postContribution(sessionId: string, body: unknown): Promise<ServiceResult<null>> {
  if (!(await student())) return fail("unauthorized", "Only a student can take part.");
  if (!isUuid(sessionId)) return fail("not_found", NOT_FOUND);
  if (typeof body !== "string" || body.trim().length < 2 || body.length > GD_MAX_CONTRIBUTION) return fail("validation_error", `Write your point (up to ${GD_MAX_CONTRIBUTION.toLocaleString("en-IN")} characters).`);
  const supabase = await createClient();
  const { error } = await supabase.rpc("post_gd_message", { p_session: sessionId, p_body: body });
  if (error?.code === "23514") return fail("validation_error", "The discussion has moved on. Reload to see the latest — your text is still here.");
  if (error) return mapDbError(error, "We couldn't add your point. It's still here — please try again.");
  return { ok: true, data: null };
}

export async function moveOn(sessionId: string): Promise<ServiceResult<null>> {
  if (!(await student())) return fail("unauthorized", "Only a student can do that.");
  if (!isUuid(sessionId)) return fail("not_found", NOT_FOUND);
  const supabase = await createClient();
  const { error } = await supabase.rpc("skip_gd_wait", { p_session: sessionId });
  if (error) return mapDbError(error, "We couldn't move on. Please try again.");
  return { ok: true, data: null };
}

async function load(sessionId: string, studentId: string): Promise<ServiceResult<GdView>> {
  const supabase = await createClient();
  const { data: s, error } = await supabase.from("gd_sessions").select("id, topic, max_turns, status, created_at").eq("id", sessionId).eq("student_id", studentId).maybeSingle();
  if (error) return mapDbError(error, "We couldn't load this discussion. Please try again.");
  if (!s) return fail("not_found", NOT_FOUND);
  const [messages, jobs, evaluations] = await Promise.all([
    supabase.from("gd_messages").select("id, seq, speaker, body, created_at").eq("session_id", sessionId).order("seq"),
    supabase.from("ai_jobs").select("status").eq("subject_type", "gd_session").eq("subject_id", sessionId).limit(1),
    supabase.from("ai_evaluations").select(EVAL_COLUMNS).eq("subject_type", "gd_session").eq("subject_id", sessionId).limit(1),
  ]);
  const failed = messages.error ?? jobs.error ?? evaluations.error;
  if (failed) return mapDbError(failed, "We couldn't load this discussion. Please try again.");
  const list = ((messages.data ?? []) as Row[]).map(toMessage).filter((m): m is GdMessage => m !== null);
  const last = list[list.length - 1];
  const active = s.status !== "completed";
  return {
    ok: true,
    data: {
      id: s.id,
      topic: str(s.topic, 300),
      maxTurns: Number(s.max_turns) || 5,
      status: active ? "active" : "completed",
      createdAt: str(s.created_at, 40),
      messages: list,
      studentTurns: list.filter((m) => m.speaker === "student").length,
      waitingSince: active && last?.speaker === "student" ? last.createdAt : null,
      feedback: active ? { status: "none" } : feedbackState(((jobs.data ?? []) as Row[])[0], ((evaluations.data ?? []) as Row[])[0]),
    },
  };
}

export async function getMyDiscussion(sessionId: string): Promise<ServiceResult<GdView>> {
  const me = await student();
  if (!me) return fail("unauthorized", "Only a student can open their discussion.");
  if (!isUuid(sessionId)) return fail("not_found", NOT_FOUND);
  return load(sessionId, me.id);
}

export async function getMenteeDiscussion(studentId: string, sessionId: string): Promise<ServiceResult<GdView>> {
  if (!isUuid(sessionId)) return fail("not_found", NOT_FOUND);
  const scope = await getMyMentee(studentId);
  if (!scope.ok) return scope as ServiceResult<never>;
  return load(sessionId, studentId);
}

async function listFor(studentId: string, limit: number): Promise<ServiceResult<GdSummary[]>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("gd_sessions")
    .select("id, topic, max_turns, status, created_at, messages:gd_messages(speaker)")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 50));
  if (error) return mapDbError(error, "We couldn't load discussions. Please try again.");
  const sessions = (data ?? []) as Row[];
  const ids = sessions.map((s) => s.id as string);
  const [jobs, evaluations] = ids.length
    ? await Promise.all([
        supabase.from("ai_jobs").select("subject_id, status").eq("subject_type", "gd_session").in("subject_id", ids),
        supabase.from("ai_evaluations").select(`subject_id, ${EVAL_COLUMNS}`).eq("subject_type", "gd_session").in("subject_id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const jobBy = new Map(((jobs.data ?? []) as Row[]).map((j) => [j.subject_id as string, j]));
  const evalBy = new Map(((evaluations.data ?? []) as Row[]).map((e) => [e.subject_id as string, e]));
  return {
    ok: true,
    data: sessions.map((s) => {
      const completed = s.status === "completed";
      return {
        id: s.id as string,
        topic: str(s.topic, 300),
        status: completed ? "completed" : "active",
        studentTurns: Array.isArray(s.messages) ? (s.messages as Row[]).filter((m) => m.speaker === "student").length : 0,
        maxTurns: Number(s.max_turns) || 5,
        createdAt: str(s.created_at, 40),
        feedback: completed ? feedbackState(jobBy.get(s.id as string), evalBy.get(s.id as string)).status : "none",
      };
    }),
  };
}

export async function getMyDiscussions(limit = 10): Promise<ServiceResult<GdSummary[]>> {
  const me = await student();
  if (!me) return fail("unauthorized", "Only a student has discussions.");
  return listFor(me.id, limit);
}

export async function getMenteeDiscussions(studentId: string, limit = 10): Promise<ServiceResult<GdSummary[]>> {
  const scope = await getMyMentee(studentId);
  if (!scope.ok) return scope as ServiceResult<never>;
  return listFor(studentId, limit);
}
