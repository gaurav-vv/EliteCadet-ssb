import Anthropic from "@anthropic-ai/sdk";
import { describe, expect, it } from "vitest";
import { buildDiscussionMessage, generateDiscussionReplies, type DiscussionInput } from "../src/engine/discussion.js";
import { getRubric } from "../src/rubrics/registry.js";
import { fakeClient, message } from "./helpers.js";

const SETTINGS = { model: "claude-opus-5-5", effort: "low" as const, maxTokens: 4000, timeoutMs: 45000 };
const INPUT: DiscussionInput = {
  session: { topic: "Online classes can replace classroom teaching.", max_turns: 5, student_turns: 1 },
  messages: [
    { speaker: "moderator", text: 'The topic is: "Online classes can replace classroom teaching." Anyone may begin.' },
    { speaker: "student", text: "Online classes reach remote areas, but labs and sports need a classroom." },
  ],
};
const reply = (json: unknown) => fakeClient(() => message({ json }));

describe("simulated GD participants", () => {
  it("sends the discussion as data, with a cached system prompt, low effort and a refusal fallback", async () => {
    const { client, calls } = reply({ replies: [{ speaker: "arjun", text: "Many villages still lack a steady connection, so reach is overstated." }, { speaker: "kabir", text: "Could a hybrid model work for both?" }] });
    const r = await generateDiscussionReplies(client, INPUT, SETTINGS);
    expect(r).toMatchObject({ ok: true, replies: [{ speaker: "arjun" }, { speaker: "kabir" }] });
    const { body } = calls[0];
    expect(body.output_config?.effort).toBe("low");
    expect(body.fallbacks).toBe("default");
    const system = (body.system as Anthropic.Beta.BetaTextBlockParam[])[0];
    expect(system.cache_control).toEqual({ type: "ephemeral" });
    expect(system.text).toContain("simulated");
    expect(system.text).toMatch(/never coach, praise, grade or assess the student/i);
    const user = JSON.stringify(body.messages);
    expect(user).toContain("<discussion>");
    expect(user).toContain('speaker=\\"Student\\"');
  });

  it("says how far the student is through the discussion", () => {
    expect(buildDiscussionMessage(INPUT)).toContain("The student has spoken 1 of 5 times.");
  });

  it.each([
    [{ replies: [] }, "malformed_output"],
    [{ replies: [{ speaker: "rahul", text: "Hello all." }] }, "malformed_output"],
    [{ replies: [{ speaker: "meera", text: "One." }, { speaker: "meera", text: "Two." }] }, "malformed_output"],
    [{ replies: [{ speaker: "meera", text: "Good point from you, you clearly are a natural leader." }] }, "guardrail"],
    [{ replies: [{ speaker: "arjun", text: "Speaking like that, you will be selected at the SSB for sure." }] }, "guardrail"],
    [{ replies: [{ speaker: "kabir", text: "As an AI I think both sides have merit." }] }, "guardrail"],
    [{ replies: [{ speaker: "arjun", text: Array.from({ length: 90 }, () => "word").join(" ") }] }, "guardrail"],
  ])("rejects %j as %s", async (json, code) => {
    expect(await generateDiscussionReplies(reply(json).client, INPUT, SETTINGS)).toMatchObject({ ok: false, code, retryable: true });
  });

  it("a refusal is final (the moderator takes over)", async () => {
    expect(await generateDiscussionReplies(fakeClient(() => message({ stop_reason: "refusal" })).client, INPUT, SETTINGS)).toMatchObject({ ok: false, code: "refusal", retryable: false });
  });

  it("has a group discussion rubric about the contributions, not the person", () => {
    const r = getRubric("gto-gd", 1)!;
    expect(r.dimensions.map((d) => d.id)).toEqual(["relevance", "substance", "building_on_others", "moving_forward", "clarity"]);
    for (const d of r.dimensions) expect(d.looksFor).not.toMatch(/\b(personality|trait|confident person|introvert)\b/i);
    expect(r.rules.join(" ")).toMatch(/real people/);
  });
});
