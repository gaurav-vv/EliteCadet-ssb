// Runs the worker against a real Postgres with migrations 0001–0017 applied
// (supabase/tests/run-workflow-check.sh creates one). Skipped unless
// TEST_DATABASE_URL is set; the model is a fake, so no API cost.
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runOnce, type Logger } from "../src/process.js";
import { fakeClient, goodEvaluation, message, STUDENT_ANSWER } from "./helpers.js";

const URL = process.env.TEST_DATABASE_URL;
const SETTINGS = { model: "claude-opus-5-5", effort: "medium" as const, maxTokens: 16000, timeoutMs: 120000 };
const ROUTES = { evaluation: SETTINGS, question: { ...SETTINGS, effort: "low" as const, maxTokens: 4000 }, chat: { ...SETTINGS, effort: "low" as const, maxTokens: 6000 } };
const quiet: Logger = { info: () => undefined, error: () => undefined };

describe.skipIf(!URL)("queue against Postgres", () => {
  let pool: pg.Pool;
  let student: string;
  const input = { items: [{ prompt: "Describe a time you took initiative.", response: STUDENT_ANSWER }] };
  const enqueue = async (subject: string) =>
    (await pool.query<{ id: string }>("select public.enqueue_ai_evaluation('practice_attempt', $1, $2, 'general-response', 1, $3::jsonb) as id", [subject, student, JSON.stringify(input)])).rows[0].id;
  const job = async (id: string) => (await pool.query("select * from public.ai_jobs where id = $1", [id])).rows[0];

  beforeAll(async () => {
    pool = new pg.Pool({ connectionString: URL });
    student = (await pool.query("select id from public.profiles where role = 'student' limit 1")).rows[0].id;
  });
  afterAll(async () => pool?.end());

  it("enqueue is idempotent; a job is evaluated, stored with its label, and costed", async () => {
    const subject = crypto.randomUUID();
    const id = await enqueue(subject);
    expect(await enqueue(subject)).toBe(id);
    const { client } = fakeClient(() => message());
    expect(await runOnce(pool, client, "w1", 5, ROUTES, quiet)).toBeGreaterThanOrEqual(1);
    expect((await job(id)).status).toBe("succeeded");
    const ev = (await pool.query("select * from public.ai_evaluations where job_id = $1", [id])).rows[0];
    expect(ev.label).toBe("AI-generated practice evaluation");
    expect(ev.dimensions).toHaveLength(4);
    expect(ev.dimensions[0].name).toBe("Relevance");
    expect(ev.feedback).toEqual(goodEvaluation().feedback);
    const usage = (await pool.query("select * from public.ai_usage where job_id = $1", [id])).rows;
    expect(usage).toHaveLength(1);
    expect(Number(usage[0].cost_micro_usd)).toBe(12960);
  });

  it("a retryable failure backs off and keeps the job; a final failure marks it dead", async () => {
    const retry = await enqueue(crypto.randomUUID());
    await runOnce(pool, fakeClient(() => message({ stop_reason: "max_tokens" })).client, "w1", 5, ROUTES, quiet);
    const j = await job(retry);
    expect(j.status).toBe("queued");
    expect(j.last_error_code).toBe("truncated");
    expect(new Date(j.run_after).getTime()).toBeGreaterThan(Date.now() + 20_000);

    const final = await enqueue(crypto.randomUUID());
    await runOnce(pool, fakeClient(() => message({ stop_reason: "refusal" })).client, "w1", 5, ROUTES, quiet);
    expect((await job(final)).status).toBe("dead");
  });

  it("gives up after max attempts, and never stores an evaluation that failed the guardrails", async () => {
    const id = await enqueue(crypto.randomUUID());
    const bad = goodEvaluation();
    bad.feedback.impact = "You will be selected at the SSB.";
    for (let i = 0; i < 3; i++) {
      await pool.query("update public.ai_jobs set run_after = now() where id = $1", [id]);
      await runOnce(pool, fakeClient(() => message({ json: bad })).client, "w1", 5, ROUTES, quiet);
    }
    const j = await job(id);
    expect(j.status).toBe("dead");
    expect(j.attempts).toBe(3);
    expect(j.last_error_code).toBe("guardrail");
    expect((await pool.query("select count(*)::int as n from public.ai_evaluations where job_id = $1", [id])).rows[0].n).toBe(0);
  });

  it("two workers never take the same job, and only the holder can finish it", async () => {
    const ids = await Promise.all([1, 2, 3, 4].map(() => enqueue(crypto.randomUUID())));
    const [a, b] = await Promise.all([pool.query("select id from public.ai_claim_jobs('wa', 3)"), pool.query("select id from public.ai_claim_jobs('wb', 3)")]);
    const taken = [...a.rows, ...b.rows].map((r) => r.id).filter((id) => ids.includes(id));
    expect(new Set(taken).size).toBe(taken.length);
    const held = a.rows[0]?.id;
    if (held) await expect(pool.query("select public.ai_fail_job($1, 'wb', 'x', true)", [held])).rejects.toThrow(/not held/);
  });
});

describe.skipIf(!URL)("psychology test → AI feedback, end to end", () => {
  it("a submitted TAT test is evaluated with the TAT rubric, stored with dimension names, and the student is notified", async () => {
    const pool = new pg.Pool({ connectionString: URL });
    try {
      const student = (await pool.query("select id from public.profiles where role = 'student' limit 1")).rows[0].id;
      const item = (await pool.query("select id, prompt from public.practice_items where bank_slug = 'tat' and key = 'tat-3'")).rows[0];
      const answer = "Arjun gathers the villagers and plans how to repair the bridge before the rains.";
      const attempt = (await pool.query("insert into public.practice_attempts (student_id, bank_slug, mode, client_key, answers) values ($1, 'tat', 'test', $2, $3::jsonb) returning id", [student, `e2e-${crypto.randomUUID()}`, JSON.stringify([{ itemId: item.id, response: answer }])])).rows[0].id;
      const tat = {
        dimensions: ["perception", "central_character", "action", "outcome", "structure"].map((d) => ({ dimension: d, rating: "developing", confidence: "medium", evidence: d === "action" ? ["plans how to repair the bridge"] : [], note: "Seen in the story." })),
        feedback: goodEvaluation().feedback,
        overall_confidence: "medium",
      };
      const { client, calls } = fakeClient(() => message({ json: tat }));
      // Only this job is due now (others in this database may be backing off).
      await pool.query("update public.ai_jobs set run_after = now() + interval '1 hour' where status = 'queued' and subject_id <> $1", [attempt]);
      await runOnce(pool, client, "w-e2e", 5, ROUTES, quiet);
      const system = JSON.stringify(calls[0].body.system);
      expect(system).toContain("psychology-tat v1");
      expect(JSON.stringify(calls[0].body.messages)).toContain(item.prompt.slice(0, 30));
      const ev = (await pool.query("select * from public.ai_evaluations where subject_id = $1", [attempt])).rows[0];
      expect(ev.rubric_id).toBe("psychology-tat");
      expect(ev.dimensions.find((d: { dimension: string }) => d.dimension === "action").name).toBe("Action toward the goal");
      const note = (await pool.query("select href from public.notifications where recipient_id = $1 and kind = 'ai_feedback_ready' and ref_id = $2", [student, ev.id])).rows[0];
      expect(note.href).toBe(`/student/practice/psychology/results/${attempt}`);
    } finally {
      await pool.end();
    }
  });
});

describe.skipIf(!URL)("AI interview, end to end", () => {
  const asStudent = async (client: pg.PoolClient, student: string, sql: string, params: unknown[] = []) => {
    await client.query("select set_config('request.jwt.claim.sub', $1, false)", [student]);
    await client.query("set role authenticated");
    try {
      return await client.query(sql, params);
    } finally {
      await client.query("reset role");
    }
  };
  const turns = async (pool: pg.Pool, session: string) => (await pool.query("select * from public.interview_turns where session_id = $1 order by seq", [session])).rows;

  it("follow-ups come from the AI, a failed question falls back to the bank, and the last answer gets feedback", async () => {
    const pool = new pg.Pool({ connectionString: URL });
    const db = await pool.connect();
    try {
      const student = (await pool.query("select id from public.profiles where role = 'student' limit 1")).rows[0].id;
      await pool.query("update public.ai_jobs set run_after = now() + interval '1 hour' where status = 'queued'");
      const session = (await asStudent(db, student, "select public.start_interview_session('guided', null, '{\"hometown\":\"Pune\"}') as id")).rows[0].id;
      let t = await turns(pool, session);
      expect(t).toHaveLength(1);
      expect(t[0].kind).toBe("opening");

      // 1 → AI follow-up
      await asStudent(db, student, "select public.answer_interview_turn($1, $2)", [t[0].id, "I am from Pune and I captain my college hockey team."]);
      const ai = fakeClient(() => message({ json: { question: "What did captaining the team teach you?", kind: "follow_up", follow_up_type: "depth" } }));
      await runOnce(pool, ai.client, "w-int", 5, ROUTES, quiet);
      t = await turns(pool, session);
      expect(t[1]).toMatchObject({ seq: 2, question: "What did captaining the team teach you?", kind: "follow_up", follow_up_type: "depth" });
      expect(JSON.stringify(ai.calls[0].body.messages)).toContain("hometown: Pune");

      // 2 → AI refuses → job dead → bank question appears
      await asStudent(db, student, "select public.answer_interview_turn($1, $2)", [t[1].id, "To plan ahead and listen to my team."]);
      await runOnce(pool, fakeClient(() => message({ stop_reason: "refusal" })).client, "w-int", 5, ROUTES, quiet);
      t = await turns(pool, session);
      expect(t[2].kind).toBe("bank");

      // 3 → student skips the wait; a late AI follow-up is dropped as stale
      await asStudent(db, student, "select public.answer_interview_turn($1, $2)", [t[2].id, "Because I want a life of service."]);
      await asStudent(db, student, "select public.skip_interview_wait($1)", [session]);
      t = await turns(pool, session);
      expect(t[3].kind).toBe("bank");
      await runOnce(pool, fakeClient(() => message({ json: { question: "Why service in particular?", kind: "follow_up", follow_up_type: "depth" } })).client, "w-int", 5, ROUTES, quiet);
      expect(await turns(pool, session)).toHaveLength(4);

      // 4, 5 → last answer completes the session and queues interview feedback
      await asStudent(db, student, "select public.answer_interview_turn($1, $2)", [t[3].id, "I read about the Kargil war."]);
      await runOnce(pool, fakeClient(() => message({ json: { question: "Which part of that history stayed with you most?", kind: "follow_up", follow_up_type: "reflection" } })).client, "w-int", 5, ROUTES, quiet);
      t = await turns(pool, session);
      await asStudent(db, student, "select public.answer_interview_turn($1, $2)", [t[4].id, "The courage of young officers."]);
      expect((await pool.query("select status from public.interview_sessions where id = $1", [session])).rows[0].status).toBe("completed");
      const feedback = {
        dimensions: ["relevance", "specificity", "structure", "consistency", "reflection"].map((d) => ({ dimension: d, rating: "developing", confidence: "medium", evidence: d === "specificity" ? ["I captain my college hockey team"] : [], note: "Seen in the answers." })),
        feedback: goodEvaluation().feedback,
        overall_confidence: "medium",
      };
      await runOnce(pool, fakeClient(() => message({ json: feedback })).client, "w-int", 5, ROUTES, quiet);
      const ev = (await pool.query("select * from public.ai_evaluations where subject_type = 'interview_session' and subject_id = $1", [session])).rows[0];
      expect(ev.rubric_id).toBe("interview");
      const note = (await pool.query("select href from public.notifications where ref_id = $1", [ev.id])).rows[0];
      expect(note.href).toBe(`/student/practice/interview/ai/${session}`);
    } finally {
      db.release();
      await pool.end();
    }
  });
});

describe.skipIf(!URL)("session briefing, end to end", () => {
  it("the mentor's request is summarised from the gathered facts and stored as an AI-prepared briefing", async () => {
    const pool = new pg.Pool({ connectionString: URL });
    const db = await pool.connect();
    try {
      // A whole-batch session from the workflow check and a student on it, starting without a briefing.
      const row = (
        await pool.query(
          `select s.id as session, s.mentor_id as mentor, bs.student_id as student
           from public.sessions s join public.batch_students bs on bs.batch_id = s.batch_id
           where s.for_whole_batch and s.status = 'scheduled' order by bs.student_id desc limit 1`,
        )
      ).rows[0];
      expect(row).toBeTruthy();
      await pool.query("delete from public.session_briefings where session_id = $1 and student_id = $2", [row.session, row.student]);
      await pool.query("update public.ai_jobs set run_after = now() + interval '1 hour' where status = 'queued'");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [row.mentor]);
      await db.query("set role authenticated");
      const id = (await db.query("select public.request_briefing($1, $2) as id", [row.session, row.student])).rows[0].id;
      await db.query("reset role");

      const summary = { overview: "Practised steadily this month; one review is waiting.", focus_points: [{ point: "Plan with every material", evidence: "GTO review: developing" }], questions: ["How would you use the helper rope?"] };
      const ai = fakeClient(() => message({ json: summary }));
      await runOnce(pool, ai.client, "w-brief", 5, ROUTES, quiet);
      expect(JSON.stringify(ai.calls[0].body.messages)).toContain("<facts>");
      const b = (await pool.query("select * from public.session_briefings where id = $1", [id])).rows[0];
      expect(b).toMatchObject({ status: "ready", label: "AI-prepared briefing", model: "claude-opus-5-5" });
      expect(b.summary).toEqual(summary);
    } finally {
      db.release();
      await pool.end();
    }
  });
});

describe.skipIf(!URL)("AI Mentor, end to end", () => {
  it("answers a student's question from the retrieved lesson, keeping only the sources it was given", async () => {
    const pool = new pg.Pool({ connectionString: URL });
    const db = await pool.connect();
    try {
      const student = (await pool.query("select id from public.profiles where role = 'student' order by id limit 1")).rows[0].id;
      // A fresh conversation, so the daily limit from the workflow check doesn't apply to this student.
      await pool.query("delete from public.ai_mentor_messages where student_id = $1", [student]);
      await pool.query("update public.ai_jobs set run_after = now() + interval '1 hour' where status = 'queued'");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [student]);
      await db.query("set role authenticated");
      const { reply_id: replyId } = (await db.query("select * from public.send_mentor_message(null, 'How many OLQs are there?', '{}')")).rows[0];
      await db.query("reset role");

      const job = (await pool.query("select input from public.ai_jobs where subject_id = $1", [replyId])).rows[0];
      const sourceId = job.input.sources[0]?.id as string;
      expect(sourceId).toBeTruthy();
      const ai = fakeClient(() => message({ json: { reply: "There are fifteen OLQs, in four groups.", sources: [sourceId], evidence: [{ statement: "Fifteen OLQs in four groups", from: "lesson", ref: sourceId }], escalate: false, escalate_reason: null } }));
      await runOnce(pool, ai.client, "w-chat", 5, ROUTES, quiet);
      expect(String(ai.calls[0].body.messages[0].content)).toContain(`<source id="${sourceId}"`);
      const m = (await pool.query("select * from public.ai_mentor_messages where id = $1", [replyId])).rows[0];
      expect(m).toMatchObject({ status: "done", body: "There are fifteen OLQs, in four groups.", model: "claude-opus-5-5" });
      expect(m.sources[0]).toMatchObject({ id: sourceId, course_slug: "check-course" });
    } finally {
      db.release();
      await pool.end();
    }
  });
});

describe.skipIf(!URL)("Group Discussion with simulated participants, end to end", () => {
  const asStudent = async (client: pg.PoolClient, student: string, sql: string, params: unknown[] = []) => {
    await client.query("select set_config('request.jwt.claim.sub', $1, false)", [student]);
    await client.query("set role authenticated");
    try {
      return await client.query(sql, params);
    } finally {
      await client.query("reset role");
    }
  };
  const messages = async (pool: pg.Pool, session: string) => (await pool.query("select * from public.gd_messages where session_id = $1 order by seq", [session])).rows;

  it("participants reply through the worker, a failed reply hands over to the moderator, and the last contribution gets feedback", async () => {
    const pool = new pg.Pool({ connectionString: URL });
    const db = await pool.connect();
    try {
      // A consenting student with room under the daily limit.
      const student = (await pool.query(
        "select p.id from public.profiles p join public.student_consents c on c.student_id = p.id where p.role = 'student' order by (select count(*) from public.gd_sessions g where g.student_id = p.id) limit 1",
      )).rows[0].id;
      await pool.query("update public.ai_jobs set run_after = now() + interval '1 hour' where status = 'queued'");
      const session = (await asStudent(db, student, "select public.start_gd_session('gd-4') as id")).rows[0].id;
      const say = (text: string) => asStudent(db, student, "select public.post_gd_message($1, $2)", [session, text]);

      // 1 → two simulated replies
      await say("Electric vehicles help, but most city pollution comes from dust and industry.");
      const ai = fakeClient(() => message({ json: { replies: [{ speaker: "meera", text: "Delhi studies point to road dust as a large share in winter." }, { speaker: "arjun", text: "Still, buses going electric would make a visible difference." }] } }));
      await runOnce(pool, ai.client, "w-gd", 5, ROUTES, quiet);
      let m = await messages(pool, session);
      expect(m.map((x) => x.speaker)).toEqual(["moderator", "student", "meera", "arjun"]);
      expect(JSON.stringify(ai.calls[0].body.messages)).toContain("dust and industry");

      // 2 → the AI refuses → job dead → the moderator moves on
      await say("Then start with public buses and fix road dust at the same time.");
      await runOnce(pool, fakeClient(() => message({ stop_reason: "refusal" })).client, "w-gd", 5, ROUTES, quiet);
      m = await messages(pool, session);
      expect(m[m.length - 1].speaker).toBe("moderator");

      // 3, 4 → replies; 5 → the discussion ends and feedback is queued
      for (const text of ["Cities could fund this with a green cess.", "Rural areas matter too, for crop burning."]) {
        await say(text);
        await runOnce(pool, fakeClient(() => message({ json: { replies: [{ speaker: "kabir", text: "What would the first year look like?" }] } })).client, "w-gd", 5, ROUTES, quiet);
      }
      await say("To sum up: EVs are one part; dust, industry and burning need action too.");
      expect((await pool.query("select status from public.gd_sessions where id = $1", [session])).rows[0].status).toBe("completed");
      const feedback = {
        dimensions: ["relevance", "substance", "building_on_others", "moving_forward", "clarity"].map((d) => ({ dimension: d, rating: "developing", confidence: "medium", evidence: d === "substance" ? ["dust and industry"] : [], note: "Seen in the contributions." })),
        feedback: goodEvaluation().feedback,
        overall_confidence: "medium",
      };
      await runOnce(pool, fakeClient(() => message({ json: feedback })).client, "w-gd", 5, ROUTES, quiet);
      const ev = (await pool.query("select * from public.ai_evaluations where subject_type = 'gd_session' and subject_id = $1", [session])).rows[0];
      expect(ev.rubric_id).toBe("gto-gd");
      expect(ev.dimensions.map((d: { name: string }) => d.name)).toContain("Building on others");
      const note = (await pool.query("select href from public.notifications where ref_id = $1", [ev.id])).rows[0];
      expect(note.href).toBe(`/student/practice/gto/gd/${session}`);
    } finally {
      db.release();
      await pool.end();
    }
  });
});
