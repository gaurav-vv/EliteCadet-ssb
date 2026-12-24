import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { istDayKey } from "@/lib/server/sessions/validation";
import { MEETING_OPENS_MINUTES_BEFORE, sessionDisplayState, type SessionFilter, type SessionRecord } from "@/types/sessions";
import { IST_TIME, SessionMode, SessionStatus, audienceOf, dateParts, dayHeading, daysAway, timeRange } from "./session-parts";
import "@/styles/t123-sessions.css";

const FILTERS: [SessionFilter, string][] = [
  ["upcoming", "Upcoming"],
  ["past", "Past"],
  ["cancelled", "Cancelled"],
];

const LIST_TITLE: Record<SessionFilter, string> = { upcoming: "Coming up", past: "Past sessions", cancelled: "Cancelled sessions" };

/** Upcoming / Past / Cancelled, as links so each view is a shareable URL. */
export function SessionFilterLinks({ active }: { active: SessionFilter }) {
  return (
    <nav aria-label="Session filter" className="grid grid-cols-3 gap-2 sm:flex">
      {FILTERS.map(([value, label]) => (
        <Link key={value} href={value === "upcoming" ? "/student/sessions" : `/student/sessions?view=${value}`} aria-current={value === active ? "page" : undefined} className="sess-filter">
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** The one "do this first" card: the next session, with the screen's only filled button. */
export function NextSessionCard({ session: s, nowIso }: { session: SessionRecord; nowIso: string }) {
  const live = sessionDisplayState(s) === "live";
  const d = dateParts(s.startsAt);
  const opens = new Date(Date.parse(s.startsAt) - MEETING_OPENS_MINUTES_BEFORE * 60_000);
  const meta = [timeRange(s), s.mentorName ? `with ${s.mentorName}` : null, audienceOf(s), s.meetingKind ? "Live video room" : s.mode === "online" ? "Online" : (s.location ?? "In person")].filter(Boolean).join(" · ");
  return (
    <section aria-labelledby="next-session" className="do-first flex gap-6 rounded-panel p-4 sm:p-7">
      <div aria-hidden="true" className="sess-date hidden w-[76px] flex-none py-2.5 text-center sm:block">
        <p className="eyebrow" data-tone="warm">{d.weekday}</p>
        <p className="font-[family-name:var(--font-serif)] text-[28px] leading-tight font-bold text-ink">{d.day}</p>
        <p className="eyebrow" data-tone="warm">{d.month}</p>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="eyebrow" data-tone="warm">
          {live ? "Live now" : `Next up · ${daysAway(s.startsAt, nowIso)}`}
          <span className="sm:hidden"> · {d.weekday} {d.day} {d.month}</span>
        </p>
        <h2 id="next-session" className="text-[21px] leading-snug font-bold text-ink sm:text-[24px]">
          {s.title}
        </h2>
        <p className="text-[15px] text-ink-secondary">{meta}</p>
        {s.meetingKind && <p className="text-[15px] text-ink">{live ? "Your mentor has started. Open the session to join." : `The room opens at ${IST_TIME.format(opens)}.`}</p>}
        <Button asChild size="primary" className="mt-1.5 w-full no-underline sm:w-fit">
          <Link href={`/student/sessions/${s.id}`}>
            Open the session
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </Button>
      </div>
    </section>
  );
}

/** The agenda: sessions grouped by IST day on ruled rows, each with time, mode and status (dot + words). */
export function StudentSessionAgenda({ sessions, filter }: { sessions: SessionRecord[]; filter: SessionFilter }) {
  const days = new Map<string, SessionRecord[]>();
  for (const s of sessions) {
    const key = istDayKey(s.startsAt);
    days.set(key, [...(days.get(key) ?? []), s]);
  }
  return (
    <section aria-labelledby="agenda-heading" className="flex flex-col rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:px-8 sm:pt-7 sm:pb-3">
      <div className="mb-1 flex flex-col gap-1.5">
        <p className="label-muted">
          Agenda · {sessions.length} {sessions.length === 1 ? "session" : "sessions"}
        </p>
        <h2 id="agenda-heading" className="text-[20px] font-bold text-ink sm:text-[22px]">
          {LIST_TITLE[filter]}
        </h2>
      </div>
      {sessions.length === 0 ? (
        <EmptyState
          icon={<CalendarClock aria-hidden="true" size={22} />}
          title={filter === "upcoming" ? "No upcoming sessions" : "Nothing here"}
          description={filter === "upcoming" ? "When your mentor schedules one, it appears here." : "Nothing to show for this view."}
        />
      ) : (
        [...days.entries()].map(([key, list]) => (
          <div key={key}>
            <h3 className="sess-day label-muted">{dayHeading(list[0].startsAt)}</h3>
            <ul className="ruled">
              {list.map((s) => (
                <li key={s.id} className="relative flex flex-col gap-1.5 py-4 sm:flex-row sm:items-start sm:gap-6 sm:py-[18px]">
                  <div className="flex items-baseline justify-between gap-3 sm:contents">
                    <p className="text-[15px] font-semibold text-ink sm:w-[150px] sm:flex-none">{timeRange(s)}</p>
                    <SessionStatus state={sessionDisplayState(s)} className="inline-flex items-center gap-2 text-[13px] whitespace-nowrap text-ink sm:order-last sm:text-[14px]" />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <Link href={`/student/sessions/${s.id}`} className="text-[16px] font-semibold text-ink no-underline after:absolute after:inset-0 hover:underline sm:text-[17px]">
                      {s.title}
                    </Link>
                    <p className="text-[14px] text-ink-secondary">{[s.mentorName ? `with ${s.mentorName}` : null, audienceOf(s)].filter(Boolean).join(" · ")}</p>
                    <SessionMode s={s} />
                    {s.status === "cancelled" && s.cancelReason && <p className="text-[14px] text-ink">Cancelled: {s.cancelReason}</p>}
                    {!s.meetingKind && s.mode === "online" && s.meetingUrl && s.status === "scheduled" && (
                      <a href={s.meetingUrl} target="_blank" rel="noopener noreferrer" className="relative z-10 inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent">
                        Join meeting <span className="sr-only">(opens in a new tab)</span>
                      </a>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}
