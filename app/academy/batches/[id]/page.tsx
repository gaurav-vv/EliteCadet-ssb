import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BatchMemberPicker } from "@/components/academy/batches/batch-member-picker";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { formatBatchDate } from "@/lib/academy/batch-list";
import {
  addBatchMentorAction,
  addStudentToBatchAction,
  removeBatchMentorAction,
  setStudentBatchAction,
} from "@/lib/actions/batches";
import { getBatchDetail } from "@/lib/api/batches";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import {
  formatIstDay,
  formatIstTimeRange,
} from "@/lib/server/sessions/validation";
import { getAcademySessions } from "@/lib/server/sessions/service";

export const metadata: Metadata = { title: "Batch" };

// A batch's mentors and students — real Postgres membership (0007), scoped to
// the signed-in admin's academy. Another academy's batch id is "not found".
export default async function BatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [result, sessions] = await Promise.all([
    getBatchDetail(id),
    getAcademySessions("upcoming", new Date().toISOString(), id),
  ]);
  if (result.notFound) notFound();

  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        <Link
          href="/academy/batches"
          className="text-[13px] text-ink-secondary no-underline"
        >
          ‹ Batches
        </Link>
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this batch. Please try again."
          }
        />
      </div>
    );
  }

  const { batch, students, availableStudents, availableMentors } = result.data;
  const remove =
    "min-h-11 border-hairline bg-white text-[#a14b05] hover:bg-(--tint-selected) hover:text-[#a14b05]";
  const upcoming = sessions.data ?? [];
  const active = batch.status === "active";

  return (
    <div className="field-manual mx-auto flex max-w-[980px] flex-col gap-5 pb-10">
      <Link
        href="/academy/batches"
        className="inline-flex min-h-11 w-fit items-center gap-1 text-[15px] text-ink-secondary no-underline hover:text-ink"
      >
        <ChevronLeft aria-hidden="true" size={16} />
        Batches
      </Link>

      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Batch</p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            {batch.name}
          </h1>
          <span
            className={`inline-flex items-center gap-2 text-[14.5px] font-semibold ${active ? "text-brand-accent" : "text-ink-secondary"}`}
          >
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-current"
            />
            {active ? "Active" : "Archived"}
          </span>
        </div>
        <p className="text-[16.5px] text-ink-secondary">
          {batch.studentCount}{" "}
          {batch.studentCount === 1 ? "student" : "students"} ·{" "}
          {batch.mentors.length}{" "}
          {batch.mentors.length === 1 ? "mentor" : "mentors"}
          {batch.startDate
            ? ` · Starts ${formatBatchDate(batch.startDate)}`
            : ""}
        </p>
      </div>

      <Section id="mentors" eyebrow="Mentors" title="Who teaches this batch">
        <BatchMemberPicker
          id="add-mentor"
          emphasis="outline"
          label="Assign a mentor"
          placeholder="Choose a mentor"
          buttonLabel="Assign mentor"
          emptyHint="Every mentor in your academy is already on this batch, or you have none yet. Invite one from the Mentors page."
          options={availableMentors}
          action={addBatchMentorAction.bind(null, batch.id)}
        />
        {batch.mentors.length === 0 ? (
          <p className="border-t border-(--rule) pt-4 text-[15px] text-ink-secondary">
            No mentors yet. Assign a mentor so they can see and evaluate this
            batch&apos;s students.
          </p>
        ) : (
          <ul>
            {batch.mentors.map((m) => (
              <li
                key={m.id}
                className="flex items-center justify-between gap-3 border-t border-(--rule) py-3.5"
              >
                <span className="text-[16px] font-bold text-ink">{m.name}</span>
                <ConfirmActionDialog
                  triggerLabel="Remove"
                  triggerAriaLabel={`Remove ${m.name} from ${batch.name}`}
                  triggerClassName={remove}
                  title="Remove mentor from batch?"
                  description={`${m.name} will no longer see ${batch.name} or its students.`}
                  confirmLabel="Remove"
                  destructive
                  action={removeBatchMentorAction.bind(null, batch.id, m.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="sessions" eyebrow="Sessions" title="Upcoming sessions">
        {upcoming.length === 0 ? (
          <p className="text-[15px] text-ink-secondary">
            No upcoming sessions. This batch&apos;s mentors haven&apos;t
            scheduled any yet.
          </p>
        ) : (
          <ul>
            {upcoming.map((s) => (
              <li
                key={s.id}
                className="flex flex-col justify-between gap-1 border-t border-(--rule) py-3.5 first:border-t-0 sm:flex-row sm:gap-4"
              >
                <span className="flex flex-col">
                  <span className="text-[16px] font-bold text-ink">
                    {s.title}
                  </span>
                  {s.mentorName && (
                    <span className="text-[13.5px] text-ink-secondary">
                      with {s.mentorName}
                    </span>
                  )}
                </span>
                <span className="text-[15px] text-ink-secondary">
                  {formatIstDay(s.startsAt)},{" "}
                  {formatIstTimeRange(s.startsAt, s.endsAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section id="students" eyebrow="Students" title="Who is in this batch">
        {/* Adding moves the student out of any other batch (one batch each). */}
        <BatchMemberPicker
          id="add-student"
          emphasis="primary"
          label="Add a student"
          placeholder="Choose a student without a batch"
          buttonLabel="Add student"
          emptyHint="All your academy's students are already in a batch. Add new students from the Students page."
          options={availableStudents.map((s) => ({
            id: s.id,
            name: s.fullName || s.email || "Unnamed student",
          }))}
          action={addStudentToBatchAction.bind(null, batch.id)}
        />
        {students.length === 0 ? (
          <p className="border-t border-(--rule) pt-4 text-[15px] text-ink-secondary">
            No students in this batch yet. Add students above.
          </p>
        ) : (
          <ul>
            {students.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-3 border-t border-(--rule) py-3.5"
              >
                <Link
                  href={`/academy/students/${s.id}`}
                  className="flex min-w-0 flex-col no-underline"
                >
                  <span className="truncate text-[16px] font-bold text-ink">
                    {s.fullName || "Unnamed student"}
                  </span>
                  <span className="truncate text-[13.5px] text-ink-secondary">
                    {s.email ?? "No email"}
                  </span>
                </Link>
                <ConfirmActionDialog
                  triggerLabel="Remove"
                  triggerAriaLabel={`Remove ${s.fullName || s.email} from ${batch.name}`}
                  triggerClassName={remove}
                  title="Remove student from batch?"
                  description={`${s.fullName || s.email} stays in your academy, just without a batch.`}
                  confirmLabel="Remove"
                  destructive
                  action={setStudentBatchAction.bind(null, s.id, null)}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
