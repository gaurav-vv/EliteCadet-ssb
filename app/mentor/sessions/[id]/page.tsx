import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { CancelSessionDialog } from "@/components/mentor/sessions/cancel-session-dialog";
import { SessionForm } from "@/components/mentor/sessions/session-form";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MeetingPanel } from "@/components/meetings/meeting-panel";
import { endMeetingAction } from "@/lib/actions/meetings";
import { completeSessionAction } from "@/lib/actions/sessions";
import {
  getMeetingAttendance,
  getMeetingView,
} from "@/lib/server/meetings/service";
import { AttendanceForm } from "@/components/progress/attendance-form";
import { getAttendanceSheet } from "@/lib/server/progress/service";
import { getBriefingRoster } from "@/lib/server/briefing/service";
import {
  getMySessionView,
  getScheduleFormData,
} from "@/lib/server/sessions/service";
import {
  formatIstDay,
  formatIstTimeRange,
  utcIsoToIst,
} from "@/lib/server/sessions/validation";
import { sessionDisplayState } from "@/types/sessions";

export const metadata: Metadata = { title: "Session" };

// Only the mentor's own session; any other id is "not found".
export default async function MentorSessionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ scheduled?: string; outside?: string }>;
}) {
  const { id } = await params;
  const flags = await searchParams;
  const [result, form, attendance, roster] = await Promise.all([
    getMySessionView(id),
    getScheduleFormData(),
    getAttendanceSheet(id),
    getBriefingRoster(id),
  ]);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) {
    return (
      <div className="field-manual flex flex-col gap-5">
        <Link
          href="/mentor/sessions"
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
  const meeting = result.data.session.meetingKind
    ? await Promise.all([getMeetingView(id), getMeetingAttendance(id)])
    : null;
  const view = meeting?.[0].ok ? meeting[0].data : undefined;
  // The meeting view may have just finished an overrun meeting; prefer it.
  const s = view?.session ?? result.data.session;
  const { started } = result.data;
  const live =
    s.status === "scheduled" && Boolean(s.actualStartedAt) && !s.actualEndedAt;
  const editable = s.status === "scheduled" && !s.actualStartedAt;
  const start = utcIsoToIst(s.startsAt);
  const end = utcIsoToIst(s.endsAt);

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
        href="/mentor/sessions"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ Sessions
      </Link>
      {flags.scheduled && (
        <Alert role="status">
          <AlertDescription>
            Session scheduled. It&apos;s on your students&apos; Sessions page
            now.
            {flags.outside
              ? " Note: it's outside the availability you've set."
              : ""}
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
              {s.batchName ? ` · ${s.batchName}` : ""} · {audience}
            </span>
          </div>
          {s.description && (
            <p className="max-w-[640px] text-[15.5px] leading-relaxed text-ink">
              {s.description}
            </p>
          )}
          {!s.meetingKind &&
            s.mode === "online" &&
            s.meetingUrl &&
            s.status === "scheduled" && (
              <a
                href={s.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent"
              >
                Open the meeting link{" "}
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            )}
          {!s.meetingKind && s.mode !== "online" && s.location && (
            <p className="text-[14.5px] text-ink-secondary">
              Location: {s.location}
            </p>
          )}
        </div>
        {s.status === "scheduled" && (
          <div className="flex flex-wrap gap-3">
            {started && !s.meetingKind && (
              <ConfirmActionDialog
                triggerLabel="Mark completed"
                title="Mark this session completed?"
                description="It moves to Past for you and your students."
                confirmLabel="Mark completed"
                action={completeSessionAction.bind(null, s.id)}
              />
            )}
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
            {editable && <CancelSessionDialog sessionId={s.id} />}
          </div>
        )}
      </div>
      {s.meetingKind && view && (
        <MeetingPanel
          session={s}
          join={view.join}
          role="mentor"
          roomHref={`/mentor/sessions/${s.id}/room`}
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
      {s.status !== "cancelled" &&
        roster.ok &&
        roster.data &&
        roster.data.length > 0 && (
          <Section
            id="briefings"
            eyebrow="Student briefings"
            title="Prepare before you teach"
            sub="Each student's recent reviews, practice and activity, with a short AI summary. Only you can see these."
          >
            <ul aria-label="Student briefings">
              {roster.data.map((r) => (
                <li key={r.studentId} className="border-t border-(--rule)">
                  <Link
                    href={`/mentor/sessions/${s.id}/briefing/${r.studentId}`}
                    className="flex min-h-11 items-center justify-between gap-4 py-3.5 no-underline hover:bg-(--tint-selected)"
                  >
                    <span className="text-[15.5px] font-semibold text-ink">
                      {r.name}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1.5 text-[14px] font-semibold ${r.status === "ready" ? "text-brand-accent" : "text-ink-secondary"}`}
                    >
                      {r.status && (
                        <span
                          aria-hidden="true"
                          className={`size-2 rounded-full ${r.status === "ready" ? "bg-brand-accent" : "bg-ink-secondary"}`}
                        />
                      )}
                      {r.status === "ready" ? (
                        "Ready"
                      ) : r.status === "preparing" ? (
                        "Preparing"
                      ) : r.status === "unavailable" ? (
                        "Facts only"
                      ) : (
                        <span className="font-normal">Not prepared</span>
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Section>
        )}
      {attendance.ok && attendance.data?.canMark && (
        <Section id="attendance" eyebrow="Attendance" title="Mark who came">
          {attendance.data.rows.length === 0 ? (
            <p className="text-[14.5px] text-ink-secondary">
              No students are on this session.
            </p>
          ) : (
            <AttendanceForm sessionId={s.id} rows={attendance.data.rows} />
          )}
        </Section>
      )}
      {editable && form.ok && form.data && (
        <section aria-labelledby="edit-heading" className="flex flex-col gap-3">
          <h2 id="edit-heading" className="text-[22px] font-bold text-ink">
            Edit this session
          </h2>
          <SessionForm
            batches={form.data.batches}
            sessionId={s.id}
            initial={{
              batchId: s.batchId,
              title: s.title,
              description: s.description ?? "",
              date: start.date,
              startTime: start.time,
              endTime: end.time,
              mode: s.meetingKind ? "room" : s.mode,
              meetingUrl: s.meetingUrl ?? "",
              location: s.location ?? "",
              forWholeBatch: s.forWholeBatch,
              participantIds: s.meetingKind ? [] : s.participantIds,
              studentId:
                s.meetingKind === "one_to_one"
                  ? (s.participantIds[0] ?? "")
                  : "",
            }}
          />
        </section>
      )}
    </div>
  );
}
