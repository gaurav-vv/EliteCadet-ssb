import Link from "next/link";
import { formatDay } from "@/lib/utils/format-date";
import type { AcademyStudentRecord } from "@/types/academy-people";
import type { ProgressSummary } from "@/types/progress";

// The mentor's mentee list (Field Manual, T123): a ruled table on desktop, one card per mentee on a
// phone. Only columns backed by real data. Status is colour plus text; a score under 40% is flagged.
function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return (
    parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")
  ).toUpperCase();
}

const none = (text: string) => (
  <span className="text-[14px] text-ink-secondary">{text}</span>
);

function Account({ status }: { status: AcademyStudentRecord["status"] }) {
  const ok = status === "active";
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[14px] font-semibold ${ok ? "text-brand-accent" : "text-[#a02828]"}`}
    >
      <span
        aria-hidden="true"
        className={`size-2 rounded-full ${ok ? "bg-brand-accent" : "bg-[#a02828]"}`}
      />
      {ok ? "Active" : "Suspended"}
    </span>
  );
}

function Score({ pct }: { pct: number | null | undefined }) {
  if (pct == null) return none("No reviews");
  return (
    <b className={`text-[15px] ${pct < 40 ? "text-[#a14b05]" : "text-ink"}`}>
      {pct}%
    </b>
  );
}

const pctOrNone = (v: number | null | undefined) =>
  v == null ? none("Not marked") : <span className="text-[15px]">{v}%</span>;

export function MenteeList({
  rows,
  progress,
  hrefBase = "/mentor/mentees",
}: {
  rows: AcademyStudentRecord[];
  progress: Map<string, ProgressSummary>;
  hrefBase?: string;
}) {
  return (
    <>
      <table className="hidden w-full border-collapse md:table">
        <caption className="sr-only">Your mentees</caption>
        <thead>
          <tr className="label-muted text-left">
            <th scope="col" className="pb-3 pl-1 font-normal">
              Student
            </th>
            <th scope="col" className="pb-3 font-normal">
              Batch
            </th>
            <th scope="col" className="pb-3 font-normal">
              Account
            </th>
            <th scope="col" className="pb-3 font-normal">
              Last login
            </th>
            <th scope="col" className="pb-3 text-right font-normal">
              Avg score
            </th>
            <th scope="col" className="pb-3 pr-1 text-right font-normal">
              Attendance
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => {
            const p = progress.get(s.id);
            const name = s.fullName || "Unnamed student";
            return (
              <tr
                key={s.id}
                className="border-t border-(--rule) hover:bg-(--tint-selected)"
              >
                <td className="py-3.5 pl-1">
                  <Link
                    href={`${hrefBase}/${s.id}`}
                    className="flex items-center gap-3 no-underline"
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-[38px] shrink-0 items-center justify-center rounded-full bg-(--tint-selected) text-[13px] font-semibold text-brand-accent"
                    >
                      {initials(s.fullName || s.email || "?")}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-[15.5px] font-semibold text-ink">
                        {name}
                      </span>
                      <span className="text-[13px] text-ink-secondary">
                        {s.email ?? "No email"}
                      </span>
                    </span>
                  </Link>
                </td>
                <td className="text-[15px] text-ink">
                  {s.batchName ?? none("No batch")}
                </td>
                <td>
                  <Account status={s.status} />
                </td>
                <td className="text-[14.5px] text-ink-secondary">
                  {formatDay(s.lastLoginAt) ?? "Never"}
                </td>
                <td className="text-right">
                  <Score pct={p?.avgScorePct} />
                </td>
                <td className="pr-1 text-right">
                  {pctOrNone(p?.attendancePct)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <ul className="flex flex-col gap-3 md:hidden" aria-label="Your mentees">
        {rows.map((s) => {
          const p = progress.get(s.id);
          return (
            <li key={s.id}>
              <Link
                href={`${hrefBase}/${s.id}`}
                className="flex flex-col gap-3 rounded-card border border-hairline bg-white p-4 no-underline"
              >
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--tint-selected) text-[13px] font-semibold text-brand-accent"
                  >
                    {initials(s.fullName || s.email || "?")}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[16px] font-semibold text-ink">
                      {s.fullName || "Unnamed student"}
                    </span>
                    <span className="truncate text-[13px] text-ink-secondary">
                      {s.batchName ?? "No batch"}
                    </span>
                  </span>
                  <Account status={s.status} />
                </span>
                <span className="grid grid-cols-3 gap-2 border-t border-(--rule) pt-3">
                  <span className="flex flex-col gap-0.5">
                    <span className="label-muted text-[10px]">Avg score</span>
                    <Score pct={p?.avgScorePct} />
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="label-muted text-[10px]">Attendance</span>
                    {pctOrNone(p?.attendancePct)}
                  </span>
                  <span className="flex flex-col gap-0.5">
                    <span className="label-muted text-[10px]">Last login</span>
                    <span className="text-[14px] text-ink-secondary">
                      {formatDay(s.lastLoginAt) ?? "Never"}
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}
