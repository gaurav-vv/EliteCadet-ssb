import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ProgressRule } from "@/components/practice/progress-rule";
import { RetryLink } from "@/components/student/retry-link";
import { NextSteps, type NextStep } from "@/components/ui/next-steps";
import { istDateTime } from "@/lib/contests/format";
import { DAY_STATE_LABEL, percent } from "@/lib/practice/centre";
import { STEP_VERB, todaySteps, type TodayStep } from "@/lib/student/today";
import type { JourneyProgress } from "@/lib/server/practice/journey-progress";
import type { StudentDashboard } from "@/types/dashboards";

// The student's Home (2026-10-20, Field Manual layout T123): the date and a greeting, today's
// numbered steps beside how you're doing, then practice coverage by SSB day. Nothing else.
// A number that couldn't load shows "—" with a retry, and a number that has nothing behind it
// yet says what starts it, never a 0 that reads like a score.

const IST_OFFSET_MS = 5.5 * 3_600_000;
const CONTESTS = "/student/practice/contests";
const COUNT_WORD = ["", "One", "Two", "Three"];

function istHour(nowIso: string): number {
  return new Date(Date.parse(nowIso) + IST_OFFSET_MS).getUTCHours();
}

function greeting(nowIso: string): string {
  const h = istHour(nowIso);
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** "Wednesday 24 December" in IST. */
function istDate(nowIso: string): string {
  return new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", day: "numeric", month: "long" }).format(new Date(nowIso)).replace(",", "");
}

/** The button words for a step, where the default ("Start step 1" / "Open") says less. */
function withAction(s: TodayStep): NextStep {
  const action = s.href === CONTESTS ? "Go to the contest" : s.href.startsWith(`${CONTESTS}/`) ? "Resume the contest" : s.kind === "read" ? "Read it" : s.kind === "join" ? "Go to the session" : undefined;
  const label = s.kind === "do" ? undefined : `Do this first · ${STEP_VERB[s.kind]}`;
  return { title: s.title, why: s.why, href: s.href, action, label };
}

export function StudentHome({ d, nowIso, journey, journeyFailed = false }: { d: StudentDashboard; nowIso: string; journey?: JourneyProgress; journeyFailed?: boolean }) {
  const steps = todaySteps(d, nowIso);
  const stepsFailed = steps.length === 0 && d.stepsIncomplete;
  const next = d.nextSession && d.nextSession.status === "scheduled" ? d.nextSession : null;
  return (
    <div className="flex flex-col gap-6 pb-10 lg:gap-8">
      <header className="flex flex-col gap-2.5">
        <p className="eyebrow">{istDate(nowIso)} · Home</p>
        <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">
          {greeting(nowIso)}, {d.firstName}
        </h1>
        {steps.length > 0 && (
          <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            {COUNT_WORD[steps.length]} {steps.length === 1 ? "step" : "steps"} for today. Start with the first one.
          </p>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-3 lg:grid-rows-[auto_1fr] lg:items-start lg:gap-8">
        <section aria-labelledby="home-today" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8 lg:col-span-2 lg:row-span-2">
          <div className="flex flex-col gap-1.5">
            <p className="label-muted">{steps.length > 0 ? `Today · ${steps.length} ${steps.length === 1 ? "step" : "steps"}` : "Today"}</p>
            <h2 id="home-today" className="text-[21px] font-bold text-ink sm:text-[24px]">
              What to do next
            </h2>
          </div>
          {stepsFailed ? (
            <RetryErrorState message="We couldn't load today's steps. Please try again." />
          ) : (
            <NextSteps steps={steps.map(withAction)} doneText="You're all done for today. Come back tomorrow, or practise anything from the Practice tab." />
          )}
          {!stepsFailed && d.stepsIncomplete && (
            <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-ink-secondary">
              Some of today&apos;s steps couldn&apos;t load. <RetryLink />
            </p>
          )}
        </section>

        <section aria-labelledby="home-progress" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
          <div className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
            <h2 id="home-progress" className="label-muted">
              Your progress
            </h2>
            <Link href="/student/me" className="inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold text-brand-accent no-underline hover:underline">
              See everything <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </div>
          <dl className="ruled flex flex-col">
            <StreakStat days={d.streakDays} />
            {d.hasAcademy ? <ReviewsStat count={d.summary.reviewedCount} /> : <SolvedStat solved={d.problemsSolved} />}
            <AreasStat readiness={d.readiness} />
          </dl>
        </section>

        <div className="flex flex-col gap-6 max-lg:order-last lg:col-start-3 lg:gap-8">
          {next && (
            <section aria-labelledby="home-next" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
              <h2 id="home-next" className="label-muted">
                Next session
              </h2>
              <p className="text-[17px] leading-snug font-semibold text-ink">{next.title}</p>
              <p className="text-[15px] text-ink-secondary">{istDateTime(next.startsAt)} IST</p>
              <Link href={`/student/sessions/${next.id}`} className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent hover:underline">
                See details
              </Link>
            </section>
          )}
          <section aria-labelledby="home-help" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
            <h2 id="home-help" className="label-muted mb-1">
              More help
            </h2>
            <ul className="ruled flex flex-col">
              <HelpLink href="/student/mentor" title="Ask the AI Mentor" note="Questions about the SSB or your plan." />
              <HelpLink href="/student/roadmap" title="Your plan" note="Where you are and what comes next." />
            </ul>
          </section>
        </div>

        <Coverage journey={journey} failed={journeyFailed} />
      </div>
    </div>
  );
}

function HelpLink({ href, title, note }: { href: string; title: string; note: string }) {
  return (
    <li>
      <Link href={href} className="group flex min-h-11 items-center justify-between gap-3 py-3 no-underline">
        <span className="flex flex-col">
          <span className="text-[15px] font-semibold text-ink group-hover:underline">{title}</span>
          <span className="text-[13px] text-ink-secondary">{note}</span>
        </span>
        <ArrowRight aria-hidden="true" size={16} className="shrink-0 text-brand-accent" />
      </Link>
    </li>
  );
}

// ---- Practice coverage by SSB day ------------------------------------------------------------

function Coverage({ journey, failed }: { journey?: JourneyProgress; failed: boolean }) {
  if (!journey && !failed) return null;
  return (
    <section aria-labelledby="home-coverage" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8 lg:col-span-3">
      <div className="flex flex-col gap-1.5">
        <p className="label-muted max-sm:hidden">Progress</p>
        <h2 id="home-coverage" className="text-[20px] leading-snug font-bold text-ink sm:text-[24px]">
          Practice coverage by SSB day
        </h2>
        <p className="text-[14px] text-ink-secondary sm:text-[15px]">How much of each day you have practised — not a selection prediction.</p>
      </div>
      {!journey ? (
        <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-secondary">
          We couldn&apos;t load your practice coverage. <RetryLink />
        </p>
      ) : (
        <ol className="grid gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-5">
          {journey.days.map((day) => {
            const pct = percent(day.done, day.total);
            const value = day.total === 0 ? DAY_STATE_LABEL.guides : day.done === 0 ? "Not started" : `${pct}%`;
            const numeric = day.total > 0 && day.done > 0;
            return (
              <li key={day.dayId} className="flex flex-col gap-1.5 sm:gap-2.5 sm:border-t sm:border-ink sm:pt-3.5">
                <div className="flex items-baseline justify-between gap-3 sm:flex-col sm:items-start sm:gap-2.5">
                  <span className="text-[15px] text-ink sm:text-[14px] sm:text-ink-secondary">
                    Day {day.dayNumber} · {day.title}
                  </span>
                  <span className={numeric ? "shrink-0 text-[15px] font-semibold text-ink sm:font-[family-name:var(--font-serif)] sm:text-[28px] sm:leading-none sm:font-bold" : "shrink-0 text-[14px] font-semibold text-ink-secondary sm:font-normal"}>
                    {value}
                  </span>
                </div>
                {day.total > 0 && <ProgressRule size="sm" value={pct} label={`Day ${day.dayNumber}: ${day.done} of ${day.total} practice questions answered`} />}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

// ---- Your progress -----------------------------------------------------------------------------

const NOT_LOADED = "—";

/** One ruled row: label, value, and one short line under it (what starts it, or a retry when it failed). */
function StatRow({ value, label, note, failed = false }: { value: string; label: string; note?: string; failed?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5 py-3">
      <div className="flex items-baseline justify-between gap-4">
        <dt className="text-[15px] text-ink-secondary">{label}</dt>
        <dd className="shrink-0 font-[family-name:var(--font-serif)] text-[22px] leading-tight font-bold text-ink sm:text-[24px]">{value}</dd>
      </div>
      {failed ? (
        <dd className="flex flex-wrap items-center gap-x-2 text-[13px] text-ink-secondary">
          Couldn&apos;t load. <RetryLink />
        </dd>
      ) : (
        note && <dd className="text-[13px] text-ink-secondary">{note}</dd>
      )}
    </div>
  );
}

function StreakStat({ days }: { days: number | null }) {
  if (days === null) return <StatRow value={NOT_LOADED} label="Practice streak" failed />;
  if (days === 0) return <StatRow value={NOT_LOADED} label="Practice streak" note="Answer one question to start a streak." />;
  return <StatRow value={days === 1 ? "1 day" : `${days} days`} label="Practice streak" />;
}

function ReviewsStat({ count }: { count: number }) {
  if (count === 0) return <StatRow value={NOT_LOADED} label="Reviews from your mentor" note="Submit an assessment to get your first review." />;
  return <StatRow value={String(count)} label={count === 1 ? "Review from your mentor" : "Reviews from your mentor"} />;
}

function SolvedStat({ solved }: { solved: number | null }) {
  if (solved === null) return <StatRow value={NOT_LOADED} label="Problems solved" failed />;
  if (solved === 0) return <StatRow value={NOT_LOADED} label="Problems solved" note="Try today's problem in the Practice tab." />;
  return <StatRow value={String(solved)} label={solved === 1 ? "Problem solved" : "Problems solved"} />;
}

function AreasStat({ readiness }: { readiness: StudentDashboard["readiness"] }) {
  const label = "Areas strong or improving";
  if (!readiness) return <StatRow value={NOT_LOADED} label={label} failed />;
  const dims = readiness.dimensions;
  if (dims.length === 0 || dims.every((x) => x.state === "not_enough_evidence")) {
    return <StatRow value={NOT_LOADED} label={label} note="Finish your starting-point check and some practice to see this." />;
  }
  const growing = dims.filter((x) => x.state === "strong" || x.state === "improving").length;
  return <StatRow value={`${growing} of ${dims.length}`} label={label} />;
}
