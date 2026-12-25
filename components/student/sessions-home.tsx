import Link from "next/link";
import { ArrowRight, CalendarClock, Link2, MapPin, Video } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ProgressRing } from "@/components/charts/progress-ring";
import { CalendarLeaf } from "@/components/charts/small-visuals";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatIstDay, formatIstTimeRange } from "@/lib/server/sessions/validation";
import { inDays, sessionWhen } from "@/lib/student/home-format";
import { attendanceOf, nextSession, weekStrip } from "@/lib/student/sessions";
import { sessionDisplayState, type SessionDisplayState, type SessionFilter, type SessionRecord } from "@/types/sessions";

// The student's Sessions tab (Field Manual, T123, owner-approved 2026-12-24): attendance, the next
// session, the next seven days, and every session as a dated card. All from the sessions the
// student can already see; attendance is the present/absent count the mentor has marked.

const panel = "flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8";
const STATUS: Record<SessionDisplayState, { label: string; dot: string; text: string }> = {
  scheduled: { label: "Scheduled", dot: "bg-brand-accent", text: "text-brand-accent" },
  live: { label: "Live now", dot: "bg-success", text: "text-ink" },
  completed: { label: "Completed", dot: "bg-success", text: "text-ink" },
  cancelled: { label: "Cancelled", dot: "bg-danger", text: "text-ink" },
};
const TABS: [SessionFilter, string][] = [
  ["upcoming", "Upcoming"],
  ["past", "Past"],
  ["cancelled", "Cancelled"],
];
const EMPTY: Record<SessionFilter, { title: string; description: string }> = {
  upcoming: { title: "No upcoming sessions", description: "When your mentor schedules one, it appears here." },
  past: { title: "No past sessions yet", description: "Sessions you have had appear here." },
  cancelled: { title: "No cancelled sessions", description: "Sessions your mentor cancels appear here." },
};

interface Props {
  /** Upcoming sessions, for the next session and the week strip; undefined when they failed to load. */
  upcoming?: SessionRecord[];
  /** Sessions for the chosen tab; undefined when they failed to load. */
  list?: SessionRecord[];
  error?: string;
  filter: SessionFilter;
  present: number | null;
  absent: number | null;
  nowIso: string;
  noAcademy: boolean;
  email: string | null;
}

export function SessionsHome({ upcoming, list, error, filter, present, absent, nowIso, noAcademy, email }: Props) {
  if (noAcademy && (list ?? []).length === 0 && (upcoming ?? []).length === 0 && !error) return <NoAcademy email={email} />;
  const att = present !== null && absent !== null ? attendanceOf(present, absent) : null;
  return (
    <div className="field-manual flex flex-col gap-6 pb-10 sm:gap-8">
      <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">Step 3 · With your mentor</p>
          <h1 className="text-[30px] leading-tight font-bold text-ink sm:text-[40px]">Sessions</h1>
          <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Your batch&apos;s sessions with your mentor. Join the room up to 15 minutes early. Times are in IST.</p>
        </div>
        <Attendance att={att} />
      </div>
      <NextUp upcoming={upcoming} nowIso={nowIso} />
      <section aria-labelledby="all-title" className={panel}>
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1.5">
            <p className="eyebrow">All sessions</p>
            <h2 id="all-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
              {filter === "upcoming" && list?.length === 0 ? "Sessions will appear here" : "Your sessions"}
            </h2>
          </div>
          <nav aria-label="Session filter" className="flex gap-2.5">
            {TABS.map(([value, label]) => (
              <Link
                key={value}
                href={value === "upcoming" ? "/student/sessions" : `/student/sessions?view=${value}`}
                aria-current={value === filter ? "page" : undefined}
                className={`inline-flex min-h-11 items-center rounded-pill border px-3.5 text-[15px] font-semibold no-underline sm:px-5 ${value === filter ? "border-brand-accent bg-brand-accent text-white" : "border-hairline bg-white text-ink-secondary hover:text-ink"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
        </div>
        {!list ? (
          <RetryErrorState message={error ?? "We couldn't load your sessions. Please try again."} />
        ) : list.length === 0 ? (
          <EmptyState icon={<CalendarClock aria-hidden="true" size={22} />} title={EMPTY[filter].title} description={EMPTY[filter].description} />
        ) : (
          <ul className="flex flex-col gap-3">
            {list.map((s) => (
              <SessionCard key={s.id} s={s} nowIso={nowIso} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function Attendance({ att }: { att: ReturnType<typeof attendanceOf> }) {
  return (
    <div className="flex items-center gap-5 rounded-panel border border-l-4 border-hairline border-l-ink bg-white px-5 py-4 sm:px-6 sm:py-5">
      {att ? (
        <>
          <ProgressRing pct={att.pct} size={88} stroke={10} label={`Attended ${att.attended} of ${att.total} sessions`}>
            <span className="text-[19px]">{att.pct}%</span>
          </ProgressRing>
          <div className="flex flex-col gap-0.5">
            <p className="text-[16px] font-semibold text-ink">
              Attended {att.attended} of {att.total}
            </p>
            <p className="text-[14px] text-ink-secondary">sessions so far</p>
          </div>
        </>
      ) : (
        <p className="text-[14px] leading-relaxed text-ink-secondary">Your attendance appears here after your first session.</p>
      )}
    </div>
  );
}

function NextUp({ upcoming, nowIso }: { upcoming?: SessionRecord[]; nowIso: string }) {
  const next = upcoming ? nextSession(upcoming, nowIso) : null;
  const strip = upcoming ? weekStrip(upcoming, nowIso) : null;
  return (
    <section aria-labelledby="next-title" className={panel}>
      <div className="flex flex-col gap-1.5">
        <p className="label-muted">Coming up</p>
        <h2 id="next-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          Your next session
        </h2>
      </div>
      {!upcoming ? (
        <RetryErrorState message="We couldn't load your next session. Please try again." />
      ) : !next ? (
        <div className="do-first flex flex-col gap-2.5 p-5 sm:p-7">
          <p className="label-warm">Nothing booked yet</p>
          <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[22px]">Your mentor will schedule the next session</p>
          <p className="text-[15px] leading-relaxed text-ink-secondary">Until then, practise on your own. Sessions appear here as soon as one is added for your batch.</p>
          <Button asChild size="primary" className="mt-1 w-full no-underline sm:w-fit">
            <Link href="/student/practice">
              Go to Practice
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </Button>
        </div>
      ) : (
        <div className="do-first flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-7">
          <CalendarLeaf iso={next.startsAt} />
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <p className="label-warm">1 · Next up{inDays(next.startsAt, nowIso) ? ` · ${inDays(next.startsAt, nowIso)}` : ""}</p>
            <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[24px]">{next.title}</p>
            <p className="text-[15px] leading-relaxed text-ink-secondary">
              {sessionWhen(next.startsAt, next.endsAt)} IST{next.mentorName ? ` · with ${next.mentorName}` : ""}
              <br />
              {where(next)} · {audience(next)}
            </p>
            <Button asChild size="primary" className="w-full no-underline sm:w-fit">
              <Link href={`/student/sessions/${next.id}`}>
                {sessionDisplayState(next) === "live" ? "Join the room" : "See details"}
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </Button>
            {next.meetingKind && <p className="text-[13px] text-ink-secondary">The room opens 15 minutes before the start.</p>}
          </div>
        </div>
      )}
      {strip && (
        <div className="flex flex-col gap-3.5 border-t border-(--rule) pt-5">
          <p className="label-muted">The next seven days</p>
          <ol className="flex justify-between gap-1.5" aria-label="The next seven days">
            {strip.map((d) => (
              <li key={d.day} className="flex flex-col items-center gap-1.5" aria-label={`${d.day}${d.hasSession ? ", has a session" : ""}${d.today ? ", today" : ""}`}>
                <span aria-hidden="true" className="font-[family-name:var(--font-label)] text-[11px] text-ink-secondary">
                  {d.weekday}
                </span>
                <span aria-hidden="true" className={`flex size-9 items-center justify-center rounded-full border text-[15px] font-semibold sm:size-11 sm:text-[16px] ${d.today ? "border-brand-accent bg-brand-accent text-white" : "border-hairline bg-white text-ink"}`}>
                  {d.num}
                </span>
                <span aria-hidden="true" className={`size-[7px] rounded-full ${d.hasSession ? "bg-(--accent-warm)" : "bg-transparent"}`} />
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}

function audience(s: SessionRecord): string {
  return s.meetingKind === "one_to_one" ? "one-to-one" : s.forWholeBatch ? "whole batch" : `${s.participantIds.length} selected ${s.participantIds.length === 1 ? "student" : "students"}`;
}
function where(s: SessionRecord): string {
  return s.meetingKind ? "Live video room" : s.mode === "online" ? "Online" : (s.location ?? "Offline");
}

function SessionCard({ s, nowIso }: { s: SessionRecord; nowIso: string }) {
  const st = STATUS[sessionDisplayState(s)];
  const state = sessionDisplayState(s);
  const Icon = s.meetingKind ? Video : s.mode === "online" ? Link2 : MapPin;
  const when = state === "scheduled" || state === "live" ? inDays(s.startsAt, nowIso) : "";
  return (
    <li>
      <Link href={`/student/sessions/${s.id}`} aria-label={`${s.title}, ${formatIstDay(s.startsAt)}, ${st.label}`} className="flex items-center gap-4 rounded-card border border-hairline bg-white px-4 py-4 no-underline sm:gap-5 sm:px-6 sm:py-5">
        <CalendarLeaf iso={s.startsAt} />
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="text-[16px] leading-snug font-semibold text-ink sm:text-[17px]">{s.title}</span>
          <span className="text-[14px] leading-snug text-ink-secondary">
            {formatIstTimeRange(s.startsAt, s.endsAt)}
            {s.mentorName ? ` · with ${s.mentorName}` : ""}
          </span>
          <span className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
            <Icon aria-hidden="true" size={15} className="shrink-0" />
            {where(s)}
            {s.endedEarly ? " · ended early" : ""} · {audience(s)}
          </span>
          {s.status === "cancelled" && s.cancelReason && <span className="text-[13px] text-ink">Cancelled: {s.cancelReason}</span>}
          <span className="flex items-center gap-2 sm:hidden">
            <Status st={st} />
            {when && <span className="text-[13px] text-ink-secondary">· {when}</span>}
          </span>
        </span>
        <span className="hidden flex-col items-end gap-2 sm:flex">
          <Status st={st} />
          {when && <span className="text-[13px] text-ink-secondary">{when}</span>}
        </span>
      </Link>
    </li>
  );
}

function Status({ st }: { st: { label: string; dot: string; text: string } }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap ${st.text}`}>
      <span aria-hidden="true" className={`size-2 rounded-full ${st.dot}`} />
      {st.label}
    </span>
  );
}

function NoAcademy({ email }: { email: string | null }) {
  return (
    <div className="field-manual flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Step 3 · Live sessions</p>
        <h1 className="text-[30px] leading-tight font-bold text-ink sm:text-[40px]">Sessions</h1>
        <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary">Live sessions with a mentor, for students in an academy. Times are in IST.</p>
      </div>
      {/* wrap-anywhere: a long email address must never push the page sideways at 375px. */}
      <section className={`${panel} wrap-anywhere`}>
        <EmptyState
          icon={<CalendarClock aria-hidden="true" size={22} />}
          title="Sessions come with an academy"
          description={`You're preparing on your own, so there are no mentor sessions here.${email ? ` If you join an academy, they can add you with ${email}.` : ""}`}
          action={
            <Link href="/student/practice" className="inline-flex min-h-11 items-center text-[13px] font-medium text-brand-accent underline-offset-4 hover:underline">
              Keep practising
            </Link>
          }
        />
      </section>
    </div>
  );
}
