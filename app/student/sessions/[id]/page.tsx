import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarDays, ChevronLeft, Clock, MapPin, ShieldCheck, UserRound, Users } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { IST_TIME, SessionStatus, audienceOf, dayFull, minutesOf, timeRange } from "@/components/student/sessions/session-parts";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { getMeetingView, type JoinState, type MeetingView } from "@/lib/server/meetings/service";
import { getMyStudentSession } from "@/lib/server/sessions/service";
import { MEETING_OPENS_MINUTES_BEFORE, sessionDisplayState, type SessionRecord } from "@/types/sessions";
import "@/styles/t123-sessions.css";

export const metadata: Metadata = { title: "Session" };

const DAY_SHORT = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });

// What the room card says for each server-decided join state (the room itself re-checks).
const JOIN_COPY: Record<Exclude<JoinState, "open">, { title: string; text: string }> = {
  too_early: { title: "The room isn't open yet", text: `The room opens ${MEETING_OPENS_MINUTES_BEFORE} minutes before the start.` },
  waiting_for_mentor: { title: "The room is open", text: "Waiting for your mentor to start. You can wait in the room." },
  ended: { title: "This meeting has ended", text: "It's in your past sessions now." },
  cancelled: { title: "This meeting was cancelled", text: "Check your sessions for the reason and what's next." },
  removed: { title: "You can't rejoin this meeting", text: "Your mentor removed you from this meeting." },
  not_configured: { title: "Video meetings aren't set up yet", text: "Video meetings aren't set up on this server yet." },
};

// A session the student can see (RLS); any other id is "not found".
export default async function StudentSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getMyStudentSession(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        <BackLink />
        <RetryErrorState message={result.error?.message ?? "We couldn't load this session. Please try again."} />
      </div>
    );
  }
  const viewResult = result.data.meetingKind ? await getMeetingView(id) : null;
  const view = viewResult?.ok && viewResult.data ? viewResult.data : null;
  const s = view ? view.session : result.data;
  const state = sessionDisplayState(s);
  const who = s.meetingKind === "one_to_one" ? "One-to-one" : [audienceOf(s), s.batchName, view?.audienceCount != null ? `${view.audienceCount} ${view.audienceCount === 1 ? "student" : "students"}` : null].filter(Boolean).join(" · ");

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <BackLink />
      <header className="-mt-2 flex flex-col gap-2 sm:-mt-3 sm:gap-2.5">
        <p className="eyebrow">
          {DAY_SHORT.format(new Date(s.startsAt))} · {s.meetingKind ? "Live video room" : audienceOf(s)}
        </p>
        <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">{s.title}</h1>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-ink-secondary sm:text-[16px]">
          <SessionStatus state={state} className="inline-flex items-center gap-2 font-semibold text-ink" />
          <span>{[timeRange(s), s.mentorName ? `with ${s.mentorName}` : null, audienceOf(s)].filter(Boolean).join(" · ")}</span>
        </div>
      </header>

      <div className="grid items-start gap-5 sm:gap-8 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-5 sm:gap-8 lg:col-span-2">
          {s.status === "cancelled" && (
            <section aria-labelledby="cancelled" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
              <h2 id="cancelled" className="text-[21px] font-bold text-ink">
                This session was cancelled
              </h2>
              {s.cancelReason && <p className="text-[15px] text-ink">Cancelled: {s.cancelReason}</p>}
            </section>
          )}
          {s.meetingKind && view && <RoomCard session={s} view={view} />}
          {s.meetingKind && viewResult && !viewResult.ok && <RetryErrorState message={viewResult.error?.message ?? "We couldn't check the meeting room. Please try again."} />}
          {!s.meetingKind && s.status === "scheduled" && <WhereCard session={s} />}
          {s.description && (
            <section aria-labelledby="about" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
              <p className="label-muted">From your mentor</p>
              <h2 id="about" className="text-[20px] font-bold text-ink sm:text-[22px]">
                About this session
              </h2>
              <p className="max-w-[680px] text-[15px] leading-relaxed whitespace-pre-line text-ink sm:text-[16px]">{s.description}</p>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-5 sm:gap-8">
          <section aria-labelledby="details" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
            <h2 id="details" className="label-muted">
              Session details
            </h2>
            <dl className="ruled">
              <Detail icon={<CalendarDays aria-hidden="true" size={18} />} term="Date" value={dayFull(s.startsAt)} />
              <Detail icon={<Clock aria-hidden="true" size={18} />} term="Time" value={`${timeRange(s)} (${minutesOf(s)} min)`} />
              <Detail icon={<UserRound aria-hidden="true" size={18} />} term="Host" value={s.mentorName ? `${s.mentorName}, your mentor` : "Your mentor"} />
              <Detail icon={<Users aria-hidden="true" size={18} />} term="Who" value={who} />
              {!s.meetingKind && <Detail icon={<MapPin aria-hidden="true" size={18} />} term="Where" value={s.mode === "online" ? "Online" : (s.location ?? "In person")} />}
            </dl>
          </section>
          {s.meetingKind && (
            <section aria-label="Your place in this session" className="tint-selected flex gap-3 rounded-panel border border-hairline px-4 py-4 sm:p-6">
              <ShieldCheck aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-brand-accent" />
              <div className="flex flex-col gap-1">
                <p className="text-[15px] font-semibold text-ink">{s.meetingKind === "one_to_one" ? "This meeting is just for you" : "You are in this batch"}</p>
                <p className="text-[14px] text-ink-secondary">{s.meetingKind === "one_to_one" ? "A private session with your mentor." : "Every student in the batch can join. No separate invitation needed."}</p>
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/student/sessions" className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] text-ink-secondary no-underline hover:text-ink">
      <ChevronLeft aria-hidden="true" size={18} />
      Sessions
    </Link>
  );
}

function Detail({ icon, term, value }: { icon: React.ReactNode; term: string; value: string }) {
  return (
    <div className="flex gap-3 py-3">
      <span className="mt-0.5 shrink-0 text-ink-secondary">{icon}</span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <dt className="text-[13px] text-ink-secondary">{term}</dt>
        <dd className="text-[15px] text-ink">{value}</dd>
      </div>
    </div>
  );
}

// The live room: whether you can go in now (decided by the server), the joining steps, and what happened.
function RoomCard({ session: s, view }: { session: SessionRecord; view: MeetingView }) {
  const { join } = view;
  const live = s.status === "scheduled" && Boolean(s.actualStartedAt) && !s.actualEndedAt;
  const open = join === "open";
  const waiting = join === "waiting_for_mentor" || join === "too_early";
  const scheduled = s.status === "scheduled" && !s.actualEndedAt;
  const required = Math.ceil(minutesOf(s) * 0.75);
  const host = s.mentorName ? s.mentorName.split(" ")[0] : "Your mentor";
  const intro = s.meetingKind === "one_to_one" ? "Your mentor will see and hear you." : "You'll join listening. Raise your hand to speak.";
  const steps = [
    { title: "Room opened", text: join === "too_early" ? `Opens at ${IST_TIME.format(new Date(view.opensAt))}` : `${IST_TIME.format(new Date(view.opensAt))} · done`, done: join !== "too_early" },
    { title: `${host} started`, text: s.actualStartedAt ? `${IST_TIME.format(new Date(s.actualStartedAt))} · done` : "Not started yet", done: Boolean(s.actualStartedAt) },
    { title: "Join and stay", text: `${required} min in the room counts as present`, done: false },
  ];

  return (
    <section aria-labelledby="room-heading" className={open ? "do-first flex flex-col gap-4 rounded-panel p-4 sm:gap-5 sm:p-8" : "flex flex-col gap-4 rounded-panel border border-hairline bg-white p-4 sm:gap-5 sm:p-8"}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow" data-tone={open ? "warm" : "muted"}>
            {open ? "Do this now · Live video room" : "Live video room"}
          </p>
          <h2 id="room-heading" className="text-[21px] font-bold text-ink sm:text-[24px]">
            {open ? "Your mentor has started. Join now." : JOIN_COPY[join as Exclude<JoinState, "open">].title}
          </h2>
          <p className="text-[15px] text-ink-secondary">{open || waiting ? intro : JOIN_COPY[join as Exclude<JoinState, "open">].text}</p>
          {waiting && <p className="text-[15px] text-ink">{JOIN_COPY[join as "too_early" | "waiting_for_mentor"].text}</p>}
        </div>
        {(open || waiting) && (
          <Button asChild size="primary" className="w-full shrink-0 no-underline sm:w-fit">
            <Link href={`/student/sessions/${s.id}/room`}>
              {open ? "Join meeting" : "Open waiting room"}
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </Button>
        )}
      </div>
      {scheduled && (
        <ol aria-label="Joining steps" className="sess-rule flex flex-col border-t sm:flex-row sm:gap-6 sm:pt-5">
          {steps.map((step, i) => (
            <li key={step.title} className="sess-rule flex items-center gap-3 border-b py-2.5 last:border-b-0 sm:flex-1 sm:items-start sm:border-b-0 sm:py-0">
              <StepCircle n={i + 1} size="sm" tone={step.done ? "done" : "default"} />
              <span className="flex flex-col gap-0.5">
                <span className="text-[15px] font-semibold text-ink">
                  {step.title}
                  {step.done && <span className="sr-only"> (done)</span>}
                </span>
                <span className="text-[14px] text-ink-secondary">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
      )}
      {(s.actualStartedAt || s.actualEndedAt) && (
        <dl className="sess-rule grid grid-cols-3 gap-4 border-t pt-4">
          <div>
            <dt className="text-[13px] text-ink-secondary">Started</dt>
            <dd className="text-[15px] font-semibold text-ink">{s.actualStartedAt ? IST_TIME.format(new Date(s.actualStartedAt)) : "—"}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-ink-secondary">Ended</dt>
            <dd className="text-[15px] font-semibold text-ink">{s.actualEndedAt ? `${IST_TIME.format(new Date(s.actualEndedAt))}${s.endedEarly ? " (early)" : ""}` : live ? "In progress" : "—"}</dd>
          </div>
          <div>
            <dt className="text-[13px] text-ink-secondary">Duration</dt>
            <dd className="text-[15px] font-semibold text-ink">{s.actualStartedAt && s.actualEndedAt ? `${Math.round((Date.parse(s.actualEndedAt) - Date.parse(s.actualStartedAt)) / 60_000)} min` : "—"}</dd>
          </div>
        </dl>
      )}
      <p className="text-[14px] text-ink-secondary">Meetings are not recorded. Only the people invited can join.</p>
    </section>
  );
}

// A session without a live room: the pasted meeting link, or where to go.
function WhereCard({ session: s }: { session: SessionRecord }) {
  const online = s.mode === "online";
  return (
    <section aria-labelledby="where" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
      <p className="label-muted">{online ? "Online" : "In person"}</p>
      <h2 id="where" className="text-[21px] font-bold text-ink">
        {online ? "How to join" : "Where to go"}
      </h2>
      {online ? (
        s.meetingUrl ? (
          <Button asChild size="primary" className="w-full no-underline sm:w-fit">
            <a href={s.meetingUrl} target="_blank" rel="noopener noreferrer">
              Join meeting <span className="sr-only">(opens in a new tab)</span>
              <ArrowRight aria-hidden="true" size={16} />
            </a>
          </Button>
        ) : (
          <p className="text-[15px] text-ink-secondary">Your mentor hasn&apos;t added a meeting link yet.</p>
        )
      ) : (
        <p className="text-[15px] text-ink">{s.location ?? "In person"}</p>
      )}
    </section>
  );
}
