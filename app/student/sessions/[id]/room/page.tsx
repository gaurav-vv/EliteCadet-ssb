import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MeetingRoom } from "@/components/meetings/meeting-room";
import { IST_TIME, SessionStatus, minutesOf, timeRange } from "@/components/student/sessions/session-parts";
import { getMeetingView } from "@/lib/server/meetings/service";
import { sessionDisplayState } from "@/types/sessions";
import "@/styles/t123-sessions.css";

export const metadata: Metadata = { title: "Meeting room" };

const DAY_SHORT = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });

// The student's room. Who may enter, and when, is decided by getMeetingView on
// the server (anyone outside the meeting gets a 404); the media token comes
// only from joinMeetingAction inside MeetingRoom, which re-checks everything.
export default async function StudentMeetingRoomPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const backHref = `/student/sessions/${id}`;
  const view = await getMeetingView(id);
  if (!view.ok && view.error?.code === "not_found") notFound();
  if (!view.ok || !view.data) {
    return (
      <div className="flex flex-col gap-6">
        <BackButton href={backHref} />
        <RetryErrorState message={view.error?.message ?? "We couldn't load this meeting. Please try again."} />
      </div>
    );
  }
  const { session: s, viewer, join, opensAt, audienceCount } = view.data;
  const minutes = minutesOf(s);
  const state = sessionDisplayState(s);
  const who = s.meetingKind === "one_to_one" ? "One-to-one" : `Whole batch${audienceCount !== null ? ` · ${audienceCount} ${audienceCount === 1 ? "student" : "students"}` : ""}`;

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-6">
      <header className="flex items-center gap-3 rounded-panel border border-hairline bg-white px-3 py-2.5 sm:gap-5 sm:px-5 sm:py-3">
        <BackButton href={backHref} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="label-muted truncate">Live video room{s.batchName ? ` · ${s.batchName}` : ""}</p>
          <h1 className="truncate text-[16px] font-bold text-ink sm:text-[19px]">{s.title}</h1>
        </div>
        <SessionStatus state={state} className="inline-flex shrink-0 items-center gap-2 text-[14px] font-semibold whitespace-nowrap text-ink sm:text-[15px]" />
        <span className="hidden shrink-0 text-[14px] text-ink-secondary sm:inline">Ends {IST_TIME.format(new Date(s.endsAt))}</span>
      </header>

      {/* Phone: the join screen first, then the details. Wide screens: details beside the room. */}
      <div className="grid items-start gap-5 2xl:grid-cols-[300px_minmax(0,1fr)] 2xl:gap-8">
        <div className="min-w-0 2xl:order-2">
          <MeetingRoom
            sessionId={s.id}
            title={s.title}
            role={viewer.role}
            viewerId={viewer.id}
            viewerName={viewer.name}
            kind={s.meetingKind!}
            initialJoin={join}
            opensAtLabel={`${IST_TIME.format(new Date(opensAt))} IST`}
            backHref={backHref}
            hostName={s.mentorName ?? "the host"}
          />
        </div>
        <aside aria-label="Session details" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7 2xl:order-1">
          <p className="label-muted">Session</p>
          <ul className="ruled text-[15px] text-ink">
            <li className="py-2.5">
              {DAY_SHORT.format(new Date(s.startsAt))} · {timeRange(s)} ({minutes} min)
            </li>
            <li className="py-2.5">Host: {s.mentorName ?? "Your mentor"}</li>
            <li className="py-2.5">{who}</li>
          </ul>
          <p className="text-[14px] text-ink-secondary">Not recorded. Present after 75% of the scheduled time ({Math.ceil(minutes * 0.75)} min) in the room.</p>
        </aside>
      </div>
    </div>
  );
}

function BackButton({ href }: { href: string }) {
  return (
    <Link href={href} aria-label="Back to session details" className="flex size-11 shrink-0 items-center justify-center rounded-control border border-hairline bg-white text-ink no-underline hover:border-ink-secondary">
      <ChevronLeft aria-hidden="true" size={20} />
    </Link>
  );
}
