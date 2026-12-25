import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { SessionForm } from "@/components/mentor/sessions/session-form";
import { getAcademyScheduleFormData } from "@/lib/server/sessions/service";

export const metadata: Metadata = { title: "Schedule meeting" };

export default async function AcademyNewMeetingPage() {
  const form = await getAcademyScheduleFormData();
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/academy/sessions"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ Sessions
      </Link>
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Sessions</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Schedule a live meeting
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          One-to-one or the whole batch, hosted by one of the batch&apos;s
          mentors.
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
        <SessionForm batches={form.data.batches} variant="academy" />
      )}
    </div>
  );
}
