import type { Metadata } from "next";
import Link from "next/link";
import { SearchX, Users } from "lucide-react";
import { Pagination } from "@/components/academy/shared/pagination";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AddStudentDialog } from "@/components/academy/students/add-student-dialog";
import { ImportStudentsDialog } from "@/components/academy/students/import-students-dialog";
import { StudentList } from "@/components/academy/students/student-list";
import { StudentToolbar } from "@/components/academy/students/student-toolbar";
import { EmptyState } from "@/components/ui/empty-state";
import { BigStat } from "@/components/ui/page-section";
import { getAcademyBatchOptions } from "@/lib/api/batches";
import { getAcademyStudents } from "@/lib/server/academy-people/service";
import {
  buildStudentHref,
  parseStudentParams,
} from "@/lib/server/academy-people/validation";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseStudentParams(await searchParams);
  const [result, batchesResult] = await Promise.all([
    getAcademyStudents(params),
    getAcademyBatchOptions(),
  ]);
  const failed = !result.ok || !result.data || !batchesResult.ok;
  const list = result.data?.list;
  const summary = result.data?.summary;
  const batches = batchesResult.data ?? [];
  const tab = "inline-flex min-h-11 items-center text-[15.5px] no-underline";

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">People</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            Students
          </h1>
          <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            Your academy&apos;s students and their batches.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
          <AddStudentDialog fieldManual />
          <ImportStudentsDialog fieldManual />
        </div>
      </div>
      <nav aria-label="People" className="flex gap-6 border-b border-hairline">
        <Link
          href="/academy/students"
          aria-current="page"
          className={`${tab} -mb-px border-b-[3px] border-brand-accent font-bold text-ink`}
        >
          Students
        </Link>
        <Link href="/academy/batches" className={`${tab} text-ink-secondary`}>
          Batches
        </Link>
        <Link href="/academy/mentors" className={`${tab} text-ink-secondary`}>
          Mentors
        </Link>
      </nav>

      {failed || !list || !summary ? (
        <RetryErrorState
          message={
            result.error?.message ??
            batchesResult.error?.message ??
            "We couldn't load your students. Please try again."
          }
        />
      ) : summary.total === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<Users aria-hidden="true" size={22} />}
            title="No students yet"
            description="Add your first student by email; new people get an invite."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <AddStudentDialog variant="inline" />
                <ImportStudentsDialog variant="inline" />
              </div>
            }
          />
        </div>
      ) : (
        <>
          <section
            aria-label="Student summary"
            className="grid grid-cols-2 gap-x-6 gap-y-5 rounded-panel border border-hairline bg-white p-5 sm:grid-cols-4 sm:p-7"
          >
            <BigStat value={String(summary.total)} label="Students" />
            <BigStat value={String(summary.inBatch)} label="In a batch" />
            <BigStat
              value={String(summary.withoutBatch)}
              label="Without a batch"
            />
            <BigStat value={String(summary.suspended)} label="Suspended" />
          </section>
          <section aria-label="Student list" className="flex flex-col gap-4">
            <StudentToolbar params={params} batches={batches} />
            <div className="rounded-panel border border-hairline bg-white p-3 sm:p-6">
              {list.total === 0 ? (
                <EmptyState
                  icon={<SearchX aria-hidden="true" size={22} />}
                  title="No students match your filters"
                  description="Try a different search or clear the filters."
                  action={
                    <Link
                      href="/academy/students"
                      className="text-[14px] font-semibold text-brand-accent hover:underline"
                    >
                      Clear filters
                    </Link>
                  }
                />
              ) : (
                <StudentList rows={list.rows} batches={batches} />
              )}
            </div>
            <Pagination
              page={list.page}
              pageCount={list.pageCount}
              pageSize={list.pageSize}
              total={list.total}
              buildHref={(page) => buildStudentHref({ ...params, page })}
              noun={{ one: "student", many: "students" }}
            />
          </section>
        </>
      )}
    </div>
  );
}
