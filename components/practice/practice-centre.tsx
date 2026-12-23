import Link from "next/link";
import { ArrowRight, Brain, Check, Flame, Mic, PartyPopper, Puzzle, Route, Trophy, Users, MessageSquare } from "lucide-react";
import { ProgressBar } from "@/components/academy/shared/progress-bar";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DifficultyTag, ProblemStatusIcon } from "@/components/problems/problem-badges";
import { RetryLink } from "@/components/student/retry-link";
import { Button } from "@/components/ui/button";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageSection } from "@/components/ui/page-section";
import { StatusTag } from "@/components/ui/status-tag";
import { contestStep, istDateTime, ordinal, until, type ContestStep } from "@/lib/contests/format";
import { DAY_STATE_LABEL, dayState, days, isSolved, nextToTry, percent, type DayState } from "@/lib/practice/centre";
import { SSB_DAYS } from "@/lib/practice/journey";
import { dailyProblem, DIFFICULTIES, DIFFICULTY_LABEL, streakFromDays, tagLabel } from "@/lib/problems/catalog";
import type { JourneyProgress } from "@/lib/server/practice/journey-progress";
import type { ContestSummary } from "@/types/contests";
import type { ProblemStats, ProblemSummary } from "@/types/problems";
import { cn } from "cn";

// The practice centre (T120): one page that answers "what do I practise now?"
// first, then shows the five SSB days, timed tests and the problem set.
// No data access here — the page loads everything and passes it in, so every
// state (new student, half-way, all done, a failed load) renders the same way.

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

const PROBLEMS = "/student/practice/problems";

export function PracticeCentre(d: PracticeCentreData) {
  return (
    <div className="flex flex-col gap-6 pb-10">
      <UpNextSection {...d} />
      <JourneySection journey={d.journey} />
      <TimedSection />
      <ProblemSection problems={d.problems} problemsError={d.problemsError} stats={d.stats} today={d.today} contest={d.contest} nowMs={d.nowMs} />
    </div>
  );
}

// ---- 1. Up next ----------------------------------------------------------------------------

/** A contest the student can start or is in the middle of: it moves to the top (audit item 14). */
const isLive = (c: ContestSummary | null | undefined): c is ContestSummary => {
  const step = contestStep(c ?? null);
  return step === "start" || step === "resume";
};

function UpNextSection({ journey, journeyError, streak, stats, problems, today, contest, nowMs }: PracticeCentreData) {
  const solved = stats ? stats.solved.easy + stats.solved.medium + stats.solved.hard : null;
  const problemStreak = stats ? streakFromDays(stats.days, today) : 0;
  const pct = journey ? percent(journey.overall.done, journey.overall.total) : 0;
  // One warm "do this first" at a time: a live contest takes it from the Up next card.
  const live = isLive(contest) ? contest : null;
  return (
    <PageSection headingLevel={1} eyebrow="Step 2 · Practise" title="Practice centre" intro="Prepare for all five SSB days in one place. Start with the step below — everything you answer is saved.">
      {!journey ? (
        <>
          <RetryErrorState message={journeyError ?? "We couldn't load your progress. Please try again."} />
          {live && <LiveContestCard c={live} nowMs={nowMs} />}
        </>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <UpNextCard journey={journey} quiet={live !== null} />
            {live && <LiveContestCard c={live} nowMs={nowMs} />}
          </div>
          <dl className="grid grid-cols-1 divide-y divide-hairline rounded-card border border-hairline bg-white">
            <Stat icon={<JourneyRing pct={pct} />} value={`${pct}%`} label="Of the 5-day journey done" detail={`${journey.overall.done} of ${journey.overall.total} questions answered`} />
            <Stat
              icon={
                <IconBadge>
                  <Flame aria-hidden="true" size={18} />
                </IconBadge>
              }
              value={streak === null || streak === 0 ? "—" : days(streak)}
              label="Practice streak"
              detail={
                streak === null ? (
                  <span className="flex flex-wrap items-center gap-x-2">
                    Couldn&apos;t load. <RetryLink />
                  </span>
                ) : streak > 0 ? (
                  "Practise today to keep it going."
                ) : (
                  "Answer one question today to start one."
                )
              }
            />
            <Stat
              icon={
                <IconBadge>
                  <Puzzle aria-hidden="true" size={18} />
                </IconBadge>
              }
              value={solved === null ? "—" : `${solved}${problems ? ` of ${problems.length}` : ""}`}
              label="Problems solved"
              detail={solved === null ? "We couldn't load your problem stats." : problemStreak > 0 ? `${days(problemStreak)} in a row on the problem set.` : "Try today's problem below."}
            />
          </dl>
        </div>
      )}
    </PageSection>
  );
}

function UpNextCard({ journey, quiet = false }: { journey: JourneyProgress; quiet?: boolean }) {
  const m = journey.mission;
  if (m === null) {
    return (
      <div className="flex flex-col justify-center gap-2 rounded-card border border-hairline bg-surface-base p-6">
        <p className="text-[16px] font-semibold text-ink">Practice questions are on their way</p>
        <p className="text-[14px] text-ink-secondary">Your academy hasn&apos;t published any practice questions yet. Try the timed tests or the problem set below.</p>
      </div>
    );
  }
  if (m === "all-done") {
    return (
      <div className="flex items-start gap-4 rounded-card border border-hairline bg-surface-base p-6">
        <IconBadge>
          <PartyPopper aria-hidden="true" size={18} />
        </IconBadge>
        <div className="flex flex-col gap-1.5">
          <p className="text-[16px] font-semibold text-ink">Every practice question is answered</p>
          <p className="text-[14px] text-ink-secondary">Keep sharp with the timed tests and today&apos;s problem, or revisit any day to improve your answers.</p>
        </div>
      </div>
    );
  }
  const pct = percent(m.done, m.total);
  return (
    <div className={cn("flex flex-col gap-4 rounded-card border p-6", quiet ? "border-hairline bg-white" : "border-(--accent-warm) bg-(--accent-warm-bg)")}>
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className={cn("flex size-8 shrink-0 items-center justify-center rounded-full text-[14px] font-bold", quiet ? "bg-surface-base text-ink" : "bg-(--accent-warm) text-white")}>
          {m.dayNumber}
        </span>
        <span className="eyebrow" data-tone={quiet ? undefined : "warm"}>
          {quiet ? "Up next" : "Up next · Start here"}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-bold text-ink sm:text-[24px]">{m.title}</h2>
        <p className="text-[14px] text-ink-secondary">
          Day {m.dayNumber} — {SSB_DAYS.find((x) => x.dayNumber === m.dayNumber)?.title ?? "SSB"}. {m.done > 0 ? "Pick up where you stopped." : "Go at your own pace; there's no timer."}
        </p>
      </div>
      <div className="mt-auto flex flex-col gap-4">
        <ProgressBar value={pct} label={`${m.title}: ${m.done} of ${m.total} done`} valueLabel={`${m.done} of ${m.total}`} />
        <Button asChild size="primary" variant={quiet ? "outline" : "default"} className="w-fit no-underline">
          <Link href={m.href}>
            {m.done > 0 ? "Continue" : "Start"}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </Button>
      </div>
    </div>
  );
}

function Stat({ icon, value, label, detail }: { icon: React.ReactNode; value: string; label: string; detail: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-5 py-4">
      {icon}
      <div className="flex min-w-0 flex-col">
        <dt className="text-[13px] text-ink-secondary">{label}</dt>
        <dd className="font-[family-name:var(--font-serif)] text-[24px] leading-tight font-bold text-ink">{value}</dd>
        <dd className="text-[12px] text-ink-secondary">{detail}</dd>
      </div>
    </div>
  );
}

function IconBadge({ children }: { children: React.ReactNode }) {
  return <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-surface-base text-brand-accent">{children}</span>;
}

/** A conic ring for one percentage (no chart library needed, AGENTS.md §3). */
function JourneyRing({ pct }: { pct: number }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-11 shrink-0 items-center justify-center rounded-full"
      style={{ background: `conic-gradient(var(--brand-accent) ${pct * 3.6}deg, var(--hairline) 0deg)` }}
    >
      <span className="flex size-8 items-center justify-center rounded-full bg-white">
        <Route size={15} className="text-brand-accent" />
      </span>
    </span>
  );
}

// ---- 2. The five days ----------------------------------------------------------------------

const DAY_TONE: Record<DayState, "success" | "neutral"> = { done: "success", next: "neutral", "in-progress": "neutral", "not-started": "neutral", guides: "neutral" };

function JourneySection({ journey }: { journey?: JourneyProgress }) {
  return (
    <PageSection tone="grey" eyebrow="The 5 SSB days" title="Your journey, day by day" intro="Each day of the SSB, with what happens and practice for every task. Go in order, or jump to any day.">
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {SSB_DAYS.map((day) => {
          const p = journey?.days.find((x) => x.dayId === day.id);
          const state = p && journey ? dayState(p, journey.mission) : "guides";
          return (
            <li key={day.id} className="min-w-0">
              <Link
                href={`/student/practice/${day.id}`}
                data-next={state === "next" || undefined}
                className="practice-tile flex h-full flex-col gap-3 rounded-card border border-hairline bg-white p-4 no-underline"
              >
                <span className="flex items-center justify-between gap-2">
                  <DayNumber n={day.dayNumber} state={state} />
                  {state === "next" ? <span className="text-[12px] font-semibold text-(--accent-warm-text)">Up next</span> : <StatusTag label={DAY_STATE_LABEL[state]} tone={DAY_TONE[state]} />}
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-[12px] font-medium text-ink-secondary">Day {day.dayNumber}</span>
                  <span className="text-[15px] leading-snug font-semibold text-ink">{day.title}</span>
                  <span className="line-clamp-3 text-[13px] text-ink-secondary max-sm:hidden">{day.description}</span>
                </span>
                {p && p.total > 0 && (
                  <span className="mt-auto pt-1">
                    <ProgressBar value={percent(p.done, p.total)} label={`Day ${day.dayNumber}: ${p.done} of ${p.total} questions answered`} valueLabel={`${p.done}/${p.total}`} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </PageSection>
  );
}

function DayNumber({ n, state }: { n: number; state: DayState }) {
  if (state === "done") {
    return (
      <span aria-hidden="true" className="flex size-8 items-center justify-center rounded-full bg-brand-accent text-white">
        <Check size={16} strokeWidth={3} />
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn("flex size-8 items-center justify-center rounded-full text-[14px] font-bold", state === "next" ? "bg-(--accent-warm) text-white" : "bg-surface-base text-ink")}
    >
      {n}
    </span>
  );
}

// ---- 3. Timed tests ------------------------------------------------------------------------

function TimedSection() {
  return (
    <PageSection eyebrow="Test conditions" title="Timed practice" intro="Like the real tests, against the clock, with AI feedback on how you did.">
      <ul className="grid gap-3 sm:grid-cols-2">
        {TIMED.map(({ href, title, note, meta, Icon }) => (
          <li key={href} className="min-w-0">
            <Link href={href} className="practice-tile flex h-full items-start gap-4 rounded-card border border-hairline bg-white p-5 no-underline">
              <IconBadge>
                <Icon aria-hidden="true" size={18} />
              </IconBadge>
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-[16px] font-semibold text-ink">{title}</span>
                <span className="text-[13px] text-ink-secondary">{note}</span>
                <span className="eyebrow mt-1" data-tone="muted">
                  {meta}
                </span>
              </span>
              <ArrowRight aria-hidden="true" size={16} className="practice-tile-arrow mt-1 shrink-0 text-ink-secondary" />
            </Link>
          </li>
        ))}
      </ul>
    </PageSection>
  );
}

// ---- 4. Problem set ------------------------------------------------------------------------

function ProblemSection({ problems, problemsError, stats, today, contest, nowMs }: Pick<PracticeCentreData, "problems" | "problemsError" | "stats" | "today" | "contest" | "nowMs">) {
  const daily = problems ? dailyProblem(problems, today) : null;
  const dailySolved = isSolved(daily?.status);
  const nextUp = problems ? nextToTry(problems, daily?.key) : [];
  return (
    <PageSection
      tone="grey"
      eyebrow="Compete"
      title="Problem set"
      intro="Original OIR reasoning questions, one at a time, with worked solutions and an optional leaderboard."
      action={
        <Link href={`${PROBLEMS}/leaderboard`} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-brand-accent no-underline hover:underline">
          <Trophy aria-hidden="true" size={15} /> Leaderboard
        </Link>
      }
    >
      {contest && !isLive(contest) && <ContestBanner c={contest} nowMs={nowMs} />}
      {!problems ? (
        <div className="flex flex-col gap-2 rounded-card border border-hairline bg-white p-5">
          <p className="text-[14px] text-ink">{problemsError ?? "We couldn't load the problem set."}</p>
          <Link href={PROBLEMS} className="text-[14px] font-medium text-brand-accent hover:underline">
            Open the problem set
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            {daily ? (
              <Link href={`${PROBLEMS}/${daily.key}`} className="practice-tile flex flex-col gap-3 rounded-card border border-hairline bg-white p-5 no-underline">
                <span className="flex flex-wrap items-center justify-between gap-2">
                  <span className="eyebrow">Today&apos;s problem</span>
                  {dailySolved ? <StatusTag label="Solved" tone="success" /> : <DifficultyTag difficulty={daily.difficulty} />}
                </span>
                <span className="line-clamp-3 text-[16px] leading-relaxed font-medium text-ink">
                  <span className="text-ink-secondary">{daily.number}.</span> {daily.prompt}
                </span>
                <span className="flex flex-wrap gap-1.5">
                  {daily.tags.map((t) => (
                    <span key={t} className="rounded-control bg-surface-base px-2 py-0.5 text-[12px] text-ink-secondary">
                      {tagLabel(t)}
                    </span>
                  ))}
                </span>
                <span className="inline-flex min-h-11 w-fit items-center gap-2 rounded-button border border-hairline px-4 text-[14px] font-semibold text-ink">
                  {dailySolved ? "Review it" : "Solve it"} <ArrowRight aria-hidden="true" size={15} />
                </span>
              </Link>
            ) : (
              <div className="rounded-card border border-hairline bg-white p-5 text-[14px] text-ink-secondary">Problems appear here once they&apos;re published.</div>
            )}
            {nextUp.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-[13px] font-medium text-ink-secondary">Next to try</p>
                <ListPanel>
                  {nextUp.map((p) => (
                    <ListRow key={p.key} href={`${PROBLEMS}/${p.key}`} className="gap-4">
                      <span className="flex min-w-0 items-center gap-3">
                        <ProblemStatusIcon status={p.status} />
                        <span className="truncate text-[14px] text-ink">
                          {p.number}. {p.prompt}
                        </span>
                      </span>
                      <span className="shrink-0">
                        <DifficultyTag difficulty={p.difficulty} />
                      </span>
                    </ListRow>
                  ))}
                </ListPanel>
              </div>
            )}
          </div>
          <div className="flex flex-col gap-4 rounded-card border border-hairline bg-white p-5">
            <p className="text-[15px] font-semibold text-ink">Solved by level</p>
            {stats ? (
              <ul className="flex flex-col gap-3">
                {DIFFICULTIES.map((lvl) => (
                  <li key={lvl} className="flex flex-col gap-1">
                    <DifficultyTag difficulty={lvl} />
                    <ProgressBar
                      value={percent(stats.solved[lvl], stats.total[lvl])}
                      label={`${DIFFICULTY_LABEL[lvl]}: ${stats.solved[lvl]} of ${stats.total[lvl]} solved`}
                      valueLabel={`${stats.solved[lvl]}/${stats.total[lvl]}`}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[13px] text-ink-secondary">We couldn&apos;t load your stats.</p>
            )}
            <Link href={PROBLEMS} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-brand-accent no-underline hover:underline">
              Browse all {problems.length} problems <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </div>
        </div>
      )}
      <p className="text-[12px] text-ink-secondary">EliteCadet practice questions, written to the OIR format — not official SSB items.</p>
    </PageSection>
  );
}

// ---- Weekly contest banner (T121) ------------------------------------------------------------

const CONTEST_LINE: Record<ContestStep, (c: ContestSummary, nowMs: number) => string> = {
  none: () => "",
  wait: (c, now) => `Opens ${until(c.startsAt, now)} · ${istDateTime(c.startsAt)} IST`,
  start: (c, now) => `Open now · closes ${until(c.endsAt, now)}`,
  resume: (c) => `In progress · ${c.entry?.answered ?? 0} of ${c.questionCount} answered`,
  "await-results": (c) => `You scored ${c.entry?.score ?? 0}/${c.questionCount}${c.entry?.rank ? ` · ${ordinal(c.entry.rank)} so far` : ""}`,
  review: (c) => `Closed · you scored ${c.entry?.score ?? 0}/${c.questionCount}${c.entry?.rank ? `, ${ordinal(c.entry.rank)}` : ""}`,
  missed: () => "Closed · review the questions and solutions",
};

function ContestBanner({ c, nowMs }: { c: ContestSummary; nowMs: number }) {
  const step = contestStep(c);
  const live = step === "start" || step === "resume";
  return (
    <Link href="/student/practice/contests" data-next={live || undefined} className="practice-tile flex items-center gap-4 rounded-card border border-hairline bg-white p-5 no-underline">
      <IconBadge>
        <Trophy aria-hidden="true" size={18} />
      </IconBadge>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[16px] font-semibold text-ink">Weekly contest #{c.number}</span>
        <span className={cn("text-[13px]", live ? "font-medium text-(--accent-warm-text)" : "text-ink-secondary")}>{CONTEST_LINE[step](c, nowMs)}</span>
      </span>
      <span className="hidden text-[13px] text-ink-secondary sm:inline">20 questions · 30 min</span>
      <ArrowRight aria-hidden="true" size={16} className="practice-tile-arrow shrink-0 text-ink-secondary" />
    </Link>
  );
}

/** The live contest, directly under the Up next card while it can be started or resumed. */
function LiveContestCard({ c, nowMs }: { c: ContestSummary; nowMs: number }) {
  const resume = contestStep(c) === "resume";
  const minutes = Math.round(c.durationSeconds / 60);
  return (
    <div className="flex flex-col gap-3 rounded-card border border-(--accent-warm) bg-(--accent-warm-bg) p-6">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-(--accent-warm-text)">
          <Trophy size={16} />
        </span>
        <span className="eyebrow" data-tone="warm">
          {resume ? "In progress · Finish this first" : "Open now · Start here"}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <h2 className="text-[22px] font-bold text-ink sm:text-[24px]">Weekly contest #{c.number}</h2>
        <p className="text-[14px] text-ink-secondary">
          {resume
            ? `Your timer is running. You've answered ${c.entry?.answered ?? 0} of ${c.questionCount}, and your answers are saved.`
            : `${c.questionCount} OIR questions in ${minutes} minutes, once a week. Closes ${until(c.endsAt, nowMs)}.`}
        </p>
      </div>
      <Button asChild size="primary" className="w-fit no-underline">
        <Link href={resume ? `/student/practice/contests/${c.id}` : "/student/practice/contests"}>
          {resume ? "Resume the contest" : "Go to the contest"}
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </Button>
    </div>
  );
}
