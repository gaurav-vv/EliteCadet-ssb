import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { SessionForm } from "@/components/mentor/sessions/session-form";
import { getScheduleFormData } from "@/lib/server/sessions/service";
import { WEEKDAYS } from "@/types/sessions";

export const metadata: Metadata = { title: "Schedule session" };

export default async function NewSessionPage() {
  const form = await getScheduleFormData();
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/sessions"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ Sessions
      </Link>
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Sessions</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Schedule a session
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          For one of your batches, the whole batch or selected students.
        </p>
      </div>
      {!form.ok || !form.data ? (
        <RetryErrorState
          message={
            form.error?.message ??
            "We couldn't load your batches. Please try again."
          }
        />
      ) : (
        <>
          {form.data.availability.length > 0 && (
            <p className="rounded-card border border-hairline bg-white px-4 py-3 text-[14.5px] text-ink-secondary">
              Your availability:{" "}
              {form.data.availability
                .map(
                  (s) =>
                    `${WEEKDAYS[s.weekday].slice(0, 3)} ${s.startTime}–${s.endTime}`,
                )
                .join(", ")}{" "}
              (IST)
            </p>
          )}
          <SessionForm batches={form.data.batches} />
        </>
      )}
    </div>
  );
}
