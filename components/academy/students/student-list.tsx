import Link from "next/link";
import { StudentRowActions } from "@/components/academy/students/student-row-actions";
import { formatDay } from "@/lib/utils/format-date";
import type { AcademyStudentRecord } from "@/types/academy-people";

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (
    parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase();
}

function Account({ status }: { status: AcademyStudentRecord["status"] }) {
  const active = status === "active";
  return (
    <span
      className={`inline-flex items-center gap-2 text-[14.5px] font-semibold ${active ? "text-brand-accent" : "text-[#a14b05]"}`}
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-current" />
      {active ? "Active" : "Suspended"}
    </span>
  );
}

function Who({ s }: { s: AcademyStudentRecord }) {
  return (
    <span className="flex min-w-0 items-center gap-3.5">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--tint-selected) text-[14px] font-semibold text-brand-accent"
      >
        {initials(s.fullName || s.email || "?")}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-[16px] font-bold text-ink">
          {s.fullName || "Unnamed student"}
        </span>
        <span className="truncate text-[13.5px] text-ink-secondary">
          {s.email ?? "No email"}
        </span>
      </span>
    </span>
  );
}

// The Academy Students list in the Field Manual look (T123). Only academy-owned columns
// (the shared StudentTable stays for other roles). Phones: one card per student.
export function StudentList({
  rows,
  batches,
}: {
  rows: AcademyStudentRecord[];
  batches: { id: string; name: string }[];
}) {
  const href = (s: AcademyStudentRecord) => `/academy/students/${s.id}`;
  return (
    <>
      <div className="hidden md:block">
        <table className="w-full text-left">
          <caption className="sr-only">Students</caption>
          <thead>
            <tr className="label-muted">
              <th scope="col" className="px-2 pb-3 font-normal">
                Student
              </th>
              <th scope="col" className="px-2 pb-3 font-normal">
                Batch
              </th>
              <th scope="col" className="px-2 pb-3 font-normal">
                Account
              </th>
              <th scope="col" className="px-2 pb-3 font-normal">
                Last login
              </th>
              <th scope="col" className="px-2 pb-3 text-right font-normal">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr
                key={s.id}
                className="border-t border-(--rule) hover:bg-(--tint-selected)"
              >
                <td className="max-w-0 px-2 py-3.5">
                  <Link href={href(s)} className="no-underline">
                    <Who s={s} />
                  </Link>
                </td>
                <td className="px-2 py-3.5 text-[15px] text-ink">
                  {s.batchName ?? (
                    <span className="text-ink-secondary">No batch</span>
                  )}
                </td>
                <td className="px-2 py-3.5">
                  <Account status={s.status} />
                </td>
                <td className="px-2 py-3.5 text-[15px] text-ink-secondary">
                  {formatDay(s.lastLoginAt) ?? "Never"}
                </td>
                <td className="px-2 py-3.5 text-right">
                  <StudentRowActions student={s} batches={batches} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-3 md:hidden" aria-label="Students">
        {rows.map((s) => (
          <li
            key={s.id}
            className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white p-4"
          >
            <div className="flex items-center gap-2">
              <Link href={href(s)} className="min-w-0 flex-1 no-underline">
                <Who s={s} />
              </Link>
              <StudentRowActions student={s} batches={batches} />
            </div>
            <div className="flex items-center justify-between text-[14.5px] text-ink">
              <span>
                {s.batchName ?? (
                  <span className="text-ink-secondary">No batch</span>
                )}
              </span>
              <Account status={s.status} />
            </div>
            <p className="text-[14px] text-ink-secondary">
              Last login: {formatDay(s.lastLoginAt) ?? "Never"}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
