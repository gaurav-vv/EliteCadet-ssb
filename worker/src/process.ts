import type { Pool } from "pg";
import { evaluate, type MessagesClient, type ModelSettings } from "./engine/evaluate.js";
import { generateBriefing, type BriefingInput } from "./engine/briefing.js";
import { generateDiscussionReplies, type DiscussionInput, type Persona } from "./engine/discussion.js";
import { generateMentorReply, type MentorInput } from "./engine/mentor.js";
import { generateQuestion, type InterviewInput } from "./engine/question.js";
import type { EvaluationItem } from "./engine/prompt.js";
import { getRubric } from "./rubrics/registry.js";
import { claimJobs, completeBriefing, completeGdTurn, completeMentorReply, completeInterviewQuestion, completeJob, failJob, logUsage, type AiJob } from "./queue.js";

export interface RouteSettings {
  evaluation: ModelSettings;
  question: ModelSettings;
  /** AI Mentor replies: a student is waiting, so latency matters. */
  chat: ModelSettings;
}

// One pass: claim due jobs, evaluate each, record the result. Logs carry ids
// and outcome codes only — never answer text, prompts or keys.

export interface Logger {
  info(msg: string, data?: Record<string, unknown>): void;
  error(msg: string, data?: Record<string, unknown>): void;
}

function itemsOf(job: AiJob): EvaluationItem[] | null {
  const raw = job.input.items;
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 60) return null;
  const items: EvaluationItem[] = [];
  for (const it of raw) {
    if (typeof it !== "object" || it === null) return null;
    const { prompt, response } = it as Record<string, unknown>;
    if (typeof prompt !== "string" || typeof response !== "string" || prompt.length > 2000 || response.length > 5000) return null;
    items.push({ prompt, response });
  }
  // Nothing written means nothing to evaluate — not an AI failure.
  return items.some((i) => i.response.trim().length > 0) ? items : null;
}

function interviewInputOf(job: AiJob): InterviewInput | null {
  const input = job.input as unknown as InterviewInput;
  const mode = input?.session?.mode;
  if (!["guided", "topic", "mock"].includes(mode) || !Array.isArray(input.items) || input.items.length === 0 || input.items.length > 12) return null;
  if (!input.items.every((it) => typeof it?.prompt === "string" && typeof it?.response === "string" && it.response.length <= 3000)) return null;
  return { session: { mode, topic: typeof input.session.topic === "string" ? input.session.topic : null, max_questions: Number(input.session.max_questions) || 5, context: typeof input.session.context === "object" && input.session.context !== null ? input.session.context : {} }, items: input.items };
}

async function processQuestion(pool: Pool, client: MessagesClient, job: AiJob, workerId: string, settings: ModelSettings, log: Logger): Promise<string> {
  const input = interviewInputOf(job);
  if (!input) {
    const status = await failJob(pool, job, workerId, "invalid_input", false);
    log.error("job rejected", { job: job.id, code: "invalid_input", status });
    return status;
  }
  const outcome = await generateQuestion(client, input, settings);
  await logUsage(pool, job.id, outcome.usage, outcome.ok ? "succeeded" : outcome.code);
  if (outcome.ok) {
    await completeInterviewQuestion(pool, job, workerId, outcome.question, outcome.kind, outcome.followUpType);
    log.info("question written", { job: job.id, kind: outcome.kind, followUp: outcome.followUpType, model: outcome.model });
    return "succeeded";
  }
  // Giving up ('dead') makes the database continue from the question bank.
  const status = await failJob(pool, job, workerId, outcome.code, outcome.retryable);
  log.error("question failed", { job: job.id, code: outcome.code, status, attempt: job.attempts });
  return status;
}

function briefingInputOf(job: AiJob): BriefingInput | null {
  const { facts, session } = job.input;
  if (typeof facts !== "object" || facts === null || Array.isArray(facts)) return null;
  const s = typeof session === "object" && session !== null ? (session as Record<string, unknown>) : {};
  return { facts: facts as Record<string, unknown>, session: { title: typeof s.title === "string" ? s.title : undefined, starts_on: typeof s.starts_on === "string" ? s.starts_on : undefined } };
}

async function processBriefing(pool: Pool, client: MessagesClient, job: AiJob, workerId: string, settings: ModelSettings, log: Logger): Promise<string> {
  const input = briefingInputOf(job);
  if (!input) {
    const status = await failJob(pool, job, workerId, "invalid_input", false);
    log.error("job rejected", { job: job.id, code: "invalid_input", status });
    return status;
  }
  const outcome = await generateBriefing(client, input, settings);
  await logUsage(pool, job.id, outcome.usage, outcome.ok ? "succeeded" : outcome.code);
  if (outcome.ok) {
    await completeBriefing(pool, job, workerId, outcome.model, outcome.summary);
    log.info("briefing written", { job: job.id, model: outcome.model });
    return "succeeded";
  }
  // Giving up ('dead') leaves the briefing's facts in place without a summary.
  const status = await failJob(pool, job, workerId, outcome.code, outcome.retryable);
  log.error("briefing failed", { job: job.id, code: outcome.code, status, attempt: job.attempts });
  return status;
}

const obj = (v: unknown) => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null);

function mentorInputOf(job: AiJob): MentorInput | null {
  const { question, history, sources, facts, plan } = job.input;
  if (typeof question !== "string" || question.trim().length < 2 || question.length > 2000) return null;
  const hist = (Array.isArray(history) ? history : []).flatMap((h) => {
    const o = obj(h);
    return o && ["student", "assistant", "mentor"].includes(o.role as string) && typeof o.text === "string" && o.text.trim() ? [{ role: o.role as MentorInput["history"][number]["role"], text: o.text.slice(0, 1500) }] : [];
  });
  const srcs = (Array.isArray(sources) ? sources : []).flatMap((s) => {
    const o = obj(s);
    return o && typeof o.id === "string" && typeof o.title === "string" && typeof o.text === "string" ? [{ id: o.id, title: o.title, course: typeof o.course === "string" ? o.course : undefined, text: o.text.slice(0, 2500) }] : [];
  });
  return { question, history: hist.slice(-8), sources: srcs.slice(0, 6), facts: obj(facts) ?? {}, plan: obj(plan) ?? {} };
}

async function processMentorReply(pool: Pool, client: MessagesClient, job: AiJob, workerId: string, settings: ModelSettings, log: Logger): Promise<string> {
  const input = mentorInputOf(job);
  if (!input) {
    const status = await failJob(pool, job, workerId, "invalid_input", false);
    log.error("job rejected", { job: job.id, code: "invalid_input", status });
    return status;
  }
  const outcome = await generateMentorReply(client, input, settings);
  await logUsage(pool, job.id, outcome.usage, outcome.ok ? "succeeded" : outcome.code);
  if (outcome.ok) {
    await completeMentorReply(pool, job, workerId, outcome.model, outcome.reply);
    log.info("mentor reply written", { job: job.id, model: outcome.model, sources: outcome.reply.sources.length, escalate: outcome.reply.escalate });
    return "succeeded";
  }
  // Giving up ('dead') marks the reply failed; the student can try again.
  const status = await failJob(pool, job, workerId, outcome.code, outcome.retryable);
  log.error("mentor reply failed", { job: job.id, code: outcome.code, status, attempt: job.attempts });
  return status;
}

const SPEAKERS = ["moderator", "student", "arjun", "meera", "kabir"];

function discussionInputOf(job: AiJob): DiscussionInput | null {
  const session = obj(job.input.session);
  const raw = job.input.messages;
  if (!session || typeof session.topic !== "string" || !Array.isArray(raw) || raw.length === 0 || raw.length > 20) return null;
  const messages = raw.flatMap((m) => {
    const o = obj(m);
    return o && SPEAKERS.includes(o.speaker as string) && typeof o.text === "string" && o.text.trim() ? [{ speaker: o.speaker as DiscussionInput["messages"][number]["speaker"], text: o.text.slice(0, 1500) }] : [];
  });
  // Replies follow the student's contribution; anything else is a stale or broken job.
  if (messages.length !== raw.length || messages[messages.length - 1].speaker !== "student") return null;
  return { session: { topic: session.topic.slice(0, 300), max_turns: Number(session.max_turns) || 5, student_turns: Number(session.student_turns) || 1 }, messages };
}

async function processDiscussion(pool: Pool, client: MessagesClient, job: AiJob, workerId: string, settings: ModelSettings, log: Logger): Promise<string> {
  const input = discussionInputOf(job);
  if (!input) {
    const status = await failJob(pool, job, workerId, "invalid_input", false);
    log.error("job rejected", { job: job.id, code: "invalid_input", status });
    return status;
  }
  const outcome = await generateDiscussionReplies(client, input, settings);
  await logUsage(pool, job.id, outcome.usage, outcome.ok ? "succeeded" : outcome.code);
  if (outcome.ok) {
    await completeGdTurn(pool, job, workerId, outcome.replies);
    log.info("discussion replies written", { job: job.id, speakers: outcome.replies.map((r) => r.speaker as Persona), model: outcome.model });
    return "succeeded";
  }
  // Giving up ('dead') makes the database hand the floor to the moderator.
  const status = await failJob(pool, job, workerId, outcome.code, outcome.retryable);
  log.error("discussion replies failed", { job: job.id, code: outcome.code, status, attempt: job.attempts });
  return status;
}

export async function processJob(pool: Pool, client: MessagesClient, job: AiJob, workerId: string, routes: RouteSettings, log: Logger): Promise<string> {
  if (job.kind === "interview_question") return processQuestion(pool, client, job, workerId, routes.question, log);
  if (job.kind === "session_briefing") return processBriefing(pool, client, job, workerId, routes.evaluation, log);
  if (job.kind === "mentor_reply") return processMentorReply(pool, client, job, workerId, routes.chat, log);
  if (job.kind === "gd_turn") return processDiscussion(pool, client, job, workerId, routes.question, log);
  const settings = routes.evaluation;
  const rubric = getRubric(job.rubric_id, job.rubric_version);
  const items = itemsOf(job);
  if (!rubric || !items) {
    const code = !rubric ? "unknown_rubric" : "invalid_input";
    const status = await failJob(pool, job, workerId, code, false);
    log.error("job rejected", { job: job.id, code, status });
    return status;
  }

  const outcome = await evaluate(client, rubric, items, settings);
  await logUsage(pool, job.id, outcome.usage, outcome.ok ? "succeeded" : outcome.code);

  if (outcome.ok) {
    await completeJob(pool, job, workerId, outcome.model, outcome.evaluation, Object.fromEntries(rubric.dimensions.map((d) => [d.id, d.name])));
    log.info("job succeeded", { job: job.id, rubric: `${rubric.id}@${rubric.version}`, model: outcome.model, attempt: job.attempts });
    return "succeeded";
  }
  const status = await failJob(pool, job, workerId, outcome.code, outcome.retryable);
  log.error("job failed", { job: job.id, code: outcome.code, retryable: outcome.retryable, status, attempt: job.attempts, violations: outcome.violations?.map((v) => (v.kind === "banned_claim" ? v.rule : v.kind)) });
  return status;
}

export async function runOnce(pool: Pool, client: MessagesClient, workerId: string, limit: number, routes: RouteSettings, log: Logger): Promise<number> {
  const jobs = await claimJobs(pool, workerId, limit);
  await Promise.all(
    jobs.map((job) =>
      processJob(pool, client, job, workerId, routes, log).catch(async (error: unknown) => {
        // A bug or database blip: release the job for a retry rather than leaving it stuck.
        log.error("job crashed", { job: job.id, error: error instanceof Error ? error.name : "unknown" });
        await failJob(pool, job, workerId, "worker_error", true).catch(() => undefined);
      }),
    ),
  );
  return jobs.length;
}
