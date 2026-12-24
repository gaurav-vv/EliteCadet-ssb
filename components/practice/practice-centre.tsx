import Link from "next/link";
import { ArrowRight, Brain, Check, Flame, MessageSquare, Mic, Trophy, Users } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { PracticeProblemTable } from "@/components/practice/practice-problem-table";
import { ProgressRule } from "@/components/practice/progress-rule";
import { RetryLink } from "@/components/student/retry-link";
import { Button } from "@/components/ui/button";
import { contestStep, istDateTime, ordinal, until, type ContestStep } from "@/lib/contests/format";
import { DAY_STATE_LABEL, dayState, isSolved, percent, type DayState } from "@/lib/practice/centre";
import { SSB_DAYS } from "@/lib/practice/journey";
import { dailyProblem } from "@/lib/problems/catalog";
import type { JourneyProgress } from "@/lib/server/practice/journey-progress";
import type { ContestSummary } from "@/types/contests";
import type { ProblemStats, ProblemSummary } from "@/types/problems";
import { cn } from "cn";

// The practice centre (T120, Field Manual layout T123): one page that answers "what do I
// practise now?" first (Up next and this week's contest, side by side), then the five SSB days,
// timed tests and the problem set. No data access here — the page loads everything and passes
// it in, so every state (new student, half-way, all done, a failed load) renders the same way.

export interface PracticeCentreData {
  journey?: JourneyProgress;
  journeyError?: string;
  /** Practice streak in days; null when it couldn't be loaded. */
  streak: number | null;
  problems?: ProblemSummary[];
  problemsError?: string;
  stats?: ProblemStats;
  today: string;
  /** This week's contest; null when there is none, undefined when it couldn't load. */
  contest?: ContestSummary | null;
  nowMs: number;
}

const TIMED = [
  { href: "/student/practice/psychology", title: "Psychology tests", note: "TAT, WAT, SRT and Self Description, timed like the real thing.", meta: "4 tests · Day 2", Icon: Brain },
  { href: "/student/practice/interview/ai", title: "AI interview", note: "An interviewer that asks follow-up questions based on your answers.", meta: "Day 4", Icon: MessageSquare },
  { href: "/student/practice/lecturette", title: "Lecturette", note: "Pick a topic, prepare, then speak for three minutes.", meta: "3 minutes · Day 3", Icon: Mic },
  { href: "/student/practice/gto", title: "GTO preparation", note: "Group Planning, a group discussion with simulated participants, and what needs outdoor practice.", meta: "Days 3–4", Icon: Users },
];

/** What each SSB day holds, in short (from the day's tasks in lib/practice/journey.ts). */
const DAY_TASKS: Record<string, string> = {
  "day-1": "OIR, PPDT",
  "day-2": "TAT, WAT, SRT, SD",
  "day-3": "GD, Group Planning, Lecturette",
  "day-4": "Command Task, Interview",
  "day-5": "Conference questions",
};

const PROBLEMS = "/student/practice/problems";
const CONTESTS = "/student/practice/contests";

export function PracticeCentre(d: PracticeCentreData) {
  return (
    <div className="flex flex-col gap-8 pb-10">
      <Header streak={d.streak} />
      <UpNext {...d} />
      <JourneySection journey={d.journey} />
      <TimedSection />
      <ProblemSection problems={d.problems} problemsError={d.problemsError} stats={d.stats} today={d.today} />
    </div>
  );
}

// ---- Header ------------------------------------------------------------------------------------

function Header({ streak }: { streak: number | null }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-6">
      <div className="flex max-w-[720px] flex-col gap-2.5">
        <p className="eyebrow">Step 2 · Practise</p>
        <h1 className="text-[28px] leading-tight font-bold text-ink sm:text-[40px]">Practice centre</h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Prepare for all five SSB days in one place. Everything you answer is saved.</p>
      </div>
      <Streak streak={streak} />
    </header>
  );
}

function Streak({ streak }: { streak: number | null }) {
  if (streak === null) {
    return (
      <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-ink-secondary">
        <span>Practice streak:</span>
        <span>Couldn&apos;t load.</span> <RetryLink />
      </p>
    );
  }
  if (streak === 0) return <p className="text-[14px] text-ink-secondary">Answer one question today to start a streak.</p>;
  return (
    <p className="inline-flex min-h-10 w-fit items-center gap-2 rounded-control border border-hairline bg-white px-3.5 text-[14px] font-semibold text-ink">
      <Flame aria-hidden="true" size={16} className="text-brand-accent" />
      {streak}-day streak
    </p>
  );
}

// ---- Up next and this week's contest -----------------------------------------------------------

/** A contest the student can start or is in the middle of: it takes the one warm highlight (audit item 14). */
const isLive = (c: ContestSummary | null | undefined): c is ContestSummary => {
  const step = contestStep(c ?? null);
  return step === "start" || step === "resume";
};

function UpNext({ journey, journeyError, contest, nowMs }: PracticeCentreData) {
  const live = isLive(contest);
  const contestCard = contest ? <ContestCard c={contest} nowMs={nowMs} /> : null;
  if (!journey) {
    return (
      <div className="flex flex-col gap-4">
        <RetryErrorState message={journeyError ?? "We couldn't load your progress. Please try again."} />
        {contestCard}
      </div>
    );
  }
  return (
    <div className={cn("grid gap-4 sm:gap-6", contestCard && "lg:grid-cols-2")}>
      <UpNextCard journey={journey} quiet={live} />
      {contestCard}
    </div>
  );
}

const CARD = "flex flex-col gap-3 rounded-panel border px-4 py-5 sm:p-7";

function UpNextCard({ journey, quiet = false }: { journey: JourneyProgress; quiet?: boolean }) {
  const m = journey.mission;
  if (m === null) {
    return (
      <section aria-labelledby="practice-upnext" className={cn(CARD, "border-hairline bg-white")}>
        <p className="label-muted">Up next</p>
        <h2 id="practice-upnext" className="text-[21px] font-bold text-ink sm:text-[24px]">
          Practice questions are on their way
        </h2>
        <p className="text-[15px] text-ink-secondary">Your academy hasn&apos;t published any practice questions yet. Try the timed tests or the problem set below.</p>
      </section>
    );
  }
  if (m === "all-done") {
    return (
      <section aria-labelledby="practice-upnext" className={cn(CARD, "border-hairline bg-white")}>
        <p className="label-muted flex items-center gap-2">
          <Check aria-hidden="true" size={14} className="text-brand-accent" /> All done
        </p>
        <h2 id="practice-upnext" className="text-[21px] font-bold text-ink sm:text-[24px]">
          Every practice question is answered
        </h2>
        <p className="text-[15px] text-ink-secondary">Keep sharp with the timed tests and today&apos;s problem, or revisit any day to improve your answers.</p>
      </section>
    );
  }
  const pct = percent(m.done, m.total);
  const dayTitle = SSB_DAYS.find((x) => x.dayNumber === m.dayNumber)?.title ?? "SSB";
  return (
    <section aria-labelledby="practice-upnext" className={cn(CARD, quiet ? "border-hairline bg-white" : "do-first")}>
      {quiet ? (
        <p className="label-muted">
          Up next · Day {m.dayNumber} {dayTitle}
        </p>
      ) : (
        <p className="eyebrow" data-tone="warm">Up next · Start here</p>
      )}
      <h2 id="practice-upnext" className="text-[21px] font-bold text-ink sm:text-[24px]">
        {m.title}
      </h2>
      <p className="text-[15px] text-ink-secondary">
        {quiet ? "" : `Day ${m.dayNumber} — ${dayTitle}. `}
        {m.done > 0 ? "Pick up where you stopped." : "Go at your own pace; there's no timer."}
      </p>
      <div className="flex items-center gap-3">
        <ProgressRule value={pct} label={`${m.title}: ${m.done} of ${m.total} done`} className="max-w-[320px] flex-1" />
        <span className="shrink-0 text-[14px] text-ink tabular-nums">
          {m.done} of {m.total}
        </span>
      </div>
      <Button asChild size="primary" variant={quiet ? "outline" : "default"} className="mt-1 w-full no-underline sm:w-fit">
        <Link href={m.href}>
          {m.done > 0 ? "Continue" : "Start"}
          {!quiet && <ArrowRight aria-hidden="true" size={16} />}
        </Link>
      </Button>
    </section>
  );
}

const CONTEST_LINE: Record<ContestStep, (c: ContestSummary, nowMs: number) => string> = {
  none: () => "",
  wait: (c, now) => `Opens ${until(c.startsAt, now)}, ${istDateTime(c.startsAt)} IST. ${c.questionCount} OIR questions in ${Math.round(c.durationSeconds / 60)} minutes.`,
  start: (c, now) => `${c.questionCount} OIR questions in ${Math.round(c.durationSeconds / 60)} minutes, once a week. Closes ${until(c.endsAt, now)}.`,
  resume: (c) => `Your timer is running. You've answered ${c.entry?.answered ?? 0} of ${c.questionCount}, and your answers are saved.`,
  "await-results": (c) => `You scored ${c.entry?.score ?? 0} of ${c.questionCount}${c.entry?.rank ? ` · ${ordinal(c.entry.rank)} so far` : ""}. Answers open when it closes.`,
  review: (c) => `Closed · you scored ${c.entry?.score ?? 0} of ${c.questionCount}${c.entry?.rank ? `, ${ordinal(c.entry.rank)}` : ""}.`,
  missed: () => "Closed · review the questions and worked solutions.",
};

const CONTEST_LABEL: Record<ContestStep, string> = {
  none: "",
  wait: "Weekly contest · Opens soon",
  start: "Open now · Start here",
  resume: "In progress · Finish this first",
  "await-results": "Weekly contest · Finished",
  review: "Weekly contest · Closed",
  missed: "Weekly contest · Closed",
};

/** This week's contest. While it can be started or resumed it is the screen's one warm card and filled button. */
function ContestCard({ c, nowMs }: { c: ContestSummary; nowMs: number }) {
  const step = contestStep(c);
  const live = step === "start" || step === "resume";
  const href = step === "resume" ? `${CONTESTS}/${c.id}` : CONTESTS;
  return (
    <section aria-labelledby="practice-contest" className={cn(CARD, live ? "do-first" : "border-hairline bg-white")}>
      <p className="eyebrow flex items-center gap-2" data-tone={live ? "warm" : "muted"}>
        <Trophy aria-hidden="true" size={14} />
        {CONTEST_LABEL[step]}
      </p>
      <h2 id="practice-contest" className="text-[21px] font-bold text-ink sm:text-[24px]">
        Weekly contest #{c.number}
      </h2>
      <p className="text-[15px] leading-relaxed text-ink-secondary">{CONTEST_LINE[step](c, nowMs)}</p>
      <Button asChild size="primary" variant={live ? "default" : "outline"} className="mt-1 w-full no-underline sm:w-fit">
        <Link href={href}>
          {step === "resume" ? "Resume the contest" : live ? "Go to the contest" : "See the contest"}
          {live && <ArrowRight aria-hidden="true" size={16} />}
        </Link>
      </Button>
    </section>
  );
}

// ---- The five days -----------------------------------------------------------------------------

function JourneySection({ journey }: { journey?: JourneyProgress }) {
  return (
    <section aria-labelledby="practice-days" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <p className="label-muted max-sm:hidden">The five SSB days</p>
        <h2 id="practice-days" className="text-[20px] font-bold text-ink sm:text-[24px]">
          Practise by day
        </h2>
        <p className="text-[15px] text-ink-secondary max-sm:hidden">Each day of the SSB, with what happens and practice for every task. Go in order, or jump to any day.</p>
      </div>
      <ol className="flex flex-col rounded-panel border border-hairline bg-white sm:grid sm:grid-cols-2 sm:gap-4 sm:rounded-none sm:border-0 sm:bg-transparent lg:grid-cols-5">
        {SSB_DAYS.map((day) => {
          const p = journey?.days.find((x) => x.dayId === day.id);
          const state = p && journey ? dayState(p, journey.mission) : "guides";
          const pct = p ? percent(p.done, p.total) : 0;
          return (
            <li key={day.id} className="min-w-0 border-(--rule) max-sm:not-first:border-t">
              <Link
                href={`/student/practice/${day.id}`}
                className="practice-tile grid min-h-[68px] grid-cols-[52px_minmax(0,1fr)_auto] items-center gap-x-2 px-3.5 py-2 text-ink no-underline sm:flex sm:h-full sm:min-h-[168px] sm:flex-col sm:items-stretch sm:gap-2 sm:rounded-card sm:border sm:border-hairline sm:bg-white sm:p-5"
              >
                <span className="label-muted">Day {day.dayNumber}</span>
                <span className="flex min-w-0 flex-col gap-0.5 sm:flex-1 sm:gap-2">
                  <span className="text-[16px] leading-snug font-semibold text-ink sm:text-[17px]">{day.title}</span>
                  <span className="text-[13px] text-ink-secondary sm:text-[14px]">{DAY_TASKS[day.id]}</span>
                </span>
                {p && p.total > 0 && <ProgressRule size="sm" value={pct} label={`Day ${day.dayNumber}: ${p.done} of ${p.total} questions answered`} className="max-sm:hidden" />}
                <DayStatus state={state} pct={pct} />
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function DayStatus({ state, pct }: { state: DayState; pct: number }) {
  if (state === "done") {
    return (
      <span className="inline-flex items-center gap-1 text-right text-[13px] font-semibold text-brand-accent sm:text-left">
        <Check aria-hidden="true" size={14} /> {DAY_STATE_LABEL.done}
      </span>
    );
  }
  if (state === "next") return <span className="text-right text-[13px] font-semibold text-ink sm:text-left">{pct > 0 ? `Up next · ${pct}%` : "Up next"}</span>;
  if (state === "in-progress") return <span className="text-right text-[13px] text-ink sm:text-left">{pct}% practised</span>;
  return <span className="text-right text-[13px] text-ink-secondary sm:text-left">{DAY_STATE_LABEL[state]}</span>;
}

// ---- Timed tests -------------------------------------------------------------------------------

function TimedSection() {
  return (
    <section aria-labelledby="practice-timed" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <p className="label-muted max-sm:hidden">Test conditions</p>
        <h2 id="practice-timed" className="text-[20px] font-bold text-ink sm:text-[24px]">
          Timed practice
        </h2>
        <p className="text-[15px] text-ink-secondary">Like the real tests, against the clock, with AI-assisted feedback on how you did.</p>
      </div>
      <ul className="ruled flex flex-col rounded-panel border border-hairline bg-white px-4 sm:px-7">
        {TIMED.map(({ href, title, note, meta, Icon }) => (
          <li key={href}>
            <Link href={href} className="practice-tile group flex min-h-11 items-start gap-4 py-4 no-underline sm:items-center">
              <Icon aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-brand-accent sm:mt-0" />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
                <span className="text-[16px] font-semibold text-ink group-hover:underline sm:w-48 sm:shrink-0">{title}</span>
                <span className="flex-1 text-[14px] text-ink-secondary">{note}</span>
                <span className="label-muted sm:shrink-0">{meta}</span>
              </span>
              <ArrowRight aria-hidden="true" size={16} className="practice-tile-arrow mt-1 shrink-0 text-ink-secondary sm:mt-0" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- Problem set -------------------------------------------------------------------------------

function ProblemSection({ problems, problemsError, stats, today }: Pick<PracticeCentreData, "problems" | "problemsError" | "stats" | "today">) {
  const daily = problems ? dailyProblem(problems, today) : null;
  const total = stats ? stats.total.easy + stats.total.medium + stats.total.hard : (problems?.length ?? 0);
  const solved = stats ? stats.solved.easy + stats.solved.medium + stats.solved.hard : (problems?.filter((p) => isSolved(p.status)).length ?? 0);
  return (
    <section aria-labelledby="practice-problems" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">{problems ? `OIR problem set · ${solved} of ${total} solved` : "OIR problem set"}</p>
          <h2 id="practice-problems" className="text-[20px] font-bold text-ink sm:text-[24px]">
            Problem set
          </h2>
          <p className="text-[15px] text-ink-secondary">Original OIR reasoning questions, one at a time, with worked solutions.</p>
        </div>
        <Link href={`${PROBLEMS}/leaderboard`} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          <Trophy aria-hidden="true" size={15} /> Leaderboard
        </Link>
      </div>
      {!problems ? (
        <div className="flex flex-col gap-1">
          <p className="text-[14px] text-ink">{problemsError ?? "We couldn't load the problem set."}</p>
          <Link href={PROBLEMS} className="inline-flex min-h-11 w-fit items-center text-[14px] font-semibold text-brand-accent hover:underline">
            Open the problem set
          </Link>
        </div>
      ) : problems.length === 0 ? (
        <p className="text-[14px] text-ink-secondary">Problems appear here once they&apos;re published.</p>
      ) : (
        <>
          <PracticeProblemTable problems={problems} dailyKey={daily?.key} />
          <Link href={PROBLEMS} className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] font-semibold text-brand-accent no-underline hover:underline">
            Browse all {problems.length} problems <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </>
      )}
      <p className="text-[12px] text-ink-secondary">EliteCadet practice questions, written to the OIR format — not official SSB items.</p>
    </section>
  );
}
