import type { Rubric } from "./types.js";

// GTO digital practice (PRD §11.3, FR-GTO-01). The Group Planning Exercise is
// a written individual plan for a situation with several simultaneous
// problems. Feedback is on planning, communication of the plan and decision
// quality — never on the person — and is clear that the group discussion and
// outdoor tasks of the GTO series still need practice with real people.

export const GTO_GPE_V1: Rubric = {
  id: "gto-gpe",
  version: 1,
  title: "GTO Group Planning Exercise (individual written plan)",
  context:
    "Timed practice of the SSB Group Planning Exercise: the student read a situation with a text description of the area, the resources and the time, and several problems happening at once, then wrote their own plan in about ten minutes. The scenario is the prompt; the plan is the response. At the SSB the individual plan is followed by a group discussion that is not part of this practice.",
  dimensions: [
    { id: "problem_identification", name: "Spotting every problem", looksFor: "The plan addresses each problem in the scenario, including less obvious ones, or says why one is left." },
    { id: "prioritisation", name: "Priorities", looksFor: "Problems are tackled in a sensible order — life and safety first, then the most time-critical — with the reason for the order clear." },
    { id: "resources", name: "Use of people and resources", looksFor: "Group members and the listed resources are assigned realistically; nothing is used that the scenario doesn't provide." },
    { id: "feasibility", name: "Times and distances", looksFor: "Timings follow from the given distances and speeds, and the plan fits the deadlines in the scenario." },
    { id: "clarity", name: "Clarity of the plan", looksFor: "Who does what, where and when is easy to follow; the plan could be briefed to the group as written." },
  ],
  rules: [
    "Judge only against the facts in the scenario. If the plan assumes something the scenario doesn't give, say so plainly.",
    "There is no single correct plan: credit any order that is reasoned and workable, and say what the trade-off is.",
    "Describe the plan, never the student's personality or leadership qualities.",
    "In the recommended practice, say that the group discussion and the outdoor GTO tasks need practice with real people.",
  ],
};
