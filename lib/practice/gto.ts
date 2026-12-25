// GTO preparation (PRD §11.3; FR-GTO-01/02). Which parts of each task this
// platform can help with, and — always shown — what still needs physical,
// in-person practice. A digital exercise is never presented as equivalent to
// the outdoor tasks (PRD §5: "never claim a digital GTO simulation is
// equivalent to physical practice").

export const GPE_READ_SECONDS = 300;
export const GPE_WRITE_SECONDS = 600;

export interface GpeScenario {
  key: string;
  title: string;
  body: string;
}

export interface GtoActivity {
  id: string;
  title: string;
  what: string;
  /** Practice available here, if any. */
  practiceHref: string | null;
  digital: string;
  physical: string;
  /** True when the task itself is physical; digital work only prepares the plan. */
  physicalTask: boolean;
}

export const GTO_ACTIVITIES: GtoActivity[] = [
  { id: "gd", title: "Group Discussion", what: "Two discussions on given topics, no appointed leader.", practiceHref: "/student/practice/gto/gd", digital: "A written practice discussion with three simulated participants, then feedback on relevance, substance and how you build on others.", physical: "Speaking in a real group — getting in, listening, building on others — needs practice with people.", physicalTask: false },
  { id: "gpe", title: "Group Planning Exercise", what: "Read a situation, write your own plan, then agree a group plan.", practiceHref: "/student/practice/gto/gpe", digital: "Timed individual plans on realistic scenarios, with feedback on priorities, resources, timings and clarity.", physical: "The group discussion that follows your written plan needs practice with people.", physicalTask: false },
  { id: "lecturette", title: "Lecturette", what: "A 3-minute talk on a topic you pick.", practiceHref: "/student/practice/lecturette", digital: "Topic chits, preparation and speaking timers, and feedback on your plan and use of time.", physical: "Speaking in front of a group — rehearse aloud with friends or your batch.", physicalTask: false },
  { id: "pgt", title: "Progressive Group Task", what: "Cross obstacles as a group with planks, ropes and a load.", practiceHref: null, digital: "Learn the rules and common solutions.", physical: "Physical: carrying, balancing and working the materials with a real team. Practise outdoors.", physicalTask: true },
  { id: "hgt", title: "Half Group Task", what: "A PGT obstacle with half the group.", practiceHref: null, digital: "Learn the rules and how to contribute visibly.", physical: "Physical: practise outdoors with a team.", physicalTask: true },
  { id: "io", title: "Individual Obstacles", what: "Ten obstacles in three minutes, alone.", practiceHref: null, digital: "Learn the obstacles and a sensible order.", physical: "Physical: fitness, jumping, climbing and balance can only be trained outdoors.", physicalTask: true },
  { id: "command-task", title: "Command Task", what: "You lead two or three others across an obstacle.", practiceHref: null, digital: "Learn the rules and how to brief and direct a small team.", physical: "Physical: commanding a real team over a real obstacle. Practise outdoors.", physicalTask: true },
  { id: "fgt", title: "Final Group Task", what: "One last group obstacle.", practiceHref: null, digital: "Learn the rules.", physical: "Physical: practise outdoors with a team.", physicalTask: true },
];
