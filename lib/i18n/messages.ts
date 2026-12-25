// UI strings, Hindi-ready (T109, decision 2026-10-19): English is the source;
// a translator fills `hi`. Any key missing in `hi` falls back to English, and
// the page is marked lang="hi" only once every key is translated, so screen
// readers never read English text with Hindi pronunciation. Screens move
// their strings here gradually (shell, navigation, AI Mentor and consent
// first, academy navigation since); see task.md T109.

export const en = {
  "shell.skip": "Skip to main content",

  "nav.dashboard": "Dashboard",
  "nav.home": "Home",
  "nav.content": "Content",
  "nav.people": "People",
  "nav.me": "Me",
  "nav.roadmap": "Roadmap",
  "nav.learn": "Learn",
  "nav.aiMentor": "AI Mentor",
  "nav.practice": "Practice",
  "nav.sessions": "Sessions",
  "nav.assessments": "Assessments",
  "nav.progress": "Progress",
  "nav.resources": "Resources",
  "nav.library": "Library",
  "nav.profile": "Profile",
  "nav.mentees": "Mentees",
  "nav.evaluations": "Evaluations",
  "nav.questions": "Questions",
  "nav.myContent": "My Content",
  "nav.users": "User Management",
  "nav.academies": "Academies",
  "nav.contentLibrary": "Content Library",
  "nav.contentRequests": "Content Requests",
  "nav.courses": "Courses",
  "nav.practiceBanks": "Practice Banks",
  "nav.analytics": "Analytics",
  "nav.students": "Students",
  "nav.batches": "Batches",
  "nav.mentors": "Mentors",
  "nav.performance": "Performance",
  "nav.activities": "Activities",
  "nav.reports": "Reports",
  "nav.notifications": "Notifications",
  "nav.settings": "Settings",
  "nav.documents": "Documents",

  "aiMentor.label": "AI Mentor · AI-generated guidance, not an SSB assessment",
  "aiMentor.retention": "Conversations are kept for 180 days after your last message, then deleted. You can delete one at any time.",
  "aiMentor.starter1": "What are the OLQs, and how are they assessed?",
  "aiMentor.starter2": "What should I focus on this week, and why?",
  "aiMentor.starter3": "How should I practise for the TAT?",
  "aiMentor.emptyTitle": "Ask about your SSB preparation",
  "aiMentor.emptyBody": "Answers come from approved lessons and your own progress, with the evidence one tap away.",
  "aiMentor.placeholder": "Ask a question about your preparation",
  "aiMentor.send": "Send",

  "onboarding.signOut": "Sign out",
} as const;

export type MessageKey = keyof typeof en;
export type Locale = "en" | "hi";

/** Hindi — to be filled by a translator. Missing keys fall back to English. */
export const hi: Partial<Record<MessageKey, string>> = {};

const KEYS = Object.keys(en) as MessageKey[];

export function translator(locale: Locale): (key: MessageKey) => string {
  const dict: Partial<Record<MessageKey, string>> = locale === "hi" ? hi : {};
  return (key) => dict[key] ?? en[key];
}

/** The language the page actually reads in: Hindi only once fully translated. */
export function pageLang(locale: Locale): Locale {
  return locale === "hi" && KEYS.every((k) => typeof hi[k] === "string" && hi[k]!.trim() !== "") ? "hi" : "en";
}

export const toLocale = (v: unknown): Locale => (v === "hi" ? "hi" : "en");
