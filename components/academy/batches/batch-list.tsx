import Link from "next/link";
import { BatchRowActions } from "@/components/academy/batches/batch-row-actions";
import { formatBatchDate, formatCreatedMonth } from "@/lib/academy/batch-list";
import type { BatchRecord } from "@/types/academy";

function Status({ status }: { status: BatchRecord["status"] }) {
  const active = status === "active";
  return (
    <span
      className={`inline-flex items-center gap-2 text-[14.5px] font-semibold ${active ? "text-brand-accent" : "text-ink-secondary"}`}
    >
      <span aria-hidden="true" className="size-2 rounded-full bg-current" />
      {active ? "Active" : "Archived"}
    </span>
  );
}

const mentorsOf = (b: BatchRecord) =>
  b.mentors.length > 0 ? b.mentors.map((m) => m.name).join(", ") : null;

// The Academy Batches list in the Field Manual look (T123); the shared BatchTable stays for other uses.
export function BatchList({ rows }: { rows: BatchRecord[] }) {
  return (
    <>
      <div className="hidden md:block">
        <table className="w-full text-left">
          <caption className="sr-only">Batches</caption>
          <thead>
            <tr className="label-muted">
              <th scope="col" className="px-2 pb-3 font-normal">
                Batch
              </th>
              <th scope="col" className="px-2 pb-3 font-normal">
                Mentors
              </th>
              <th scope="col" className="px-2 pb-3 font-normal">
                Students
              </th>
              <th scope="col" className="px-2 pb-3 font-normal">
                Start date
              </th>
              <th scope="col" className="px-2 pb-3 font-normal">
                Status
              </th>
              <th scope="col" className="px-2 pb-3 text-right font-normal">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr
                key={b.id}
                className="border-t border-(--rule) hover:bg-(--tint-selected)"
              >
                <td className="px-2 py-3.5">
                  <Link
                    href={`/academy/batches/${b.id}`}
                    className="flex flex-col no-underline"
                  >
                    <span className="text-[16px] font-bold text-ink">
                      {b.name}
                    </span>
                    <span className="text-[13.5px] text-ink-secondary">
                      Created {formatCreatedMonth(b.createdAt)}
                    </span>
                  </Link>
                </td>
                <td className="px-2 py-3.5 text-[15px] text-ink">
                  {mentorsOf(b) ?? (
                    <span className="text-ink-secondary">No mentor</span>
                  )}
                </td>
                <td className="px-2 py-3.5 text-[15px] text-ink">
                  {b.studentCount}
                </td>
                <td className="px-2 py-3.5 text-[15px] text-ink-secondary">
                  {b.startDate ? formatBatchDate(b.startDate) : "Not set"}
                </td>
                <td className="px-2 py-3.5">
                  <Status status={b.status} />
                </td>
                <td className="px-2 py-3.5 text-right">
                  <BatchRowActions batch={b} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-col gap-3 md:hidden" aria-label="Batches">
        {rows.map((b) => (
          <li
            key={b.id}
            className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white p-4"
          >
            <div className="flex items-center gap-2">
              <Link
                href={`/academy/batches/${b.id}`}
                className="flex min-w-0 flex-1 flex-col no-underline"
              >
                <span className="text-[16.5px] font-bold text-ink">
                  {b.name}
                </span>
                <span className="text-[13.5px] text-ink-secondary">
                  Created {formatCreatedMonth(b.createdAt)}
                </span>
              </Link>
              <BatchRowActions batch={b} />
            </div>
            <div className="flex items-center justify-between gap-3 text-[14.5px] text-ink">
              <span>
                {mentorsOf(b) ?? (
                  <span className="text-ink-secondary">No mentor</span>
                )}
              </span>
              <Status status={b.status} />
            </div>
            <p className="text-[14px] text-ink-secondary">
              {b.studentCount} {b.studentCount === 1 ? "student" : "students"} ·
              Starts {b.startDate ? formatBatchDate(b.startDate) : "not set"}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
