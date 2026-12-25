import type { Rubric } from "./types.js";

// Lecturette practice (Phase 2, PRD §0.3 "Lecturette practice"). The student
// picked one topic, prepared for three minutes with written notes, spoke aloud
// for up to three minutes (not recorded), then wrote a short recap. The model
// sees only the notes, the recap and the measured speaking time, so feedback is
// about the plan and its delivery as described — never about voice or accent.

export const LECTURETTE_V1: Rubric = {
  id: "lecturette",
  version: 1,
  title: "Lecturette practice (3-minute talk)",
  context:
    "Timed practice of the SSB Lecturette: the student chose one topic from four, had three minutes to prepare written notes, then spoke alone for up to three minutes. The talk itself was not recorded: you have the topic, the preparation notes, the student's short written recap of what they said, and how long they spoke. Judge the plan and the recap, not a speech you did not hear.",
  dimensions: [
    { id: "structure", name: "Structure", looksFor: "A clear opening line, two or three distinct points in a sensible order, and a short conclusion." },
    { id: "content", name: "Substance", looksFor: "Points are relevant to the topic and backed by concrete facts, examples or reasons rather than general statements." },
    { id: "balance", name: "Balance", looksFor: "The topic is covered from more than one side where it has them (benefits and challenges, causes and solutions), without one-sided slogans." },
    { id: "clarity", name: "Clarity of the plan", looksFor: "Notes and recap are organised and easy to follow, with keywords that would prompt the speaker rather than full sentences to read out." },
    { id: "time_use", name: "Use of the three minutes", looksFor: "The amount of material fits about three minutes, and the reported speaking time is close to it — neither ending far too early nor having far more than fits." },
  ],
  rules: [
    "You did not hear the talk. Never comment on voice, pronunciation, accent, confidence or body language.",
    "If the recap is missing or very short, judge mainly the preparation notes and say that the evidence is limited.",
    "Do not reward memorised openings, quotations or statistics that are not tied to the topic.",
    "Remind the student, in the recommended practice, to rehearse speaking aloud in front of others: this practice cannot replace that.",
  ],
};
