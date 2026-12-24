// Lecturette practice rules (pure; tests/unit/lib/lecturette.test.ts).
// As at the SSB: four chits of mixed difficulty, three minutes to prepare,
// about three minutes to speak.

export const PREP_SECONDS = 180;
export const SPEAK_TARGET_SECONDS = 180;
/** The talk stops on its own a little after the target, as the GTO would stop you. */
export const SPEAK_LIMIT_SECONDS = 210;

export interface Topic {
  key: string;
  prompt: string;
}

export type Level = "easier" | "medium" | "harder";

export const levelOf = (key: string): Level => (key.startsWith("lec-e-") ? "easier" : key.startsWith("lec-h-") ? "harder" : "medium");

/** Four chits: one easier, two medium, one harder (filled from any level if a level runs short). */
export function drawTopics(topics: Topic[], random: () => number = Math.random): Topic[] {
  const pick = (pool: Topic[], n: number) => {
    const copy = [...pool];
    const out: Topic[] = [];
    while (out.length < n && copy.length > 0) out.push(copy.splice(Math.floor(random() * copy.length), 1)[0]);
    return out;
  };
  const by = (l: Level) => topics.filter((t) => levelOf(t.key) === l);
  const chosen = [...pick(by("easier"), 1), ...pick(by("medium"), 2), ...pick(by("harder"), 1)];
  const rest = topics.filter((t) => !chosen.includes(t));
  return [...chosen, ...pick(rest, 4 - chosen.length)].slice(0, 4);
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** What is saved and sent for feedback: the plan, the recap and how long they spoke. */
export function buildResponse(notes: string, recap: string, spokenSeconds: number | null): string {
  const parts = [`PREPARATION NOTES\n${notes.trim() || "(none)"}`, `WHAT I SAID\n${recap.trim() || "(no recap written)"}`];
  if (spokenSeconds !== null) parts.push(`SPEAKING TIME: ${Math.floor(spokenSeconds / 60)} min ${Math.round(spokenSeconds % 60)} s`);
  return parts.join("\n\n").slice(0, 5000);
}
