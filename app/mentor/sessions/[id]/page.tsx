import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { CancelSessionDialog } from "@/components/mentor/sessions/cancel-session-dialog";
import { SessionForm } from "@/components/mentor/sessions/session-form";
import { SessionAgenda } from "@/components/sessions/session-agenda";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { MeetingPanel } from "@/components/meetings/meeting-panel";
import { endMeetingAction } from "@/lib/actions/meetings";
import { completeSessionAction } from "@/lib/actions/sessions";
import { getMeetingAttendance, getMeetingView } from "@/lib/server/meetings/service";
import { AttendanceForm } from "@/components/progress/attendance-form";
import { getAttendanceSheet } from "@/lib/server/progress/service";
import { getBriefingRoster } from "@/lib/server/briefing/service";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { getMySessionView, getScheduleFormData } from "@/lib/server/sessions/service";
import { utcIsoToIst } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Session" };

// Only the mentor's own session; any other id is "not found".
export default async function MentorSessionPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ scheduled?: string; outside?: string }> }) {
  const { id } = await params;
  const flags = await searchParams;
  const [result, form, attendance, roster] = await Promise.all([getMySessionView(id), getScheduleFormData(), getAttendanceSheet(id), getBriefingRoster(id)]);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        <Link href="/mentor/sessions" className="text-[13px] text-ink-secondary no-underline">‹ Sessions</Link>
        <RetryErrorState message={result.error?.message ?? "We couldn't load this session. Please try again."} />
      </div>
    );
  }
  const meeting = result.data.session.meetingKind ? await Promise.all([getMeetingView(id), getMeetingAttendance(id)]) : null;
  const view = meeting?.[0].ok ? meeting[0].data : undefined;
  // The meeting view may have just finished an overrun meeting; prefer it.
  const s = view?.session ?? result.data.session;
  const { started } = result.data;
  const live = s.status === "scheduled" && Boolean(s.actualStartedAt) && !s.actualEndedAt;
  const editable = s.status === "scheduled" && !s.actualStartedAt;
  const start = utcIsoToIst(s.startsAt);
  const end = utcIsoToIst(s.endsAt);

  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/mentor/sessions" className="inline-flex w-fit items-center gap-1 text-[13px] text-ink-secondary no-underline hover:text-ink">
        <ChevronLeft aria-hidden="true" size={16} />
        Sessions
      </Link>
      {flags.scheduled && (
        <Alert role="status">
          <AlertDescription>Session scheduled. It&apos;s on your students&apos; Sessions page now.{flags.outside ? " Note: it's outside the availability you've set." : ""}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <h1 className="text-[28px] font-bold text-ink">{s.title}</h1>
        {s.status === "scheduled" && (
          <div className="flex flex-wrap gap-3">
            {started && !s.meetingKind && <ConfirmActionDialog triggerLabel="Mark completed" title="Mark this session completed?" description="It moves to Past for you and your students." confirmLabel="Mark completed" action={completeSessionAction.bind(null, s.id)} />}
            {live && <ConfirmActionDialog triggerLabel="End meeting" title="End the meeting for everyone?" description="Everyone in the room is disconnected and the meeting moves to Past. Attendance is saved." confirmLabel="End meeting" destructive action={endMeetingAction.bind(null, s.id)} />}
            {editable && <CancelSessionDialog sessionId={s.id} />}
          </div>
        )}
      </div>
      <SessionAgenda sessions={[s]} show={{ batch: true, link: true }} empty={{ title: "", description: "" }} />
      {s.meetingKind && view && (
        <MeetingPanel session={s} join={view.join} role="mentor" roomHref={`/mentor/sessions/${s.id}/room`} attendance={meeting?.[1].ok ? (meeting[1].data ?? []) : null} />
      )}
      {s.meetingKind && !view && <RetryErrorState message={meeting?.[0].error?.message ?? "We couldn't check the meeting room. Please try again."} />}
      {s.status !== "cancelled" && roster.ok && roster.data && roster.data.length > 0 && (
        <section aria-labelledby="briefings-heading" className="flex flex-col gap-3">
          <div>
            <h2 id="briefings-heading" className="text-[18px] font-bold text-ink">Student briefings</h2>
            <p className="text-[13px] text-ink-secondary">Each student&apos;s recent reviews, practice and activity, with a short AI summary. Only you can see these.</p>
          </div>
          <ListPanel>
            {roster.data.map((r) => (
              <ListRow key={r.studentId} href={`/mentor/sessions/${s.id}/briefing/${r.studentId}`}>
                <span className="text-sm text-ink">{r.name}</span>
                {r.status === "ready" ? <StatusBadge label="Ready" tone="success" /> : r.status === "preparing" ? <StatusBadge label="Preparing" tone="info" /> : r.status === "unavailable" ? <StatusBadge label="Facts only" tone="neutral" /> : <span className="text-[13px] text-ink-secondary">Not prepared</span>}
              </ListRow>
            ))}
          </ListPanel>
        </section>
      )}
      {attendance.ok && attendance.data?.canMark && (
        <section aria-labelledby="attendance-heading" className="flex flex-col gap-3">
          <h2 id="attendance-heading" className="text-[18px] font-bold text-ink">Attendance</h2>
          {attendance.data.rows.length === 0 ? (
            <p className="text-[13px] text-ink-secondary">No students are on this session.</p>
          ) : (
            <AttendanceForm sessionId={s.id} rows={attendance.data.rows} />
          )}
        </section>
      )}
      {editable && form.ok && form.data && (
        <section aria-labelledby="edit-heading" className="flex flex-col gap-3">
          <h2 id="edit-heading" className="text-[18px] font-bold text-ink">Edit</h2>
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
              studentId: s.meetingKind === "one_to_one" ? (s.participantIds[0] ?? "") : "",
            }}
          />
        </section>
      )}
    </div>
  );
}
