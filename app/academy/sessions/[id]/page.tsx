import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MeetingPanel } from "@/components/meetings/meeting-panel";
import { CancelSessionDialog } from "@/components/mentor/sessions/cancel-session-dialog";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { endMeetingAction } from "@/lib/actions/meetings";
import { cancelAcademyMeetingAction } from "@/lib/actions/sessions";
import {
  getMeetingAttendance,
  getMeetingView,
} from "@/lib/server/meetings/service";
import { getAcademySession } from "@/lib/server/sessions/service";
import {
  formatIstDay,
  formatIstTimeRange,
} from "@/lib/server/sessions/validation";
import { sessionDisplayState } from "@/types/sessions";

export const metadata: Metadata = { title: "Session" };

// Any session in the admin's own academy; anything else is "not found".
// Live meetings get the room, end/cancel controls and attendance.
export default async function AcademySessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ scheduled?: string }>;
}) {
  const { id } = await params;
  const flags = await searchParams;
  const result = await getAcademySession(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-5">
        <Link
          href="/academy/sessions"
          className="w-fit text-[15px] font-semibold text-ink-secondary no-underline"
        >
          ‹ Sessions
        </Link>
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this session. Please try again."
          }
        />
      </div>
    );
  }
  const meeting = result.data.meetingKind
    ? await Promise.all([getMeetingView(id), getMeetingAttendance(id)])
    : null;
  const view = meeting?.[0].ok ? meeting[0].data : undefined;
  const s = view?.session ?? result.data;
  const live =
    s.status === "scheduled" && Boolean(s.actualStartedAt) && !s.actualEndedAt;
  const cancellable =
    Boolean(s.meetingKind) && s.status === "scheduled" && !s.actualStartedAt;

  const STATE = {
    scheduled: ["Scheduled", "bg-brand-accent", "text-brand-accent"],
    live: ["Live now", "bg-brand-accent", "text-brand-accent"],
    completed: ["Completed", "bg-brand-accent", "text-brand-accent"],
    cancelled: ["Cancelled", "bg-[#a14b05]", "text-[#a14b05]"],
  } as const;
  const [stateLabel, stateDot, stateText] = STATE[sessionDisplayState(s)];
  const audience =
    s.meetingKind === "one_to_one"
      ? "One-to-one"
      : s.forWholeBatch
        ? "Whole batch"
        : `${s.participantIds.length} selected ${s.participantIds.length === 1 ? "student" : "students"}`;

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/academy/sessions"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ Sessions
      </Link>
      {flags.scheduled && (
        <Alert role="status">
          <AlertDescription>
            Meeting scheduled. It&apos;s on the mentor&apos;s and the
            students&apos; Sessions pages now.
          </AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-3">
          <p className="eyebrow">Sessions</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            {s.title}
          </h1>
          <div className="flex flex-wrap items-center gap-3 text-[14.5px] text-ink-secondary">
            <span
              className={`inline-flex items-center gap-1.5 font-semibold ${stateText}`}
            >
              <span
                aria-hidden="true"
                className={`size-2 rounded-full ${stateDot}`}
              />
              {stateLabel}
            </span>
            <span>
              {formatIstDay(s.startsAt)} ·{" "}
              {formatIstTimeRange(s.startsAt, s.endsAt)}
              {s.batchName ? ` · ${s.batchName}` : ""}
              {s.mentorName ? ` · with ${s.mentorName}` : ""} · {audience}
            </span>
          </div>
        </div>
        {(live || cancellable) && (
          <div className="flex flex-wrap gap-3">
            {live && (
              <ConfirmActionDialog
                triggerLabel="End meeting"
                title="End the meeting for everyone?"
                description="Everyone in the room is disconnected and the meeting moves to Past. Attendance is saved."
                confirmLabel="End meeting"
                destructive
                action={endMeetingAction.bind(null, s.id)}
              />
            )}
            {cancellable && (
              <CancelSessionDialog
                sessionId={s.id}
                cancelAction={cancelAcademyMeetingAction}
              />
            )}
          </div>
        )}
      </div>
      {s.description && (
        <p className="max-w-[640px] rounded-panel border border-hairline bg-white px-6 py-5 text-[15.5px] leading-relaxed whitespace-pre-line text-ink">
          {s.description}
        </p>
      )}
      {s.meetingKind && view && (
        <MeetingPanel
          session={s}
          join={view.join}
          role="admin"
          roomHref={`/academy/sessions/${s.id}/room`}
          attendance={meeting?.[1].ok ? (meeting[1].data ?? []) : null}
        />
      )}
      {s.meetingKind && !view && (
        <RetryErrorState
          message={
            meeting?.[0].error?.message ??
            "We couldn't check the meeting room. Please try again."
          }
        />
      )}
      {!s.meetingKind && (
        <p className="text-[14.5px] text-ink-secondary">
          This session was scheduled by its mentor with a meeting link or a
          location. Only the mentor can change it.
        </p>
      )}
    </div>
  );
}
