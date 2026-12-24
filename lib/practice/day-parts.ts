// How a day's modules are described on the day page and the module pages
// (T123 Field Manual): "Part 2 of 6", the small kind label above each part,
// and the step after a module. Pure — the structure lives in journey.ts.

import { SSB_DAYS, getDay, getModuleDetail, getModulesForDay } from "@/lib/practice/journey";
import type { BankProgress } from "@/types/practice";
import type { SsbDayId, SsbModuleSummary } from "@/types/ssb-journey";

/** What one item of a bank is called on screen ("Word 3 of 60"); anything else is a question. */
export const ITEM_NOUN: Record<string, string> = { wat: "word", tat: "picture", srt: "situation", ppdt: "picture" };

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Small counts in words ("six parts"), larger ones as digits. */
export const inWords = (n: number) => WORDS[n] ?? String(n);

export const plural = (n: number, noun: string) => `${n} ${n === 1 ? noun : `${noun}s`}`;

/** "Part 2 of 6" for a module within its day, or null when it isn't one of the day's parts. */
export function partOf(dayId: SsbDayId, moduleId: string): { n: number; of: number } | null {
  const modules = getModulesForDay(dayId);
  const i = modules.findIndex((m) => m.id === moduleId);
  return i === -1 ? null : { n: i + 1, of: modules.length };
}

/** The step after this module: the next module of the same day, else the next day, else Practice. */
export function nextStep(dayId: SsbDayId, moduleId: string): { href: string; label: string } {
  const modules = getModulesForDay(dayId);
  const following = modules[modules.findIndex((m) => m.id === moduleId) + 1];
  if (following) return { href: moduleHref(following), label: `Next: ${following.title}` };
  const day = getDay(dayId);
  const nextDay = SSB_DAYS.find((d) => d.dayNumber === (day?.dayNumber ?? 0) + 1);
  return nextDay ? { href: `/student/practice/${nextDay.id}`, label: `Go to Day ${nextDay.dayNumber}` } : { href: "/student/practice", label: "Back to Practice" };
}

export const moduleHref = (m: Pick<SsbModuleSummary, "href" | "dayId" | "id">) => m.href ?? `/student/practice/${m.dayId}/${m.id}`;

/** The small label above a part on the day page, built only from what the module really is. */
export function kindLabel(m: SsbModuleSummary, progress: BankProgress | undefined): string {
  const detail = getModuleDetail(m.dayId, m.id);
  if (m.kind === "reading") {
    const sections = detail?.reading ? 1 + (detail.reading.articles?.length ?? 0) : 0;
    return sections > 1 ? `Read · ${inWords(sections)} short sections` : "Read";
  }
  if (m.kind === "info") return m.durationLabel ? `Guide · ${m.durationLabel}` : "Guide";
  if (m.kind === "checklist") return "Self-assessment";
  if (m.kind === "summary") return "Your progress";
  if (m.kind === "bank" && m.bank) {
    const noun = m.bank.itemKind === "mcq" ? "question" : (ITEM_NOUN[m.bank.slug] ?? "question");
    if (m.bank.mode === "practice") return "Self-paced practice";
    const timing = detail?.carouselTiming;
    if (timing?.stimulusSeconds) return `Picture test · ${timing.stimulusSeconds} s to view, ${Math.round(timing.responseSeconds / 60)} min to write`;
    return progress && progress.total > 0 ? `Timed test · ${plural(progress.total, noun)}` : "Timed test";
  }
  return "Practice";
}

/** The button on a part's row. */
export function actionLabel(m: SsbModuleSummary, progress: BankProgress | undefined): string {
  if (m.kind === "reading" || m.kind === "info") return "Read";
  if (m.kind === "summary") return "Open";
  if (m.kind === "bank" && m.bank?.mode === "test") return "Start test";
  if (m.kind === "bank" && progress && progress.total > 0) {
    if (progress.done >= progress.total) return "Review";
    if (progress.done > 0) return "Continue";
  }
  return "Start";
}

/** A bank's item noun, singular ("question", "word"). */
export function itemNoun(m: Pick<SsbModuleSummary, "bank">): string {
  if (!m.bank || m.bank.itemKind === "mcq") return "question";
  return ITEM_NOUN[m.bank.slug] ?? "question";
}
