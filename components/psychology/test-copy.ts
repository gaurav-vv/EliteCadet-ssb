import { timingLabel, type TimingConfig } from "@/lib/practice/config";
import type { PsychologyTestType } from "@/types/practice";

// Wording for the psychology test screens (T123): what one item of each test
// is called, and how a test's timer works, written from its real timing.

export const ITEM_NOUN: Record<PsychologyTestType, { one: string; many: string }> = {
  tat: { one: "picture", many: "pictures" },
  wat: { one: "word", many: "words" },
  srt: { one: "situation", many: "situations" },
  sdt: { one: "part", many: "parts" },
};

export function nounFor(test: string): { one: string; many: string } | null {
  return test in ITEM_NOUN ? ITEM_NOUN[test as PsychologyTestType] : null;
}

/** "TAT — Thematic Apperception Test" → "TAT · Thematic Apperception Test". */
export const dottedTitle = (title: string) => title.replace(" — ", " · ");

/** "TAT — Thematic Apperception Test" → "TAT". */
export const shortTitle = (title: string) => title.split(" —")[0];

const clock = (s: number) => (s >= 60 ? (s % 60 === 0 ? `${s / 60} min` : `${Math.round((s / 60) * 10) / 10} min`) : `${s} seconds`);

/** "12 pictures · 30s view + 4 min write, per picture" */
export function testMeta(test: PsychologyTestType, count: number, timing: TimingConfig): string {
  const noun = ITEM_NOUN[test];
  return `${count} ${count === 1 ? noun.one : noun.many} · ${timingLabel(timing)}`;
}

/** How a running test behaves, in three short steps. */
export function runRules(test: PsychologyTestType, count: number, timing: TimingConfig): string[] {
  const noun = ITEM_NOUN[test];
  const resume = "If the page reloads, open this test again and press Resume. The timer keeps running while you are away.";
  if (timing.mode === "budget") {
    return [`You have ${clock(timing.totalSeconds)} for all ${count} ${noun.many}. Move between them with Previous and Next.`, "Anything still blank when the time runs out is sent as not answered.", resume];
  }
  const first = timing.stimulusSeconds
    ? `Each ${noun.one} shows for ${clock(timing.stimulusSeconds)}, then you have ${clock(timing.responseSeconds)} to write. There is no pause and no going back.`
    : `Each ${noun.one} stays for ${clock(timing.responseSeconds)}. There is no pause and no going back.`;
  return [first, `Missed a ${noun.one}? Let it go. It is sent as not answered.`, resume];
}
