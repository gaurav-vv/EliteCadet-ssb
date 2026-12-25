import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { StudentRowActions } from "@/components/academy/students/student-row-actions";
import {
  Identity,
  ReadinessSection,
} from "@/components/mentor/mentee/mentee-sections";
import { getAcademyBatchOptions } from "@/lib/api/batches";
import { getAcademyStudent } from "@/lib/server/academy-people/service";
import { getStudentReadiness } from "@/lib/server/readiness/service";
import { formatDay } from "@/lib/utils/format-date";

export const metadata: Metadata = { title: "Student" };

// One student of the admin's own academy. Another academy's student id is
// "not found" (server-side scope + RLS), never partial data.
export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [result, batches, readiness] = await Promise.all([
    getAcademyStudent(id),
    getAcademyBatchOptions(),
    getStudentReadiness(id, new Date().toISOString()),
  ]);
  if (!result.ok && result.error?.code === "not_found") notFound();

  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-6">
        <Link
          href="/academy/students"
          className="text-[13px] text-ink-secondary no-underline"
        >
          ‹ Students
        </Link>
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this student. Please try again."
          }
        />
      </div>
    );
  }

  const { student, mentors } = result.data;
  const name = student.fullName || student.email || "Unnamed student";
  const active = student.status === "active";

  return (
    <div className="field-manual mx-auto flex max-w-[980px] flex-col gap-5 pb-10">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/academy/students"
          className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
        >
          <ChevronLeft aria-hidden="true" size={16} />
          Students
        </Link>
        <StudentRowActions student={student} batches={batches.data ?? []} />
      </div>

      <Identity
        ariaLabel="Student details"
        name={name}
        email={student.email ?? "No email on file"}
        batch={student.batchName}
        mentors={mentors.map((m) => m.name).join(", ")}
        lastLogin={formatDay(student.lastLoginAt) ?? null}
        extra={[
          [
            "Account",
            <span
              key="account"
              className={`inline-flex items-center gap-2 ${active ? "text-brand-accent" : "text-[#a14b05]"}`}
            >
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-current"
              />
              {active ? "Active" : "Suspended"}
            </span>,
          ],
        ]}
      />

      {readiness.ok && readiness.data ? (
        <ReadinessSection profile={readiness.data} />
      ) : (
        <RetryErrorState
          message={
            readiness.error?.message ??
            "We couldn't load this student's readiness profile. Please try again."
          }
        />
      )}
    </div>
  );
}
