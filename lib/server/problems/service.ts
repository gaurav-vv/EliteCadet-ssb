// Problem set (T119, specs.md §8a.4i). Every read and write goes through the
// problem_* database functions (0046), which check the caller and keep the
// correct option and solution hidden until the student solves the problem or
// opens its solution. This file validates what comes back and maps errors to
// plain language; it never sees an answer the caller isn't allowed to see.

import { getActor } from "@/lib/server/auth/guard";
import { isClientKey, isKey } from "@/lib/server/practice/validation";
import { mapDbError, type ServiceResult } from "@/lib/server/users/service";
import { createClient } from "@/lib/supabase/server";
import type { LeaderboardPeriod, LeaderboardRow, ProblemDetail, ProblemDifficulty, ProblemOption, ProblemReveal, ProblemStats, ProblemStatus, ProblemSubmitResult, ProblemSummary } from "@/types/problems";

type Code = "validation_error" | "not_found" | "unauthorized" | "server_error";
const fail = <T>(code: Code, message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });
type Row = Record<string, unknown>;
type DbError = { code?: string; message?: string };

const NO_PROBLEM = "That problem isn't available.";

const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : typeof v === "string" && /^\d+$/.test(v) ? Number(v) : null);
const difficulty = (v: unknown): ProblemDifficulty | null => (v === "easy" || v === "medium" || v === "hard" ? v : null);
const status = (v: unknown): ProblemStatus => (v === "solved" || v === "solved_after_solution" || v === "tried" ? v : null);
const tags = (v: unknown): string[] => (Array.isArray(v) ? v.filter((t): t is string => typeof t === "string") : []);
const steps = (v: unknown): string[] | null => (Array.isArray(v) ? v.filter((t): t is string => typeof t === "string") : null);

function options(v: unknown): ProblemOption[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((o) => (o && typeof o === "object" && typeof (o as Row).id === "string" && typeof (o as Row).label === "string" ? [{ id: (o as Row).id as string, label: (o as Row).label as string }] : []));
}

// Errors raised by the 0046 functions, in the student's words.
function mapProblemError<T>(error: DbError, fallback: string): ServiceResult<T> {
  switch (error.code) {
    case "P0002":
      return fail("not_found", NO_PROBLEM);
    case "EC429":
      return fail("validation_error", "That's a lot of answers in a minute. Take a breath and try again shortly.");
    case "EC428":
      return fail("validation_error", "Try the problem once before opening its solution.");
    case "23514":
      return fail("validation_error", "Pick one of the options shown.");
    case "22023":
      return fail("validation_error", "Please try that again.");
    case "42501":
      return fail("unauthorized", error.message?.includes("consent") ? "Your academy needs to record your parent or guardian's consent first." : "You don't have permission to do that.");
    default:
      return mapDbError(error, fallback);
  }
}

async function signedIn() {
  return (await getActor()) !== null;
}

async function asStudent() {
  const a = await getActor();
  return a && a.profile.role === "student" ? a : null;
}

export function toSummary(r: Row): ProblemSummary | null {
  const key = str(r.key);
  const number = int(r.number);
  const prompt = str(r.prompt);
  if (!key || number === null || !prompt) return null;
  return { key, number, prompt, difficulty: difficulty(r.difficulty), tags: tags(r.tags), tried: int(r.tried), solved: int(r.solved), status: status(r.my_status) };
}

export function toDetail(r: unknown): ProblemDetail | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Row;
  const key = str(o.key);
  const number = int(o.number);
  const prompt = str(o.prompt);
  const opts = options(o.options);
  if (!key || number === null || !prompt || opts.length < 2) return null;
  return {
    key,
    number,
    prompt,
    options: opts,
    difficulty: difficulty(o.difficulty),
    tags: tags(o.tags),
    topic: str(o.topic),
    status: status(o.status),
    tries: int(o.tries) ?? 0,
    prevKey: str(o.prevKey),
    nextKey: str(o.nextKey),
    correctOptionId: str(o.correctOptionId),
    solution: steps(o.solution),
  };
}

export async function getProblemList(): Promise<ServiceResult<ProblemSummary[]>> {
  if (!(await signedIn())) return fail("unauthorized", "Please sign in again.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("problem_list");
  if (error) return mapProblemError(error, "We couldn't load the problem set. Please try again.");
  return { ok: true, data: ((data ?? []) as Row[]).map(toSummary).filter((p): p is ProblemSummary => p !== null) };
}

export async function getProblem(key: string): Promise<ServiceResult<ProblemDetail>> {
  if (!(await signedIn())) return fail("unauthorized", "Please sign in again.");
  if (!isKey(key)) return fail("not_found", NO_PROBLEM);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("problem_get", { p_key: key });
  if (error) return mapProblemError(error, "We couldn't load this problem. Please try again.");
  const detail = toDetail(data);
  return detail ? { ok: true, data: detail } : fail("not_found", NO_PROBLEM);
}

export async function submitProblem(key: string, optionId: string, clientKey: string): Promise<ServiceResult<ProblemSubmitResult>> {
  if (!(await asStudent())) return fail("unauthorized", "Only a student can answer problems.");
  if (!isKey(key)) return fail("not_found", NO_PROBLEM);
  if (typeof optionId !== "string" || optionId.length < 1 || optionId.length > 80) return fail("validation_error", "Pick one of the options shown.");
  if (!isClientKey(clientKey)) return fail("validation_error", "Please try that again.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("problem_submit", { p_key: key, p_option: optionId, p_client_key: clientKey });
  if (error) return mapProblemError(error, "We couldn't check your answer. Your choice is still selected — please try again.");
  const r = (data ?? {}) as Row;
  if (typeof r.correct !== "boolean") return fail("server_error", "We couldn't check your answer. Please try again.");
  return { ok: true, data: { correct: r.correct, status: status(r.status), correctOptionId: str(r.correctOptionId), solution: steps(r.solution) } };
}

export async function revealSolution(key: string): Promise<ServiceResult<ProblemReveal>> {
  if (!(await asStudent())) return fail("unauthorized", "Only a student can open a solution.");
  if (!isKey(key)) return fail("not_found", NO_PROBLEM);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("problem_reveal", { p_key: key });
  if (error) return mapProblemError(error, "We couldn't open the solution. Please try again.");
  const r = (data ?? {}) as Row;
  const correctOptionId = str(r.correctOptionId);
  if (!correctOptionId) return fail("server_error", "We couldn't open the solution. Please try again.");
  return { ok: true, data: { correctOptionId, solution: steps(r.solution) ?? [] } };
}

function byDifficulty(v: unknown): Record<ProblemDifficulty, number> {
  const o = v && typeof v === "object" ? (v as Row) : {};
  return { easy: int(o.easy) ?? 0, medium: int(o.medium) ?? 0, hard: int(o.hard) ?? 0 };
}

export function toStats(data: unknown): ProblemStats {
  const r = data && typeof data === "object" ? (data as Row) : {};
  const days = Array.isArray(r.days)
    ? r.days.flatMap((d) => {
        const day = d && typeof d === "object" ? str((d as Row).day) : null;
        const count = d && typeof d === "object" ? int((d as Row).count) : null;
        return day && /^\d{4}-\d{2}-\d{2}$/.test(day) && count !== null ? [{ day, count }] : [];
      })
    : [];
  return { solved: byDifficulty(r.solved), total: byDifficulty(r.total), days };
}

export async function getMyProblemStats(): Promise<ServiceResult<ProblemStats>> {
  if (!(await asStudent())) return fail("unauthorized", "Only a student has problem-set stats.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("problem_stats");
  if (error) return mapProblemError(error, "We couldn't load your stats. Please try again.");
  return { ok: true, data: toStats(data) };
}

export async function getLeaderboard(period: LeaderboardPeriod): Promise<ServiceResult<LeaderboardRow[]>> {
  if (!(await signedIn())) return fail("unauthorized", "Please sign in again.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("problem_leaderboard", { p_period: period });
  if (error) return mapProblemError(error, "We couldn't load the leaderboard. Please try again.");
  const rows = ((data ?? []) as Row[]).flatMap((r) => {
    const rank = int(r.rank);
    const name = str(r.name);
    const solved = int(r.solved);
    return rank !== null && name && solved !== null ? [{ rank, name, solved, isMe: r.is_me === true }] : [];
  });
  return { ok: true, data: rows };
}

export async function getMyLeaderboardOptIn(): Promise<ServiceResult<boolean>> {
  const me = await asStudent();
  if (!me) return fail("unauthorized", "Only a student joins the leaderboard.");
  const supabase = await createClient();
  const { data, error } = await supabase.from("problem_leaderboard_optins").select("student_id").eq("student_id", me.id).maybeSingle();
  if (error) return mapProblemError(error, "We couldn't load your leaderboard setting. Please try again.");
  return { ok: true, data: data !== null };
}

export async function setMyLeaderboardOptIn(join: boolean): Promise<ServiceResult<boolean>> {
  const me = await asStudent();
  if (!me) return fail("unauthorized", "Only a student joins the leaderboard.");
  const supabase = await createClient();
  const { error } = join
    ? await supabase.from("problem_leaderboard_optins").upsert({ student_id: me.id }, { onConflict: "student_id", ignoreDuplicates: true })
    : await supabase.from("problem_leaderboard_optins").delete().eq("student_id", me.id);
  if (error) return mapProblemError(error, "We couldn't change your leaderboard setting. Please try again.");
  return { ok: true, data: join };
}
