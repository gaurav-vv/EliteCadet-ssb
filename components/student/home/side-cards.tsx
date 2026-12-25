import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { ArrowRight, MessagesSquare, Route } from "lucide-react";
import { CalendarLeaf, SegmentBar, WeekDots } from "@/components/charts/small-visuals";
import { RetryLink } from "@/components/student/retry-link";
import { Button } from "@/components/ui/button";
import { istDay } from "@/lib/problems/catalog";
import { ago, inDays, sessionWhen } from "@/lib/student/home-format";
import type { ActivityEntry, StudentDashboard } from "@/types/dashboards";
import type { SessionRecord } from "@/types/sessions";

const card = "flex flex-col gap-3 rounded-panel border border-hairline bg-white p-5 sm:p-6";

export function NextSessionCard({ session, nowIso }: { session: SessionRecord; nowIso: string }) {
  const when = inDays(session.startsAt, nowIso);
  const where = session.meetingKind ? "Live video room" : session.mode === "online" ? "Online" : (session.location ?? "In person");
  return (
    <section aria-labelledby="next-session-title" className={card}>
      <div className="flex items-center justify-between gap-3">
        <h2 id="next-session-title" className="label-muted">
          Next session
        </h2>
        {when && <span className="text-[13px] font-semibold text-brand-accent">{when}</span>}
      </div>
      <div className="flex gap-4">
        <CalendarLeaf iso={session.startsAt} />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-[family-name:var(--font-serif)] text-[19px] leading-snug font-bold text-ink">{session.title}</p>
          <p className="text-[14px] leading-relaxed text-ink-secondary">
            {sessionWhen(session.startsAt, session.endsAt)}
            <br />
            {session.mentorName ? `With ${session.mentorName} · ` : ""}
            {where}
          </p>
        </div>
      </div>
      <Button asChild size="primary" variant="outline" className="w-fit no-underline border-brand-accent bg-white text-brand-accent hover:bg-(--tint-selected) hover:text-brand-accent">
        <Link href={`/student/sessions/${session.id}`}>See details</Link>
      </Button>
    </section>
  );
}

const NOT_LOADED = "—";

interface Row {
  label: string;
  /** The number to show; null when there is none yet or it failed. */
  value: string | null;
  note?: string;
  failed?: boolean;
  /** A small visual under the number, drawn from the same value. */
  extra?: React.ReactNode;
}

function rows(d: StudentDashboard, nowIso: string): Row[] {
  const streak: Row =
    d.streakDays === null
      ? { label: "Practice streak", value: null, failed: true }
      : d.streakDays === 0
        ? { label: "Practice streak", value: null, note: "Answer one question to start a streak." }
        : { label: "Practice streak", value: d.streakDays === 1 ? "1 day" : `${d.streakDays} days`, extra: <WeekDots streak={d.streakDays} today={istDay(nowIso)} /> };
  let second: Row;
  if (d.hasAcademy) {
    const n = d.summary.reviewedCount;
    second = n === 0 ? { label: "Reviews from your mentor", value: null, note: "Submit an assessment to get your first review." } : { label: n === 1 ? "Review from your mentor" : "Reviews from your mentor", value: String(n) };
  } else if (d.problemsSolved === null) {
    second = { label: "Problems solved", value: null, failed: true };
  } else {
    const n = d.problemsSolved;
    second = n === 0 ? { label: "Problems solved", value: null, note: "Try today's problem in the Practice tab." } : { label: n === 1 ? "Problem solved" : "Problems solved", value: String(n) };
  }
  const label = "Areas strong or improving";
  let third: Row;
  if (!d.readiness) third = { label, value: null, failed: true };
  else {
    const dims = d.readiness.dimensions;
    if (dims.length === 0 || dims.every((x) => x.state === "not_enough_evidence")) third = { label, value: null, note: "Finish your starting-point check and some practice to see this." };
    else {
      const on = dims.filter((x) => x.state === "strong" || x.state === "improving").length;
      third = { label, value: `${on} of ${dims.length}`, extra: <SegmentBar on={on} total={dims.length} label={`${on} of ${dims.length} areas strong or improving`} /> };
    }
  }
  return [streak, second, third];
}

// Three numbers. A number that failed to load says so with a retry; one with nothing behind it yet
// says what starts it, never a 0 that reads like a score.
export function NumbersCard({ d, nowIso }: { d: StudentDashboard; nowIso: string }) {
  const list = rows(d, nowIso);
  return (
    <section aria-labelledby="numbers-title" className={card}>
      <h2 id="numbers-title" className="label-muted">
        Your numbers
      </h2>
      <dl className="flex flex-col">
        {list.map((r) => (
          <div key={r.label} className="flex flex-col gap-3 border-(--rule) py-3.5 not-first:border-t first:pt-0">
            <div className="flex items-baseline justify-between gap-4">
              <dt className="min-w-0 text-[15px] leading-snug text-ink-secondary">{r.label}</dt>
              <dd className="m-0 text-right">
                {r.value !== null ? (
                  <span className="font-[family-name:var(--font-serif)] text-[24px] font-bold whitespace-nowrap text-ink">{r.value}</span>
                ) : r.failed ? (
                  <span className="flex flex-wrap items-center justify-end gap-x-2 text-[13px] text-ink-secondary">
                    {NOT_LOADED} Couldn&apos;t load. <RetryLink />
                  </span>
                ) : null}
              </dd>
            </div>
            {r.value === null && !r.failed && <p className="-mt-1 text-[13px] text-ink-secondary">{r.note}</p>}
            {r.extra}
          </div>
        ))}
      </dl>
    </section>
  );
}

export function RecentCard({ items, nowIso }: { items: ActivityEntry[]; nowIso: string }) {
  return (
    <section aria-labelledby="recent-title" className={card}>
      <h2 id="recent-title" className="label-muted">
        Recently
      </h2>
      {items.length === 0 ? (
        <p className="text-[14px] text-ink-secondary">Nothing yet. Your first submission will show up here.</p>
      ) : (
        <ul className="flex flex-col">
          {items.map((a) => (
            <li key={a.id} className="flex flex-col gap-0.5 border-b border-(--rule) py-3 first:pt-0 last:border-b-0 last:pb-0">
              <Link href={a.href} className="text-[15px] font-semibold text-ink no-underline hover:underline">
                {a.title}
              </Link>
              <span className="text-[13px] text-ink-secondary">
                {ago(a.at, nowIso)} · {a.detail}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function HelpLinks() {
  const link = "flex min-h-14 items-center gap-3.5 py-2 text-[15px] font-semibold text-ink no-underline hover:underline";
  return (
    <nav aria-label="More help" className="rounded-panel border border-hairline bg-white px-5 py-1 sm:px-6">
      <ul className="flex flex-col">
        <li className="border-b border-(--rule)">
          <Link href="/student/mentor" className={link}>
            <MessagesSquare aria-hidden="true" size={22} className="shrink-0 text-brand-accent" />
            <span className="flex flex-col">
              Ask the AI Mentor
              <span className="text-[13px] font-normal text-ink-secondary">Questions about the SSB or your plan</span>
            </span>
            <ArrowRight aria-hidden="true" size={16} className="ml-auto text-brand-accent" />
          </Link>
        </li>
        <li>
          <Link href="/student/roadmap" className={link}>
            <Route aria-hidden="true" size={22} className="shrink-0 text-brand-accent" />
            <span className="flex flex-col">
              Your plan
              <span className="text-[13px] font-normal text-ink-secondary">Where you are and what comes next</span>
            </span>
            <ArrowRight aria-hidden="true" size={16} className="ml-auto text-brand-accent" />
          </Link>
        </li>
      </ul>
    </nav>
  );
}
