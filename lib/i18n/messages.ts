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

  "aiMentor.label": "AI-assisted · AI-generated guidance, not an SSB assessment",
  "aiMentor.retention": "Conversations are kept for 180 days after your last message, then deleted. You can delete one at any time.",
  "aiMentor.starter1": "What are the OLQs, and how are they assessed?",
  "aiMentor.starter2": "What should I focus on this week, and why?",
  "aiMentor.starter3": "How should I practise for the TAT?",
  "aiMentor.emptyTitle": "Ask about your SSB preparation",
  "aiMentor.emptyBody": "Answers come from approved lessons and your own progress, with the evidence one tap away.",
  "aiMentor.placeholder": "Ask a question about your preparation",
  "aiMentor.send": "Send",

  "consent.title": "Before you start",
  "consent.intro": "We need your date of birth. If you're under 18, the law asks for your parent's or guardian's consent before we save your preparation. We'll tell you what happens next.",
  "consent.waitingTitle": "Waiting for your guardian's consent",
  "consent.waitingBody": "Because you're under 18, your academy needs a consent form signed by your parent or guardian before you can start. We've let your academy know.",
  "consent.waitingNext": "Ask your academy for the form, or hand it in if you already have it. You'll get a notification as soon as it's recorded.",
  "consent.waitingBodyNoAcademy": "Because you're under 18, we need your parent's or guardian's consent before you can start. We've told the EliteCadet team. They'll contact your parent or guardian to record consent.",
  "consent.waitingNextNoAcademy": "You'll get a notification as soon as it's recorded. If you join an academy before then, your academy can record it too.",
  "consent.checkAgain": "Check again",
  "consent.signOut": "Log out",
  "consent.wrongDobTitle": "Wrong date of birth?",
  "consent.wrongDobBody": "You can't change it yourself, so a typo can't be used to skip this step. Ask your academy to correct it.",
  "consent.wrongDobBodyNoAcademy": "You can't change it yourself, so a typo can't be used to skip this step. The EliteCadet team can correct it when they contact you or your parent or guardian.",
  "consent.dobTitle": "Your date of birth",
  "consent.dobIntro": "If you're under 18, the law asks for your parent's or guardian's consent before we save your preparation.",
  "consent.dobNextTitle": "What happens next",
  "consent.dobAdultTitle": "18 or over",
  "consent.dobAdultBody": "You go straight on to set up your preparation.",
  "consent.dobMinorTitle": "Under 18",
  "consent.dobMinorBody": "Your preparation pauses until a parent's or guardian's consent is recorded. We'll show you what happens and tell you when it's done.",
  "consent.pausedEyebrow": "Before you start · Paused",
  "consent.waitingLead": "Because you're under 18, we need your parent's or guardian's consent before you can start. Until then, practice and AI features stay locked.",
  "consent.nowEyebrow": "What happens now",
  "consent.nowTitle": "Three steps, one is with us",
  "consent.stepDobTitle": "You entered your date of birth",
  "consent.stepDobBody": "That's how we know consent is needed.",
  "consent.stepRecordTitle": "Your academy records your guardian's consent",
  "consent.stepRecordBody": "We've let your academy know. Ask them for the consent form, or hand it in if you already have it.",
  "consent.stepRecordTitleNoAcademy": "The EliteCadet team contacts your parent or guardian",
  "consent.stepRecordBodyNoAcademy": "We've told the team. They'll contact your parent or guardian to record consent.",
  "consent.stepStartTitle": "You start preparing",
  "consent.stepStartBody": "You'll get a notification as soon as consent is recorded.",
  "consent.stepStartBodyNoAcademy": "You'll get a notification as soon as consent is recorded. If you join an academy before then, your academy can record it too.",
  "consent.statusDone": "Done",
  "consent.statusWaiting": "Waiting",
  "consent.statusNext": "Next",
  "consent.checkHint": "We'll also notify you, so you can leave this page.",
  "consent.checkedHint": "Checked just now. Still waiting — you can leave this page.",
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
