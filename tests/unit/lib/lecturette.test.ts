import { describe, expect, it } from "vitest";
import { buildResponse, drawTopics, formatClock, levelOf, parseResponse } from "@/lib/practice/lecturette";

const bank = ["lec-e-1", "lec-e-2", "lec-m-1", "lec-m-2", "lec-m-3", "lec-h-1", "lec-h-2"].map((key) => ({ key, prompt: key }));

describe("Lecturette", () => {
  it("deals four chits: one easier, two medium, one harder", () => {
    for (let i = 0; i < 20; i++) {
      const d = drawTopics(bank);
      expect(d).toHaveLength(4);
      expect(new Set(d.map((t) => t.key)).size).toBe(4);
      expect(d.map((t) => levelOf(t.key)).sort()).toEqual(["easier", "harder", "medium", "medium"]);
    }
  });

  it("fills from other levels when one runs short, and copes with tiny banks", () => {
    const onlyMedium = ["lec-m-1", "lec-m-2", "lec-m-3", "lec-m-4", "lec-m-5"].map((key) => ({ key, prompt: key }));
    expect(drawTopics(onlyMedium)).toHaveLength(4);
    expect(drawTopics(bank.slice(0, 2))).toHaveLength(2);
    expect(drawTopics([])).toEqual([]);
  });

  it("formats the clock and the saved response", () => {
    expect(formatClock(180)).toBe("3:00");
    expect(formatClock(65.4)).toBe("1:05");
    expect(formatClock(-3)).toBe("0:00");
    expect(buildResponse(" Intro: water ", "", 160)).toBe("PREPARATION NOTES\nIntro: water\n\nWHAT I SAID\n(no recap written)\n\nSPEAKING TIME: 2 min 40 s");
    expect(buildResponse("", "Said things", null)).toBe("PREPARATION NOTES\n(none)\n\nWHAT I SAID\nSaid things");
  });

  it("splits a saved response back into notes, recap and speaking time", () => {
    expect(parseResponse(buildResponse("Intro: water\n1. Rain", "Spoke about rain.", 168))).toEqual({ notes: "Intro: water\n1. Rain", recap: "Spoke about rain.", spoken: "2 min 48 s" });
    expect(parseResponse(buildResponse("", "Said things", null))).toEqual({ notes: "(none)", recap: "Said things", spoken: null });
    expect(parseResponse("Something else")).toBeNull();
  });
});
