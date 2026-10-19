import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { buildBriefingMessage, generateBriefing, type BriefingInput } from "../src/engine/briefing.js";
import { fakeClient, message } from "./helpers.js";

const SETTINGS = { model: "claude-opus-5-5", effort: "medium" as const, maxTokens: 8000, timeoutMs: 120000 };
const INPUT: BriefingInput = {
  facts: { student: { first_name: "Asha" }, mentor_reviews: [{ assessment: "GTO planning", ratings: [{ dimension: "gto", rating: "developing" }] }], activity_28d: { timed_tests: 3 } },
  session: { title: "GD practice", starts_on: "2026-10-20" },
};
const GOOD = { overview: "Asha has done three timed tests this month and has one GTO review.", focus_points: [{ point: "Use every material in the plan", evidence: "GTO planning review: developing" }], questions: ["Walk me through how you'd plan the obstacle again."] };
const reply = (json: unknown) => fakeClient(() => message({ json }));

describe("session briefing", () => {
  it("sends only the gathered facts as data, with a cached system prompt and a refusal fallback", async () => {
    const { client, calls } = reply(GOOD);
    expect(await generateBriefing(client, INPUT, SETTINGS)).toMatchObject({ ok: true, summary: GOOD });
    const { body } = calls[0];
    expect(body.fallbacks).toBe("default");
    expect((body.system as Anthropic.Beta.BetaTextBlockParam[])[0].cache_control).toEqual({ type: "ephemeral" });
    expect(JSON.stringify(body.system)).toMatch(/never predict selection/i);
    const user = buildBriefingMessage(INPUT);
    expect(user).toContain("Session: GD practice on 2026-10-20");
    expect(user).toContain("<facts>");
    expect(user).toContain("GTO planning");
  });

  it.each([
    [{ ...GOOD, focus_points: [] }, "malformed_output"],
    [{ ...GOOD, questions: [] }, "malformed_output"],
    [{ overview: "Short." }, "malformed_output"],
    [{ ...GOOD, overview: "Asha is likely to be recommended at her SSB if this continues." }, "guardrail"],
    [{ ...GOOD, overview: "Asha's readiness score is 72% after three timed tests this month." }, "guardrail"],
    [{ ...GOOD, questions: ["Do you know your official SSB score from last time?"] }, "guardrail"],
  ])("rejects %j as %s", async (json, code) => {
    expect(await generateBriefing(reply(json).client, INPUT, SETTINGS)).toMatchObject({ ok: false, code, retryable: true });
  });

  it("a refusal is final; the briefing keeps its facts", async () => {
    expect(await generateBriefing(fakeClient(() => message({ stop_reason: "refusal" })).client, INPUT, SETTINGS)).toMatchObject({ ok: false, code: "refusal", retryable: false });
  });
});
