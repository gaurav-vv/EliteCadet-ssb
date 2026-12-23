import Link from "next/link";
import { ArrowRight, CalendarClock, Medal, Timer, Trophy } from "lucide-react";
import { StartContestButton } from "@/components/contests/start-contest-button";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { PageSection } from "@/components/ui/page-section";
import { StatusTag } from "@/components/ui/status-tag";
import { clock, contestStep, duration, istDateTime, ordinal, secondsLeft, until } from "@/lib/contests/format";
import { startContestAction } from "@/lib/actions/contests";
import type { ContestRankingRow, ContestSummary } from "@/types/contests";

// The weekly contest page (T121), from data the page has already loaded: what to do now
// (start, resume, wait, see results), the ranking, and past contests to review.
const BASE = "/student/practice/contests";

export interface ContestHomeData {
  current: ContestSummary | null;
  currentError?: string;
  ranking?: ContestRankingRow[];
  past: ContestSummary[];
  nowMs: number;
  /** From ?error= after a failed start. */
  startError?: "consent" | "start";
}

export function ContestHome({ current, currentError, ranking, past, nowMs, startError }: ContestHomeData) {
  const older = past.filter((c) => c.id !== current?.id);
  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/student/practice" className="-mb-3 self-start text-xs text-brand-accent hover:underline">
        ← Practice
      </Link>
      <PageSection
        headingLevel={1}
        eyebrow="Compete · Weekly contest"
        title={current ? `Weekly contest #${current.number}` : "Weekly contest"}
        intro="20 OIR questions, 30 minutes, once a week. It opens Saturday morning and closes at the end of Sunday (IST)."
      >
        {startError && (
          <div role="alert" className="flex flex-col gap-1 rounded-card border border-hairline bg-surface-base px-4 py-3 text-[14px]">
            {startError === "consent" ? (
              <>
                <p className="text-danger-text">Your parent or guardian&apos;s consent needs to be recorded before you can take part.</p>
                <Link href="/onboarding/consent" className="inline-flex min-h-11 w-fit items-center font-medium text-brand-accent hover:underline">
                  See what&apos;s needed
                </Link>
              </>
            ) : (
              <p className="text-danger-text">We couldn&apos;t start the contest. It may have just closed — please try again.</p>
            )}
          </div>
        )}
        {currentError ? <p className="text-[14px] text-ink-secondary">{currentError}</p> : <NowCard c={current} nowMs={nowMs} />}
      </PageSection>

      {current && current.state !== "upcoming" && (
        <PageSection
          tone="grey"
          eyebrow="Ranking"
          title={current.state === "open" ? "Ranking so far" : "Final ranking"}
          intro="Ranked by score, then by less time taken. If you joined the problem-set leaderboard, everyone sees your first name with your contest score and rank. Everyone else shows as Cadet."
        >
          <Ranking rows={ranking} />
          <Link href="/student/practice/problems/leaderboard" className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[14px] font-medium text-brand-accent no-underline hover:underline">
            Choose whether your name shows <ArrowRight aria-hidden="true" size={15} />
          </Link>
        </PageSection>
      )}

      <PageSection eyebrow="Past contests" title="Review past contests" intro="Every closed contest shows the answers and worked solutions, whether you took part or not.">
        {older.length === 0 ? (
          <ListPanel>
            <EmptyState title="No past contests yet" description="Closed contests appear here with their answers and solutions." />
          </ListPanel>
        ) : (
          <ListPanel>
            {older.map((c) => (
              <ListRow key={c.id} href={c.state === "closed" ? `${BASE}/${c.id}` : undefined} className="gap-4">
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-[15px] font-medium text-ink">Weekly contest #{c.number}</span>
                  <span className="text-[13px] text-ink-secondary">
                    {istDateTime(c.startsAt)} · {c.participants} {c.participants === 1 ? "student" : "students"}
                  </span>
                </span>
                <span className="shrink-0 text-right text-[13px]">
                  {c.entry?.finished && c.entry.score !== null ? (
                    <span className="font-medium text-ink">
                      {c.entry.score}/{c.questionCount}
                      {c.entry.rank ? ` · ${ordinal(c.entry.rank)}` : ""}
                    </span>
                  ) : (
                    <span className="text-ink-secondary">Didn&apos;t take part</span>
                  )}
                </span>
              </ListRow>
            ))}
          </ListPanel>
        )}
        <p className="text-[12px] text-ink-secondary">EliteCadet practice questions, written to the OIR format — not official SSB items. Contest ranks are practice, not a measure of SSB readiness.</p>
      </PageSection>
    </div>
  );
}

function Rules({ c }: { c: ContestSummary }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-3">
      <Rule icon={<CalendarClock aria-hidden="true" size={18} />} title={`${c.questionCount} questions`} text="Easy first, hard last. Change any answer until you finish." />
      <Rule icon={<Timer aria-hidden="true" size={18} />} title={`${Math.round(c.durationSeconds / 60)} minutes`} text="The timer starts when you press Start. One attempt." />
      <Rule icon={<Trophy aria-hidden="true" size={18} />} title="Ranked" text="By score, then by time. Answers open when the contest closes." />
    </ul>
  );
}

function Rule({ icon, title, text }: { icon: React.ReactNode; title: string; text: string }) {
  return (
    <li className="flex items-start gap-3 rounded-card border border-hairline bg-white p-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-base text-brand-accent">{icon}</span>
      <span className="flex flex-col gap-0.5">
        <span className="text-[15px] font-semibold text-ink">{title}</span>
        <span className="text-[13px] text-ink-secondary">{text}</span>
      </span>
    </li>
  );
}

function NowCard({ c, nowMs }: { c: ContestSummary | null; nowMs: number }) {
  const step = contestStep(c);
  if (!c || step === "none") {
    return (
      <ListPanel>
        <EmptyState
          title="No contest this week"
          description="New contest questions are on their way. Keep practising in the problem set meanwhile."
          action={
            <Link href="/student/practice/problems" className="text-[13px] text-brand-accent hover:underline">
              Open the problem set
            </Link>
          }
        />
      </ListPanel>
    );
  }

  if (step === "wait") {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1 rounded-card border border-hairline bg-surface-base p-5">
          <span className="eyebrow">Opens {until(c.startsAt, nowMs)}</span>
          <p className="text-[18px] font-semibold text-ink">{istDateTime(c.startsAt)} IST</p>
          <p className="text-[14px] text-ink-secondary">Open until {istDateTime(c.endsAt)} IST. Warm up with the problem set meanwhile.</p>
        </div>
        <Rules c={c} />
      </div>
    );
  }

  if (step === "start" || step === "resume") {
    const closesSoon = secondsLeft(c.endsAt, nowMs) < c.durationSeconds;
    const left = c.entry ? secondsLeft(c.entry.deadline, nowMs) : 0;
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-4 rounded-card border border-(--accent-warm) bg-(--accent-warm-bg) p-6">
          <span className="eyebrow" data-tone="warm">
            {step === "start" ? "Open now · Start here" : "In progress"}
          </span>
          <p className="text-[20px] font-bold text-ink">{step === "start" ? `Closes ${until(c.endsAt, nowMs)}` : `${Math.ceil(left / 60)} minutes left`}</p>
          <p className="text-[14px] text-ink-secondary">
            {step === "start"
              ? closesSoon
                ? `The contest closes at ${istDateTime(c.endsAt)} IST, before a full 30 minutes would end — you'd have less time.`
                : `${c.participants} ${c.participants === 1 ? "student has" : "students have"} finished so far. Find a quiet place; you'll need the full 30 minutes.`
              : `You've answered ${c.entry?.answered ?? 0} of ${c.questionCount}. Your answers are saved.`}
          </p>
          {step === "start" ? (
            <form action={startContestAction} className="flex flex-col">
              <input type="hidden" name="contestId" value={c.id} />
              <StartContestButton />
            </form>
          ) : (
            <PrimaryLink href={`${BASE}/${c.id}`}>Resume</PrimaryLink>
          )}
        </div>
        {step === "start" && <Rules c={c} />}
      </div>
    );
  }

  const e = c.entry;
  if (step === "missed" || !e) {
    return (
      <div className="flex flex-col gap-3 rounded-card border border-hairline bg-surface-base p-5">
        <p className="text-[16px] font-semibold text-ink">This contest has closed</p>
        <p className="text-[14px] text-ink-secondary">You didn&apos;t take part this time. The questions and worked solutions are open to everyone now.</p>
        <PrimaryLink href={`${BASE}/${c.id}`}>Review the questions</PrimaryLink>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-1 divide-y divide-hairline rounded-card border border-hairline bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <Result icon={<Medal aria-hidden="true" size={18} />} label="Your score" value={`${e.score ?? 0} / ${c.questionCount}`} />
        <Result icon={<Trophy aria-hidden="true" size={18} />} label={c.state === "open" ? "Your rank so far" : "Your rank"} value={e.rank ? `${ordinal(e.rank)} of ${c.participants}` : "—"} />
        <Result icon={<Timer aria-hidden="true" size={18} />} label="Time taken" value={e.seconds !== null ? duration(e.seconds) : "—"} />
      </dl>
      {step === "await-results" ? (
        <p className="flex items-center gap-2 text-[14px] text-ink-secondary">
          <StatusTag label="Finished" tone="success" /> Answers and solutions open when the contest closes, {istDateTime(c.endsAt)} IST.
        </p>
      ) : (
        <PrimaryLink href={`${BASE}/${c.id}`}>Review your answers</PrimaryLink>
      )}
    </div>
  );
}

/** The screen's one filled action, as a link (audit item 18). */
function PrimaryLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild size="primary" className="w-fit no-underline">
      <Link href={href}>
        {children} <ArrowRight aria-hidden="true" size={16} />
      </Link>
    </Button>
  );
}

function Result({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-4 px-5 py-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-base text-brand-accent">{icon}</span>
      <div className="flex flex-col">
        <dt className="text-[13px] text-ink-secondary">{label}</dt>
        <dd className="font-[family-name:var(--font-serif)] text-[22px] leading-tight font-bold text-ink">{value}</dd>
      </div>
    </div>
  );
}

function Ranking({ rows }: { rows?: ContestRankingRow[] }) {
  if (!rows) return <p className="text-[14px] text-ink-secondary">We couldn&apos;t load the ranking. Please refresh the page.</p>;
  if (rows.length === 0) {
    return (
      <ListPanel>
        <EmptyState title="No one has finished yet" description="Finished attempts appear here, ranked by score and time." />
      </ListPanel>
    );
  }
  return (
    <>
      {/* Phones: one stacked row per student (AGENTS.md §7.9: no table below 900px that can clip). */}
      <ol aria-label="Contest ranking" className="divide-y divide-hairline overflow-hidden rounded-card border border-hairline bg-white sm:hidden">
        {rows.map((r) => (
          <li key={`${r.rank}-${r.isMe}`} data-selected={r.isMe || undefined} className="row-hover-tint flex flex-col gap-0.5 px-4 py-3">
            <span className="flex min-w-0 items-baseline gap-2 text-[15px] text-ink">
              <span className="font-medium tabular-nums">{ordinal(r.rank)}</span>
              <span aria-hidden="true" className="text-ink-secondary">
                ·
              </span>
              <span className="min-w-0 truncate">{r.name}</span>
              {r.isMe && <span className="shrink-0 text-[12px] font-semibold text-brand-accent">You</span>}
            </span>
            <span className="text-[13px] text-ink-secondary">
              Score <span className="font-medium text-ink tabular-nums">{r.score}</span> · Time <Time seconds={r.seconds} />
            </span>
          </li>
        ))}
      </ol>
      <div className="hidden overflow-x-auto rounded-card border border-hairline bg-white sm:block">
        <table className="w-full text-left text-[14px]">
          <caption className="sr-only">Contest ranking</caption>
          <thead className="bg-surface-base text-[11px] tracking-[0.04em] text-ink-secondary uppercase">
            <tr>
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Rank
              </th>
              <th scope="col" className="px-4 py-2.5 font-semibold">
                Name
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                Score
              </th>
              <th scope="col" className="px-4 py-2.5 text-right font-semibold">
                Time
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {rows.map((r) => (
              <tr key={`${r.rank}-${r.isMe}`} data-selected={r.isMe || undefined} className="row-hover-tint">
                <td className="px-4 py-3 font-medium text-ink tabular-nums">{ordinal(r.rank)}</td>
                <td className="px-4 py-3 text-ink">
                  {r.name}
                  {r.isMe && <span className="ml-2 text-[12px] font-semibold text-brand-accent">You</span>}
                </td>
                <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">{r.score}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap text-ink-secondary">
                  <Time seconds={r.seconds} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

/** Time taken on one line ("18:24"), with the words for screen readers ("18 min 24 s"). */
function Time({ seconds }: { seconds: number }) {
  return (
    <>
      <span aria-hidden="true" className="whitespace-nowrap tabular-nums">
        {clock(seconds)}
      </span>
      <span className="sr-only">{duration(seconds)}</span>
    </>
  );
}
