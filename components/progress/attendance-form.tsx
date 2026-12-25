"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { markAttendanceAction } from "@/lib/actions/progress";
import type { AttendanceStatus } from "@/types/progress";
import { safeAction } from "@/lib/utils/safe-action";

const OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: "present", label: "Present" },
  { value: "absent", label: "Absent" },
  { value: "excused", label: "Excused" },
];

interface Row {
  studentId: string;
  name: string;
  status: AttendanceStatus | null;
}

export function AttendanceForm({
  sessionId,
  rows,
}: {
  sessionId: string;
  rows: Row[];
}) {
  const [marks, setMarks] = useState<Record<string, AttendanceStatus | "">>(
    () => Object.fromEntries(rows.map((r) => [r.studentId, r.status ?? ""])),
  );
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const entries = Object.entries(marks)
        .filter(([, s]) => s)
        .map(([studentId, status]) => ({ studentId, status }));
      const result = await safeAction(markAttendanceAction(sessionId, entries));
      setMessage(
        result.ok
          ? { ok: true, text: "Attendance saved." }
          : {
              ok: false,
              text:
                result.error?.message ??
                "We couldn't save attendance. Please try again.",
            },
      );
    });

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col ">
        {rows.map((r) => (
          <li
            key={r.studentId}
            className="flex flex-col gap-2 border-t border-(--rule) py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <span className="text-[15.5px] font-semibold text-ink">
              {r.name}
            </span>
            <fieldset className="flex gap-2">
              <legend className="sr-only">Attendance for {r.name}</legend>
              {OPTIONS.map((o) => (
                <label
                  key={o.value}
                  className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-hairline bg-white px-4 text-[14.5px] font-semibold text-ink-secondary has-checked:border-brand-accent has-checked:bg-brand-accent has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-accent"
                >
                  <input
                    type="radio"
                    className="sr-only"
                    name={`att-${r.studentId}`}
                    value={o.value}
                    checked={marks[r.studentId] === o.value}
                    onChange={() =>
                      setMarks((m) => ({ ...m, [r.studentId]: o.value }))
                    }
                  />
                  {o.label}
                </label>
              ))}
            </fieldset>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="primary"
          className="w-full sm:w-auto"
          onClick={save}
          disabled={pending}
        >
          {pending ? "Saving…" : "Save attendance"}
        </Button>
        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={
              message.ok
                ? "text-[13px] text-ink"
                : "text-[13px] text-danger-text"
            }
          >
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
