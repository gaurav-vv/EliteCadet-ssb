import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { StartContestButton } from "@/components/contests/start-contest-button";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusTag } from "@/components/ui/status-tag";
import { clock, contestStep, duration, istDateTime, ordinal, secondsLeft, until } from "@/lib/contests/format";
import { startContestAction } from "@/lib/actions/contests";
import type { ContestRankingRow, ContestSummary } from "@/types/contests";
import { cn } from "cn";

// The weekly contest page (T121, Field Manual layout T123), from data the page has already
// loaded: what to do now (start, resume, wait, see results) beside your last result, the
// ranking, and past contests to review.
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

const PANEL = "flex flex-col rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8";

export function ContestHome({ current, currentError, ranking, past, nowMs, startError }: ContestHomeData) {
  const older = past.filter((c) => c.id !== current?.id);
  const last = older.filter((c) => c.entry?.finished && c.entry.score !== null).sort((a, b) => b.number - a.number)[0];
  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-8">
      <Link href="/student/practice" className="-mb-2 inline-flex min-h-11 items-center gap-1.5 self-start text-[15px] font-semibold text-brand-accent no-underline hover:underline sm:-mb-4">
        <ArrowLeft aria-hidden="true" size={16} /> Practice centre
      </Link>
      <header className="flex flex-col gap-2.5">
        <p className="eyebrow">Step 2 · Practise · Weekly contest</p>
        <h1 className="text-[28px] leading-tight font-bold text-ink sm:text-[40px]">{current ? `Weekly contest #${current.number}` : "Weekly contest"}</h1>
        {current && <StateLine c={current} nowMs={nowMs} />}
        <p className="text-[15px] text-ink-secondary">
          {current?.questionCount ?? 20} OIR questions, {current ? Math.round(current.durationSeconds / 60) : 30} minutes, once a week. It opens Saturday morning and closes at the end of Sunday (IST).
        </p>
      </header>

      {startError && (
        <div role="alert" className="flex flex-col gap-1 rounded-card border border-hairline bg-white px-4 py-3 text-[14px]">
          {startError === "consent" ? (
            <>
              <p className="text-danger-text">Your parent or guardian&apos;s consent needs to be recorded before you can take part.</p>
              <Link href="/onboarding/consent" className="inline-flex min-h-11 w-fit items-center font-semibold text-brand-accent hover:underline">
                See what&apos;s needed
              </Link>
            </>
          ) : (
            <p className="text-danger-text">We couldn&apos;t start the contest. It may have just closed — please try again.</p>
          )}
        </div>
      )}

      <div className={cn("grid gap-6 lg:items-start lg:gap-8", last && "lg:grid-cols-3")}>
        <div className={cn(last && "lg:col-span-2")}>{currentError ? <p className={cn(PANEL, "text-[14px] text-ink-secondary")}>{currentError}</p> : <NowCard c={current} nowMs={nowMs} />}</div>
        {last && <LastResult c={last} />}
      </div>

      {current && current.state !== "upcoming" && (
        <section aria-labelledby="contest-ranking" className={cn(PANEL, "gap-4")}>
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div className="flex flex-col gap-1.5">
              <p className="label-muted">
                Contest #{current.number} · {current.participants} {current.participants === 1 ? "cadet" : "cadets"}
              </p>
              <h2 id="contest-ranking" className="text-[20px] font-bold text-ink sm:text-[24px]">
                {current.state === "open" ? "Ranking so far" : "Final ranking"}
              </h2>
              <p className="text-[15px] text-ink-secondary">Ranked by score, then by less time taken.</p>
            </div>
            <Link href="/student/practice/problems/leaderboard" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent hover:underline max-sm:hidden">
              Choose whether your name shows
            </Link>
          </div>
          <Ranking rows={ranking} />
          <Link href="/student/practice/problems/leaderboard" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent hover:underline sm:hidden">
            Choose whether your name shows
          </Link>
        </section>
      )}

      <section aria-labelledby="contest-past" className={cn(PANEL, "gap-4")}>
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">Past contests</p>
          <h2 id="contest-past" className="text-[20px] font-bold text-ink sm:text-[24px]">
            Review past contests
          </h2>
          <p className="text-[15px] text-ink-secondary">Every closed contest shows the answers and worked solutions, whether you took part or not.</p>
        </div>
        {older.length === 0 ? (
          <EmptyState title="No past contests yet" description="Closed contests appear here with their answers and solutions." />
        ) : (
          <ul className="ruled flex flex-col border-y border-(--rule)">
            {older.map((c) => (
              <li key={c.id}>
                <PastRow c={c} />
              </li>
            ))}
          </ul>
        )}
        <p className="text-[12px] text-ink-secondary">EliteCadet practice questions, written to the OIR format — not official SSB items. Contest ranks are practice, not a measure of SSB readiness.</p>
      </section>
    </div>
  );
}

/** "● Open · closes Sun, 28 Dec, 11:59 pm IST": the state in words with a dot. */
function StateLine({ c, nowMs }: { c: ContestSummary; nowMs: number }) {
  const open = c.state === "open";
  const word = open ? "Open" : c.state === "upcoming" ? "Opens soon" : "Closed";
  const when = open ? `closes ${istDateTime(c.endsAt)} IST` : c.state === "upcoming" ? `opens ${until(c.startsAt, nowMs)}, ${istDateTime(c.startsAt)} IST` : `closed ${istDateTime(c.endsAt)} IST`;
  return (
    <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] sm:text-[16px]">
      <span aria-hidden="true" className={cn("size-2.5 rounded-full", open ? "bg-brand-accent" : "bg-ink-secondary")} />
      <strong className="font-semibold text-ink">{word}</strong>
      <span className="text-ink-secondary">· {when}</span>
    </p>
  );
}

function PastRow({ c }: { c: ContestSummary }) {
  const body = (
    <>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="text-[15px] font-semibold text-ink">Weekly contest #{c.number}</span>
        <span className="text-[13px] text-ink-secondary">
          {istDateTime(c.startsAt)} · {c.participants} {c.participants === 1 ? "student" : "students"}
        </span>
      </span>
      <span className="shrink-0 text-right text-[14px]">
        {c.entry?.finished && c.entry.score !== null ? (
          <span className="font-semibold text-ink">
            {c.entry.score}/{c.questionCount}
            {c.entry.rank ? ` · ${ordinal(c.entry.rank)}` : ""}
          </span>
        ) : (
          <span className="text-ink-secondary">Didn&apos;t take part</span>
        )}
      </span>
    </>
  );
  const row = "flex min-h-11 items-center justify-between gap-4 px-1 py-3";
  return c.state === "closed" ? (
    <Link href={`${BASE}/${c.id}`} className={cn(row, "row-hover-tint no-underline")}>
      {body}
    </Link>
  ) : (
    <div className={row}>{body}</div>
  );
}

// ---- What to do now ----------------------------------------------------------------------------

function Rules({ c }: { c: ContestSummary }) {
  const minutes = Math.round(c.durationSeconds / 60);
  const rules = [
    `${c.questionCount} OIR reasoning questions, easy first and hard last.`,
    `${minutes} minutes. The timer keeps running if you leave the page.`,
    "One attempt. Your answers are saved as you go, and you can change any answer until you finish.",
    "Ranked by score, then by time taken.",
    "Your first name shows only if you joined the problem-set leaderboard; otherwise you appear as “Cadet”.",
    "Answers and worked solutions open when the contest closes.",
  ];
  return (
    <ol className="ruled flex flex-col">
      {rules.map((r, i) => (
        <li key={r} className="flex gap-3 py-3 text-[15px] leading-relaxed text-ink sm:gap-4 sm:py-3.5 sm:text-[16px]">
          <span aria-hidden="true" className="w-6 shrink-0 font-[family-name:var(--font-label)] text-ink-secondary">
            {String(i + 1).padStart(2, "0")}
          </span>
          {r}
        </li>
      ))}
    </ol>
  );
}

function CardHead({ label, title, id }: { label: string; title: string; id: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <p className="label-muted">{label}</p>
      <h2 id={id} className="text-[20px] font-bold text-ink sm:text-[24px]">
        {title}
      </h2>
    </div>
  );
}

function NowCard({ c, nowMs }: { c: ContestSummary | null; nowMs: number }) {
  const step = contestStep(c);
  if (!c || step === "none") {
    return (
      <section aria-label="This week" className={PANEL}>
        <EmptyState
          title="No contest this week"
          description="New contest questions are on their way. Keep practising in the problem set meanwhile."
          action={
            <Link href="/student/practice/problems" className="inline-flex min-h-11 items-center text-[14px] font-semibold text-brand-accent hover:underline">
              Open the problem set
            </Link>
          }
        />
      </section>
    );
  }
  const minutes = Math.round(c.durationSeconds / 60);

  if (step === "wait") {
    return (
      <section aria-labelledby="contest-now" className={cn(PANEL, "gap-5")}>
        <CardHead id="contest-now" label={`Opens ${until(c.startsAt, nowMs)}`} title={`${istDateTime(c.startsAt)} IST`} />
        <p className="text-[15px] text-ink-secondary">Open until {istDateTime(c.endsAt)} IST. Warm up with the problem set meanwhile.</p>
        <div className="flex flex-col gap-2">
          <h3 className="text-[16px] font-semibold text-ink">The rules</h3>
          <Rules c={c} />
        </div>
        <Link href="/student/practice/problems" className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] font-semibold text-brand-accent hover:underline">
          Open the problem set <ArrowRight aria-hidden="true" size={15} />
        </Link>
      </section>
    );
  }

  if (step === "start") {
    const closesSoon = secondsLeft(c.endsAt, nowMs) < c.durationSeconds;
    return (
      <section aria-labelledby="contest-now" className={cn(PANEL, "gap-5")}>
        <CardHead id="contest-now" label="Before you start" title="The rules" />
        <Rules c={c} />
        <form action={startContestAction} className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
          <input type="hidden" name="contestId" value={c.id} />
          <StartContestButton />
          <span className="text-[14px] text-ink-secondary max-sm:text-center">
            {closesSoon
              ? `The contest closes at ${istDateTime(c.endsAt)} IST, before a full ${minutes} minutes would end — you'd have less time.`
              : `The ${minutes} minutes begin when you press Start. ${c.participants} ${c.participants === 1 ? "student has" : "students have"} finished so far.`}
          </span>
        </form>
      </section>
    );
  }

  if (step === "resume") {
    const left = c.entry ? secondsLeft(c.entry.deadline, nowMs) : 0;
    return (
      <section aria-labelledby="contest-now" className={cn(PANEL, "gap-4")}>
        <CardHead id="contest-now" label="In progress" title={`${Math.ceil(left / 60)} minutes left`} />
        <p className="text-[15px] text-ink-secondary">
          Your timer is running. You&apos;ve answered {c.entry?.answered ?? 0} of {c.questionCount}, and your answers are saved.
        </p>
        <PrimaryLink href={`${BASE}/${c.id}`}>Resume</PrimaryLink>
      </section>
    );
  }

  const e = c.entry;
  if (step === "missed" || !e) {
    return (
      <section aria-labelledby="contest-now" className={cn(PANEL, "gap-4")}>
        <CardHead id="contest-now" label="Closed" title="This contest has closed" />
        <p className="text-[15px] text-ink-secondary">You didn&apos;t take part this time. The questions and worked solutions are open to everyone now.</p>
        <PrimaryLink href={`${BASE}/${c.id}`}>Review the questions</PrimaryLink>
      </section>
    );
  }

  return (
    <section aria-labelledby="contest-now" className={cn(PANEL, "gap-3")}>
      <CardHead id="contest-now" label="Your result" title={`Weekly contest #${c.number}`} />
      <dl className="ruled flex flex-col">
        <ResultRow label="Your score" value={`${e.score ?? 0} of ${c.questionCount}`} />
        <ResultRow label={c.state === "open" ? "Your rank so far" : "Your rank"} value={e.rank ? `${ordinal(e.rank)} of ${c.participants}` : "—"} />
        <ResultRow label="Time taken" value={e.seconds !== null ? clock(e.seconds) : "—"} sr={e.seconds !== null ? duration(e.seconds) : undefined} mono />
      </dl>
      {step === "await-results" ? (
        <p className="flex flex-wrap items-center gap-2 text-[14px] text-ink-secondary">
          <StatusTag label="Finished" tone="success" /> Answers and solutions open when the contest closes, {istDateTime(c.endsAt)} IST.
        </p>
      ) : (
        <PrimaryLink href={`${BASE}/${c.id}`}>Review your answers</PrimaryLink>
      )}
    </section>
  );
}

/** The last contest you finished, beside this week's. */
function LastResult({ c }: { c: ContestSummary }) {
  const e = c.entry;
  if (!e) return null;
  return (
    <aside aria-labelledby="contest-last" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
      <p className="label-muted">Your last result</p>
      <h2 id="contest-last" className="mb-1 text-[20px] font-bold text-ink">
        Contest #{c.number}
      </h2>
      <dl className="ruled flex flex-col">
        <ResultRow label="Score" value={`${e.score ?? 0} of ${c.questionCount}`} />
        <ResultRow label="Rank" value={e.rank ? `${ordinal(e.rank)} of ${c.participants}` : "—"} />
        <ResultRow label="Time" value={e.seconds !== null ? clock(e.seconds) : "—"} sr={e.seconds !== null ? duration(e.seconds) : undefined} mono />
      </dl>
      {c.state === "closed" && (
        <Link href={`${BASE}/${c.id}`} className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent hover:underline">
          Review your answers
        </Link>
      )}
    </aside>
  );
}

function ResultRow({ label, value, sr, mono = false }: { label: string; value: string; sr?: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-[15px] text-ink-secondary">{label}</dt>
      <dd className={mono ? "font-[family-name:var(--font-label)] text-[20px] text-ink tabular-nums" : "font-[family-name:var(--font-serif)] text-[22px] leading-tight font-bold text-ink sm:text-[24px]"}>
        {sr ? (
          <>
            <span aria-hidden="true">{value}</span>
            <span className="sr-only">{sr}</span>
          </>
        ) : (
          value
        )}
      </dd>
    </div>
  );
}

/** The screen's one filled action, as a link (audit item 18). */
function PrimaryLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Button asChild size="primary" className="w-full no-underline sm:w-fit">
      <Link href={href}>
        {children} <ArrowRight aria-hidden="true" size={16} />
      </Link>
    </Button>
  );
}

// ---- Ranking -----------------------------------------------------------------------------------

function Ranking({ rows }: { rows?: ContestRankingRow[] }) {
  if (!rows) return <p className="text-[14px] text-ink-secondary">We couldn&apos;t load the ranking. Please refresh the page.</p>;
  if (rows.length === 0) return <EmptyState title="No one has finished yet" description="Finished attempts appear here, ranked by score and time." />;
  return (
    <>
      {/* Phones: one stacked row per student (AGENTS.md §7.9: no table below 900px that can clip). */}
      <ol aria-label="Contest ranking" className="flex flex-col sm:hidden">
        {rows.map((r) => (
          <li key={`${r.rank}-${r.isMe}`} className={cn("flex min-h-[60px] items-center gap-3 rounded-control border-t border-(--rule) px-2.5 py-2", r.isMe && "tint-selected")}>
            <span className="w-11 shrink-0 text-[15px] font-semibold text-ink tabular-nums">{ordinal(r.rank)}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={cn("truncate text-[16px] text-ink", r.isMe && "font-semibold")}>
                {r.name}
                {r.isMe && " · You"}
              </span>
              <span className="text-[13px] text-ink-secondary">
                Score {r.score} · Time <Time seconds={r.seconds} />
              </span>
            </span>
          </li>
        ))}
      </ol>
      <div className="overflow-x-auto max-sm:hidden">
        <table className="w-full text-left text-[15px]">
          <caption className="sr-only">Contest ranking</caption>
          <thead>
            <tr className="label-muted">
              <th scope="col" className="w-24 border-b border-ink px-3 pb-2.5 font-medium">
                Rank
              </th>
              <th scope="col" className="border-b border-ink px-3 pb-2.5 font-medium">
                Cadet
              </th>
              <th scope="col" className="w-36 border-b border-ink px-3 pb-2.5 font-medium">
                Score
              </th>
              <th scope="col" className="w-36 border-b border-ink px-3 pb-2.5 font-medium">
                Time
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={`${r.rank}-${r.isMe}`} className={cn(r.isMe && "tint-selected")}>
                <td className="border-b border-(--rule) px-3 py-3.5 font-semibold text-ink tabular-nums">{ordinal(r.rank)}</td>
                <td className={cn("border-b border-(--rule) px-3 py-3.5 text-ink", r.isMe && "font-semibold")}>
                  {r.name}
                  {r.isMe && " (You)"}
                </td>
                <td className="border-b border-(--rule) px-3 py-3.5 text-ink tabular-nums">{r.score}</td>
                <td className="border-b border-(--rule) px-3 py-3.5 font-[family-name:var(--font-label)] text-ink">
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
