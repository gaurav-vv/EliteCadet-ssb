import Link from "next/link";
import { ArrowRight, Brain, Check, MessageSquare, Mic, Trophy, Users } from "lucide-react";
import { DonutChart } from "@/components/charts/donut-chart";
import { ProgressRing } from "@/components/charts/progress-ring";
import { ActivityGrid, CalendarLeaf, WeekDots } from "@/components/charts/small-visuals";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DifficultyTag, ProblemStatusIcon } from "@/components/problems/problem-badges";
import { RetryLink } from "@/components/student/retry-link";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { contestStep, istDateTime, ordinal, until, type ContestStep } from "@/lib/contests/format";
import { dayState, days, isSolved, nextToTry, percent, type DayState } from "@/lib/practice/centre";
import { SSB_DAYS } from "@/lib/practice/journey";
import { dailyProblem, DIFFICULTIES, tagLabel } from "@/lib/problems/catalog";
import type { JourneyProgress } from "@/lib/server/practice/journey-progress";
import { dayMonth, shortDay } from "@/lib/student/home-format";
import type { ContestSummary } from "@/types/contests";
import type { ProblemStats, ProblemSummary } from "@/types/problems";

// The practice centre (T120, redesigned in the Field Manual look, T123, owner-approved 2026-12-24):
// "what do I practise now?" first, then the five SSB days, timed tests, the problem set, and the
// mentor's assessments and the diagnostic. No data access here: the page loads everything and
// passes it in, so every state (new student, half-way, all done, a failed load) renders the same way.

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
  /** Mentor assessments still open; undefined when they couldn't load. */
  assessments?: { count: number; nextDueAt: string | null };
  /** The starting-point diagnostic; undefined when it couldn't load. */
  diagnostic?: { takenAt: string | null; nextAllowedAt: string | null };
  nowMs: number;
}

const TIMED = [
  { href: "/student/practice/psychology", title: "Psychology tests", note: "TAT, WAT, SRT and Self Description, timed like the real thing.", meta: "4 tests · Day 2", Icon: Brain },
  { href: "/student/practice/interview/ai", title: "AI interview", note: "An interviewer that asks follow-up questions based on your answers.", meta: "Day 4", Icon: MessageSquare },
  { href: "/student/practice/lecturette", title: "Lecturette", note: "Pick a topic, prepare, then speak for three minutes.", meta: "3 minutes · Day 3", Icon: Mic },
  { href: "/student/practice/gto", title: "GTO preparation", note: "Group Planning, a group discussion with simulated participants, and what needs outdoor practice.", meta: "Days 3–4", Icon: Users },
];

const PROBLEMS = "/student/practice/problems";
const panel = "flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8";
const sideCard = "flex flex-col gap-4 rounded-panel border border-hairline bg-white p-5 sm:p-6";
const link = "inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-brand-accent no-underline hover:underline";
const outline = "border-brand-accent bg-white text-brand-accent hover:bg-(--tint-selected) hover:text-brand-accent";

export function PracticeCentre(d: PracticeCentreData) {
  return (
    <div className="field-manual flex flex-col gap-6 pb-10 sm:gap-8">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Step 2 · Practise</p>
        <h1 className="text-[30px] leading-tight font-bold text-ink sm:text-[40px]">Practice</h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Everything you answer is saved. Carry on where you stopped, or open any of the five days.</p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <UpNextSection {...d} />
        <YourPractice {...d} />
      </div>
      <JourneySection journey={d.journey} />
      <TimedSection />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <ProblemSection problems={d.problems} problemsError={d.problemsError} stats={d.stats} today={d.today} />
        <div className="flex flex-col gap-6">
          <SolvedByLevel problems={d.problems} stats={d.stats} />
          <MentorAndDiagnostic assessments={d.assessments} diagnostic={d.diagnostic} nowMs={d.nowMs} />
        </div>
      </div>
      <p className="text-[12px] text-ink-secondary">EliteCadet practice questions, written to the OIR format. Not official SSB items.</p>
    </div>
  );
}

// ---- 1. Up next ----------------------------------------------------------------------------

/** A contest the student can start or is in the middle of: it takes the "do this first" card. */
const isLive = (c: ContestSummary | null | undefined): c is ContestSummary => {
  const step = contestStep(c ?? null);
  return step === "start" || step === "resume";
};

function UpNextSection({ journey, journeyError, contest, nowMs }: PracticeCentreData) {
  const live = isLive(contest) ? contest : null;
  return (
    <section aria-labelledby="up-next-title" className={panel}>
      <div className="flex flex-col gap-1.5">
        <p className="label-muted">Up next</p>
        <h2 id="up-next-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          Carry on
        </h2>
      </div>
      {live && <LiveContestCard c={live} nowMs={nowMs} />}
      {!journey ? <RetryErrorState message={journeyError ?? "We couldn't load your progress. Please try again."} /> : <UpNextCard journey={journey} quiet={live !== null} />}
      {contest && !live && <ContestRow c={contest} nowMs={nowMs} />}
    </section>
  );
}

function UpNextCard({ journey, quiet }: { journey: JourneyProgress; quiet: boolean }) {
  const m = journey.mission;
  if (m === null) {
    return (
      <div className="flex flex-col gap-1.5 rounded-card bg-surface-base px-5 py-4">
        <p className="text-[16px] font-semibold text-ink">Practice questions are on their way</p>
        <p className="text-[14px] text-ink-secondary">Your academy hasn&apos;t published any practice questions yet. Try the timed tests or the problem set below.</p>
      </div>
    );
  }
  if (m === "all-done") {
    return (
      <div className="flex flex-col gap-1.5 rounded-card bg-surface-base px-5 py-4">
        <p className="text-[16px] font-semibold text-ink">Every practice question is answered</p>
        <p className="text-[14px] text-ink-secondary">Keep sharp with the timed tests and today&apos;s problem, or open any day to improve your answers.</p>
      </div>
    );
  }
  const pct = percent(m.done, m.total);
  const dayTitle = SSB_DAYS.find((x) => x.dayNumber === m.dayNumber)?.title ?? "SSB";
  const started = m.done > 0;
  const text = (
    <>
      <p className={quiet ? "label-muted" : "label-warm"}>
        {quiet ? "Up next" : "1 · Do this first"} · Day {m.dayNumber}
        {started ? ` · ${dayTitle}` : ""}
      </p>
      <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[24px]">{m.title}</p>
      <p className="text-[15px] leading-relaxed text-ink-secondary">
        {started ? `You stopped at question ${m.done + 1}. Your ${m.done} ${m.done === 1 ? "answer is" : "answers are"} saved.` : `Day ${m.dayNumber} · ${dayTitle}. Go at your own pace; there's no timer. Every answer is saved.`}
      </p>
      <Button asChild size="primary" variant={quiet ? "outline" : "default"} className={`mt-1 w-full no-underline sm:w-fit ${quiet ? outline : ""}`}>
        <Link href={m.href}>
          {started ? `Continue at question ${m.done + 1}` : "Start"}
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </Button>
    </>
  );
  const ring = started ? (
    <ProgressRing pct={pct} size={quiet ? 88 : 112} stroke={quiet ? 10 : 12} tone={quiet ? "green" : "warm"} label={`${m.title}: ${m.done} of ${m.total} done`}>
      <span className="flex flex-col items-center leading-tight">
        <span className="text-[22px]">{m.done}</span>
        <span className="text-[11px] font-semibold text-ink-secondary">of {m.total}</span>
      </span>
    </ProgressRing>
  ) : null;
  if (quiet) {
    return (
      <div className="flex flex-col gap-4 rounded-card border border-hairline p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
        {ring}
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">{text}</div>
      </div>
    );
  }
  return (
    <div className="do-first flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-7">
      {ring ?? (
        <StepCircle tone="first" size="lg">
          1
        </StepCircle>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">{text}</div>
    </div>
  );
}

function YourPractice({ journey, streak, stats, problems, today }: PracticeCentreData) {
  const solved = stats ? stats.solved.easy + stats.solved.medium + stats.solved.hard : null;
  const pct = journey ? percent(journey.overall.done, journey.overall.total) : null;
  return (
    <section aria-labelledby="your-practice-title" className={sideCard}>
      <h2 id="your-practice-title" className="label-muted">
        Your practice
      </h2>
      {journey && pct !== null ? (
        <>
          <div className="flex items-center gap-4">
            <ProgressRing pct={pct} size={104} stroke={12} label={`${pct}% of the five days done`}>
              <span className="text-[22px]">{pct}%</span>
            </ProgressRing>
            <div className="flex flex-col gap-1">
              <p className="text-[15px] font-semibold text-ink">Of the five days done</p>
              <p className="text-[13px] text-ink-secondary">
                {journey.overall.done} of {journey.overall.total} questions answered
              </p>
            </div>
          </div>
          <div className="border-t border-(--rule) pt-4">
            <p className="text-[13px] text-ink-secondary">Answered, by day</p>
            <ol className="mt-3 flex items-end gap-2.5" aria-label="Share of each day answered">
              {journey.days.map((dd) => {
                const p = percent(dd.done, dd.total);
                return (
                  <li key={dd.dayId} className="flex flex-1 flex-col items-center gap-1.5" aria-label={`Day ${dd.dayNumber}: ${dd.total > 0 ? `${p}%` : "guides only"}`}>
                    <span aria-hidden="true" className="flex h-24 w-full max-w-[34px] items-end overflow-hidden rounded-[5px] bg-(--rule)">
                      <i className="block w-full bg-brand-accent" style={{ height: `${p}%` }} />
                    </span>
                    <span aria-hidden="true" className="label-muted text-[10px]!">
                      D{dd.dayNumber}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        </>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-secondary">
          Couldn&apos;t load your progress. <RetryLink />
        </p>
      )}
      <div className="flex flex-col gap-3 border-t border-(--rule) pt-4">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-[15px] text-ink-secondary">Practice streak</span>
          {streak === null ? (
            <span className="flex flex-wrap items-center justify-end gap-x-2 text-[13px] text-ink-secondary">
              — Couldn&apos;t load. <RetryLink />
            </span>
          ) : (
            <span className="font-[family-name:var(--font-serif)] text-[22px] font-bold text-ink">{streak === 0 ? "—" : days(streak)}</span>
          )}
        </div>
        {streak !== null && (streak > 0 ? <WeekDots streak={streak} today={today} /> : <p className="text-[13px] text-ink-secondary">Answer one question today to start a streak.</p>)}
        {streak !== null && streak > 0 && <p className="text-[13px] text-ink-secondary">Practise today to keep your streak going.</p>}
      </div>
      <div className="flex items-baseline justify-between gap-4 border-t border-(--rule) pt-4">
        <span className="text-[15px] text-ink-secondary">Problems solved</span>
        {solved === null ? (
          <span className="flex flex-wrap items-center justify-end gap-x-2 text-[13px] text-ink-secondary">
            — Couldn&apos;t load. <RetryLink />
          </span>
        ) : (
          <span className="font-[family-name:var(--font-serif)] text-[22px] font-bold whitespace-nowrap text-ink">
            {solved}
            {problems ? ` of ${problems.length}` : ""}
          </span>
        )}
      </div>
    </section>
  );
}

// ---- 2. The five days ----------------------------------------------------------------------

function DayRing({ n, state, pct }: { n: number; state: DayState; pct: number }) {
  if (state === "done") {
    return (
      <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-full bg-brand-accent text-white md:size-[72px]">
        <Check size={24} strokeWidth={3} />
      </span>
    );
  }
  return (
    <>
      <span className="md:hidden">
        <ProgressRing pct={pct} size={56} stroke={6} label={`Day ${n}: ${pct}% done`}>
          <span className="text-[17px]">{n}</span>
        </ProgressRing>
      </span>
      <span className="hidden md:block">
        <ProgressRing pct={pct} size={72} stroke={8} label={`Day ${n}: ${pct}% done`}>
          <span className="text-[20px]">{n}</span>
        </ProgressRing>
      </span>
    </>
  );
}

const DAY_BUTTON: Record<DayState, string> = { done: "Review", next: "Continue", "in-progress": "Continue", "not-started": "Start", guides: "Open" };

function JourneySection({ journey }: { journey?: JourneyProgress }) {
  return (
    <section aria-labelledby="journey-title" className={panel}>
      <div className="flex max-w-2xl flex-col gap-1.5">
        <p className="eyebrow">The five SSB days</p>
        <h2 id="journey-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          Your journey, day by day
        </h2>
        <p className="text-[15px] text-ink-secondary">Each ring fills as you answer. Go in order, or jump to any day.</p>
      </div>
      <ol className="flex flex-col">
        {SSB_DAYS.map((day) => {
          const p = journey?.days.find((x) => x.dayId === day.id);
          const state = p && journey ? dayState(p, journey.mission) : "guides";
          const here = state === "next" || (state === "in-progress" && journey?.mission && journey.mission !== "all-done" && journey.mission.dayNumber === day.dayNumber);
          const word = state === "done" ? "All done" : state === "next" ? "You're here" : state === "in-progress" ? "In progress" : state === "not-started" ? "Not started" : "Guides and tasks";
          const count = p && p.total > 0 ? `${p.done} of ${p.total} questions` : "Read the guide";
          return (
            <li key={day.id} className="border-b border-(--rule) last:border-b-0">
              <div className="grid grid-cols-[56px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-4 md:grid-cols-[72px_minmax(0,1fr)_190px_120px] md:gap-x-5 md:py-5">
                <DayRing n={day.dayNumber} state={state} pct={p && p.total > 0 ? percent(p.done, p.total) : 0} />
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className={here ? "label-muted text-brand-accent!" : "label-muted"}>
                    Day {day.dayNumber}
                    {here ? " · You're here" : ""}
                  </span>
                  <span className="text-[17px] font-semibold text-ink">{day.title}</span>
                  <span className="text-[14px] leading-snug text-ink-secondary max-md:hidden">{day.description}</span>
                  <span className="text-[13px] text-ink-secondary md:hidden">{p && p.total > 0 ? count : word}</span>
                </div>
                <div className="flex flex-col gap-0.5 max-md:hidden">
                  <span className="font-[family-name:var(--font-serif)] text-[22px] font-bold text-ink">{p && p.total > 0 ? `${percent(p.done, p.total)}%` : "—"}</span>
                  <span className="text-[13px] text-ink-secondary">{p && p.total > 0 ? (state === "done" ? "All done" : count) : "Guides and tasks"}</span>
                </div>
                <Button asChild size="primary" variant="outline" className={`w-fit justify-self-end no-underline max-md:min-h-10 max-md:px-3.5 max-md:text-[14px] ${outline}`}>
                  <Link href={`/student/practice/${day.id}`} aria-label={`${DAY_BUTTON[state]} Day ${day.dayNumber}: ${day.title}`}>
                    {DAY_BUTTON[state]}
                  </Link>
                </Button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

// ---- 3. Timed tests ------------------------------------------------------------------------

function TimedSection() {
  return (
    <section aria-labelledby="timed-title" className={panel}>
      <div className="flex max-w-2xl flex-col gap-1.5">
        <p className="label-muted">Against the clock</p>
        <h2 id="timed-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          Timed practice
        </h2>
        <p className="text-[15px] text-ink-secondary">Like the real tests, with AI feedback on how you did.</p>
      </div>
      <ul className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {TIMED.map(({ href, title, note, meta, Icon }) => (
          <li key={href} className="min-w-0">
            <Link href={href} className="practice-tile flex h-full flex-col items-start gap-3 rounded-card border border-hairline bg-white p-5 no-underline">
              <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-surface-base text-brand-accent">
                <Icon aria-hidden="true" size={20} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[16px] font-semibold text-ink">{title}</span>
                <span className="text-[14px] leading-snug text-ink-secondary">{note}</span>
                <span className="label-muted mt-auto pt-1">{meta}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- 4. Problem set ------------------------------------------------------------------------

function ProblemSection({ problems, problemsError, stats, today }: Pick<PracticeCentreData, "problems" | "problemsError" | "stats" | "today">) {
  const daily = problems ? dailyProblem(problems, today) : null;
  const dailySolved = isSolved(daily?.status);
  const nextUp = problems ? nextToTry(problems, daily?.key) : [];
  return (
    <section aria-labelledby="problems-title" className={panel}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex max-w-xl flex-col gap-1.5">
          <p className="eyebrow">Compete</p>
          <h2 id="problems-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
            Problem set
          </h2>
          <p className="text-[15px] text-ink-secondary">Original OIR questions, one at a time, with worked solutions.</p>
        </div>
        <Link href={`${PROBLEMS}/leaderboard`} className={link}>
          <Trophy aria-hidden="true" size={16} /> Leaderboard
        </Link>
      </div>
      {!problems ? (
        <div className="flex flex-col gap-2 rounded-card bg-surface-base px-5 py-4">
          <p className="text-[14px] text-ink">{problemsError ?? "We couldn't load the problem set."}</p>
          <Link href={PROBLEMS} className={link}>
            Open the problem set
          </Link>
        </div>
      ) : (
        <>
          {daily ? (
            <div className="flex flex-col gap-3 rounded-card border border-hairline p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="label-muted">Today&apos;s problem</span>
                {dailySolved ? <span className="state-tag" data-state="strong">Solved</span> : <DifficultyTag difficulty={daily.difficulty} />}
              </div>
              <p className="line-clamp-3 text-[17px] leading-relaxed font-medium text-ink">
                <span className="text-ink-secondary">{daily.number}.</span> {daily.prompt}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {daily.tags.map((t) => (
                  <span key={t} className="rounded-control bg-surface-base px-2.5 py-0.5 text-[12px] text-ink-secondary">
                    {tagLabel(t)}
                  </span>
                ))}
              </div>
              <Button asChild size="primary" variant="outline" className={`mt-1 w-full no-underline sm:w-fit ${outline}`}>
                <Link href={`${PROBLEMS}/${daily.key}`}>
                  {dailySolved ? "Review it" : "Solve it"} <ArrowRight aria-hidden="true" size={15} />
                </Link>
              </Button>
            </div>
          ) : (
            <p className="rounded-card bg-surface-base px-5 py-4 text-[14px] text-ink-secondary">Problems appear here once they&apos;re published.</p>
          )}
          {nextUp.length > 0 && (
            <div className="flex flex-col gap-1">
              <p className="label-muted">Next to try</p>
              <ul className="flex flex-col">
                {nextUp.map((p) => (
                  <li key={p.key} className="border-b border-(--rule) last:border-b-0">
                    <Link href={`${PROBLEMS}/${p.key}`} className="flex min-h-14 items-center gap-3.5 py-3 no-underline">
                      <ProblemStatusIcon status={p.status} />
                      <span className="min-w-0 flex-1 truncate text-[15px] text-ink">
                        {p.number}. {p.prompt}
                      </span>
                      <span className="shrink-0">
                        <DifficultyTag difficulty={p.difficulty} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {stats && (
            <div className="flex flex-col gap-3">
              <p className="label-muted">Your activity · last 5 weeks</p>
              <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
                <ActivityGrid days={stats.days} today={today} />
                <p className="text-[13px] leading-relaxed text-ink-secondary">
                  A square is a day you answered
                  <br />a problem. Darker means more.
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

const LEVEL_COLOUR = { easy: "#167a35", medium: "#e0a02a", hard: "#a02828" } as const;

function SolvedByLevel({ problems, stats }: { problems?: ProblemSummary[]; stats?: ProblemStats }) {
  const solvedAll = stats ? DIFFICULTIES.reduce((n, l) => n + stats.solved[l], 0) : 0;
  const totalAll = stats ? DIFFICULTIES.reduce((n, l) => n + stats.total[l], 0) : 0;
  return (
    <section aria-labelledby="level-title" className={sideCard}>
      <h2 id="level-title" className="label-muted">
        Solved by level
      </h2>
      {stats ? (
        <div className="flex items-center gap-5">
          <DonutChart
            size={132}
            stroke={16}
            parts={DIFFICULTIES.map((lvl) => ({ value: totalAll > 0 ? stats.solved[lvl] / totalAll : 0, color: LEVEL_COLOUR[lvl] }))}
            label={`${solvedAll} of ${totalAll} problems solved`}
          >
            <span className="font-[family-name:var(--font-serif)] text-[24px] leading-none font-bold text-ink">{solvedAll}</span>
            <span className="text-[11px] text-ink-secondary">of {totalAll}</span>
          </DonutChart>
          <ul className="flex flex-1 flex-col gap-3">
            {DIFFICULTIES.map((lvl) => (
              <li key={lvl} className="flex items-center justify-between gap-3">
                <DifficultyTag difficulty={lvl} />
                <span className="text-[14px] font-semibold text-ink">
                  {stats.solved[lvl]} of {stats.total[lvl]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-secondary">
          We couldn&apos;t load your stats. <RetryLink />
        </p>
      )}
      <Link href={PROBLEMS} className={link}>
        {problems ? `Browse all ${problems.length} problems` : "Browse the problems"} <ArrowRight aria-hidden="true" size={15} />
      </Link>
    </section>
  );
}

// ---- Assessments and the diagnostic (they live under Practice) --------------------------------

function MentorAndDiagnostic({ assessments, diagnostic, nowMs }: Pick<PracticeCentreData, "assessments" | "diagnostic" | "nowMs">) {
  return (
    <section aria-label="Assessments and diagnostic" className="rounded-panel border border-hairline bg-white px-5 py-1 sm:px-6">
      <div className="flex flex-col">
        <div className="flex flex-col gap-1 border-b border-(--rule) py-5">
          <p className="label-muted">From your mentor</p>
          <h2 className="text-[16px] font-semibold text-ink">Assessments</h2>
          {!assessments ? (
            <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-secondary">
              Couldn&apos;t load. <RetryLink />
            </p>
          ) : (
            <p className="text-[14px] text-ink-secondary">
              {assessments.count === 0 ? "Nothing open. Your mentor's tasks appear here." : `${assessments.count} open${assessments.nextDueAt ? ` · next due ${shortDay(assessments.nextDueAt)}` : ""}`}
            </p>
          )}
          <Link href="/student/assessments" className={link}>
            Open assessments <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </div>
        <div className="flex flex-col gap-1 py-5">
          <p className="label-muted">Your starting point</p>
          <h2 className="text-[16px] font-semibold text-ink">Diagnostic</h2>
          {!diagnostic ? (
            <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-secondary">
              Couldn&apos;t load. <RetryLink />
            </p>
          ) : (
            <p className="text-[14px] text-ink-secondary">
              {diagnostic.takenAt === null
                ? "Not taken yet. About 15 minutes."
                : `Taken ${dayMonth(diagnostic.takenAt)}. ${diagnostic.nextAllowedAt && Date.parse(diagnostic.nextAllowedAt) > nowMs ? `Retake opens ${dayMonth(diagnostic.nextAllowedAt)}.` : "You can retake it now."}`}
            </p>
          )}
          <Link href="/student/diagnostic" className={link}>
            {diagnostic && diagnostic.takenAt === null ? "Start the diagnostic" : "See your results"} <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}

// ---- Weekly contest (T121) -------------------------------------------------------------------

const CONTEST_LINE: Record<ContestStep, (c: ContestSummary, nowMs: number) => string> = {
  none: () => "",
  wait: (c, now) => `Opens ${until(c.startsAt, now)} · ${istDateTime(c.startsAt)} IST · ${c.questionCount} questions, ${Math.round(c.durationSeconds / 60)} minutes`,
  start: (c, now) => `Open now · closes ${until(c.endsAt, now)}`,
  resume: (c) => `In progress · ${c.entry?.answered ?? 0} of ${c.questionCount} answered`,
  "await-results": (c) => `You scored ${c.entry?.score ?? 0}/${c.questionCount}${c.entry?.rank ? ` · ${ordinal(c.entry.rank)} so far` : ""}`,
  review: (c) => `Closed · you scored ${c.entry?.score ?? 0}/${c.questionCount}${c.entry?.rank ? `, ${ordinal(c.entry.rank)}` : ""}`,
  missed: () => "Closed · review the questions and solutions",
};

function ContestRow({ c, nowMs }: { c: ContestSummary; nowMs: number }) {
  const step = contestStep(c);
  return (
    <div className="flex flex-col gap-3 border-t border-(--rule) px-1 pt-5 sm:flex-row sm:items-center sm:gap-4 sm:px-2">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        <CalendarLeaf iso={c.state === "upcoming" ? c.startsAt : c.endsAt} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[16px] font-semibold text-ink">Weekly contest #{c.number}</span>
          <span className="text-[14px] text-ink-secondary">{CONTEST_LINE[step](c, nowMs)}</span>
        </span>
      </div>
      <Button asChild size="primary" variant="outline" className={`w-fit shrink-0 no-underline ${outline}`}>
        <Link href="/student/practice/contests">{step === "review" || step === "missed" || step === "await-results" ? "See results" : "See details"}</Link>
      </Button>
    </div>
  );
}

/** The live contest: the one warm "do this first" card while it can be started or resumed. */
function LiveContestCard({ c, nowMs }: { c: ContestSummary; nowMs: number }) {
  const resume = contestStep(c) === "resume";
  const minutes = Math.round(c.durationSeconds / 60);
  return (
    <div className="do-first flex gap-4 p-5 sm:gap-5 sm:p-7">
      <StepCircle tone="first" size="lg">
        1
      </StepCircle>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5">
        <p className="label-warm">{resume ? "In progress · Finish this first" : "Open now · Start here"}</p>
        <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[24px]">Weekly contest #{c.number}</p>
        <p className="text-[15px] leading-relaxed text-ink-secondary">
          {resume
            ? `Your timer is running. You've answered ${c.entry?.answered ?? 0} of ${c.questionCount}, and your answers are saved.`
            : `${c.questionCount} OIR questions in ${minutes} minutes, once a week. Closes ${until(c.endsAt, nowMs)}.`}
        </p>
        <Button asChild size="primary" className="mt-1 w-full no-underline sm:w-fit">
          <Link href={resume ? `/student/practice/contests/${c.id}` : "/student/practice/contests"}>
            {resume ? "Resume the contest" : "Go to the contest"}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </Button>
      </div>
    </div>
  );
}
