// Weekly contest (T121, specs.md §8a.4j). Every read and write goes through the contest_*
// database functions (0047), which check the caller, enforce the deadline and keep correct
// options and solutions hidden until the contest closes. This file validates what comes back
// and maps errors to plain language.

import { getActor } from "@/lib/server/auth/guard";
import { isKey } from "@/lib/server/practice/validation";
import { mapDbError, type ServiceErrorCode } from "@/lib/server/users/service";
import { createClient } from "@/lib/supabase/server";
import type { ContestEntry, ContestQuestion, ContestRankingRow, ContestSheet, ContestState, ContestSummary } from "@/types/contests";
import type { ProblemOption } from "@/types/problems";

/**
 * The shared codes plus one of the contest's own: "consent_required", when the database refuses an
 * under-18 student whose guardian's consent isn't recorded, so the page can say exactly that
 * instead of treating every refusal as a consent problem (audit item 9).
 */
export type ContestErrorCode = ServiceErrorCode | "consent_required";
export interface ContestResult<T> {
  ok: boolean;
  data?: T;
  error?: { code: ContestErrorCode; message: string };
}
type ServiceResult<T> = ContestResult<T>;
const fail = <T>(code: ContestErrorCode, message: string): ServiceResult<T> => ({ ok: false, error: { code, message } });
type Row = Record<string, unknown>;
type DbError = { code?: string; message?: string };

const NO_CONTEST = "That contest isn't available.";
/** Said to an under-18 student until a parent's or guardian's consent is recorded (no academy is promised). */
export const CONSENT_MESSAGE = "Your parent or guardian's consent needs to be recorded first.";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const obj = (v: unknown): Row | null => (v && typeof v === "object" && !Array.isArray(v) ? (v as Row) : null);
const str = (v: unknown): string | null => (typeof v === "string" ? v : null);
const int = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : typeof v === "string" && /^-?\d+$/.test(v) ? Number(v) : null);
const time = (v: unknown): string | null => (typeof v === "string" && !Number.isNaN(Date.parse(v)) ? v : null);
const state = (v: unknown): ContestState | null => (v === "upcoming" || v === "open" || v === "closed" ? v : null);

function options(v: unknown): ProblemOption[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((o) => {
    const r = obj(o);
    return r && typeof r.id === "string" && typeof r.label === "string" ? [{ id: r.id, label: r.label }] : [];
  });
}

function toEntry(v: unknown): ContestEntry | null {
  const r = obj(v);
  if (!r) return null;
  const startedAt = time(r.startedAt);
  const deadline = time(r.deadline);
  if (!startedAt || !deadline || typeof r.finished !== "boolean") return null;
  return { startedAt, deadline, finished: r.finished, answered: int(r.answered) ?? 0, score: int(r.score), seconds: int(r.seconds), rank: int(r.rank) };
}

export function toSummary(v: unknown): ContestSummary | null {
  const r = obj(v);
  if (!r) return null;
  const id = str(r.id);
  const number = int(r.number);
  const startsAt = time(r.startsAt);
  const endsAt = time(r.endsAt);
  const s = state(r.state);
  if (!id || !UUID.test(id) || number === null || !startsAt || !endsAt || !s) return null;
  return {
    id,
    number,
    startsAt,
    endsAt,
    durationSeconds: int(r.durationSeconds) ?? 1800,
    questionCount: int(r.questionCount) ?? 0,
    state: s,
    participants: int(r.participants) ?? 0,
    entry: toEntry(r.entry),
  };
}

function toQuestion(v: unknown): ContestQuestion | null {
  const r = obj(v);
  if (!r) return null;
  const key = str(r.key);
  const number = int(r.number);
  const prompt = str(r.prompt);
  if (!key || number === null || !prompt) return null;
  return {
    key,
    number,
    prompt,
    options: options(r.options),
    selected: str(r.selected),
    correct: typeof r.correct === "boolean" ? r.correct : null,
    correctOptionId: str(r.correctOptionId),
    topic: str(r.topic),
    solution: Array.isArray(r.solution) ? r.solution.filter((t): t is string => typeof t === "string") : null,
  };
}

export function toSheet(v: unknown): ContestSheet | null {
  const r = obj(v);
  const contest = r ? toSummary(r.contest) : null;
  if (!r || !contest) return null;
  const questions = Array.isArray(r.questions) ? r.questions.map(toQuestion).filter((q): q is ContestQuestion => q !== null) : [];
  return { contest, questions };
}

// Errors raised by the 0047 functions, in the student's words.
export function mapContestError<T>(error: DbError, fallback: string): ServiceResult<T> {
  switch (error.code) {
    case "P0002":
      return fail("not_found", NO_CONTEST);
    case "EC425":
      return fail("validation_error", "This contest isn't open right now.");
    case "EC428":
      return fail("validation_error", "Start the contest to see its questions.");
    case "EC408":
      return fail("validation_error", "Time's up — your answers so far are saved and scored.");
    case "23514":
      return fail("validation_error", "Pick one of the options shown.");
    case "42501":
      return error.message?.includes("consent") ? fail("consent_required", CONSENT_MESSAGE) : fail("unauthorized", "Only a student can take part in a contest.");
    default:
      return mapDbError(error, fallback);
  }
}

async function actor(studentOnly: boolean) {
  const a = await getActor();
  if (!a) return null;
  return studentOnly && a.profile.role !== "student" ? null : a;
}

/** This week's contest (created on first visit), or null when there isn't one. */
export async function getCurrentContest(): Promise<ServiceResult<ContestSummary | null>> {
  if (!(await actor(false))) return fail("unauthorized", "Please sign in again.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contest_current");
  if (error) return mapContestError(error, "We couldn't load this week's contest. Please try again.");
  return { ok: true, data: data === null ? null : toSummary(data) };
}

export async function getContestList(): Promise<ServiceResult<ContestSummary[]>> {
  if (!(await actor(false))) return fail("unauthorized", "Please sign in again.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contest_list");
  if (error) return mapContestError(error, "We couldn't load past contests. Please try again.");
  return { ok: true, data: (Array.isArray(data) ? data : []).map(toSummary).filter((c): c is ContestSummary => c !== null) };
}

export async function getContestSheet(id: string): Promise<ServiceResult<ContestSheet>> {
  if (!(await actor(false))) return fail("unauthorized", "Please sign in again.");
  if (!UUID.test(id)) return fail("not_found", NO_CONTEST);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contest_sheet", { p_contest: id });
  if (error) return mapContestError(error, "We couldn't load the contest. Please try again.");
  const sheet = toSheet(data);
  return sheet ? { ok: true, data: sheet } : fail("server_error", "We couldn't load the contest. Please try again.");
}

export async function getContestRanking(id: string): Promise<ServiceResult<ContestRankingRow[]>> {
  if (!(await actor(false))) return fail("unauthorized", "Please sign in again.");
  if (!UUID.test(id)) return fail("not_found", NO_CONTEST);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contest_ranking", { p_contest: id });
  if (error) return mapContestError(error, "We couldn't load the ranking. Please try again.");
  const rows = ((data ?? []) as Row[]).flatMap((r) => {
    const rank = int(r.rank);
    const name = str(r.name);
    const score = int(r.score);
    const seconds = int(r.seconds);
    return rank !== null && name && score !== null && seconds !== null ? [{ rank, name, score, seconds, isMe: r.is_me === true }] : [];
  });
  return { ok: true, data: rows };
}

export async function startContest(id: string): Promise<ServiceResult<ContestSummary>> {
  if (!(await actor(true))) return fail("unauthorized", "Only a student can take part in a contest.");
  if (!UUID.test(id)) return fail("not_found", NO_CONTEST);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contest_start", { p_contest: id });
  if (error) return mapContestError(error, "We couldn't start the contest. Please try again.");
  const c = toSummary(data);
  return c ? { ok: true, data: c } : fail("server_error", "We couldn't start the contest. Please try again.");
}

export async function answerContest(id: string, key: string, optionId: string): Promise<ServiceResult<{ answered: number }>> {
  if (!(await actor(true))) return fail("unauthorized", "Only a student can take part in a contest.");
  if (!UUID.test(id)) return fail("not_found", NO_CONTEST);
  if (!isKey(key)) return fail("not_found", "That question isn't in this contest.");
  if (typeof optionId !== "string" || optionId.length < 1 || optionId.length > 80) return fail("validation_error", "Pick one of the options shown.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contest_answer", { p_contest: id, p_key: key, p_option: optionId });
  if (error) return mapContestError(error, "We couldn't save that answer. Please tap it again.");
  return { ok: true, data: { answered: int(obj(data)?.answered) ?? 0 } };
}

export async function finishContest(id: string): Promise<ServiceResult<ContestSummary>> {
  if (!(await actor(true))) return fail("unauthorized", "Only a student can take part in a contest.");
  if (!UUID.test(id)) return fail("not_found", NO_CONTEST);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("contest_finish", { p_contest: id });
  if (error) return mapContestError(error, "We couldn't finish the contest. Please try again.");
  const c = toSummary(data);
  return c ? { ok: true, data: c } : fail("server_error", "We couldn't finish the contest. Please try again.");
}
