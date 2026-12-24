import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AvailabilityEditor } from "@/components/mentor/sessions/availability-editor";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { removeAvailabilityAction } from "@/lib/actions/sessions";
import { getMyAvailability } from "@/lib/server/sessions/service";
import { WEEKDAYS } from "@/types/sessions";

export const metadata: Metadata = { title: "My availability" };

export default async function AvailabilityPage() {
  const result = await getMyAvailability();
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
          My availability
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          When you usually teach each week (IST). Your academy admin can see it;
          you can still schedule outside it.
        </p>
      </div>
      <Section id="add" eyebrow="Add a slot" title="When do you teach?">
        <AvailabilityEditor />
      </Section>
      <Section id="slots" eyebrow="This week's pattern" title="Your slots">
        {!result.ok || !result.data ? (
          <RetryErrorState
            message={
              result.error?.message ??
              "We couldn't load your availability. Please try again."
            }
          />
        ) : result.data.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 rounded-card border border-hairline px-5 py-8 text-center">
            <p className="text-[17px] font-semibold text-ink">
              No availability yet
            </p>
            <p className="text-[14.5px] text-ink-secondary">
              Add the times you usually teach.
            </p>
          </div>
        ) : (
          <ul aria-label="Your slots">
            {result.data.map((slot) => (
              <li
                key={slot.id}
                className="flex min-h-11 items-center justify-between gap-3 border-t border-(--rule) py-2.5"
              >
                <span className="text-[15.5px] font-semibold text-ink">
                  {WEEKDAYS[slot.weekday]} · {slot.startTime}–{slot.endTime} IST
                </span>
                <ConfirmActionDialog
                  triggerLabel="Remove"
                  triggerAriaLabel={`Remove ${WEEKDAYS[slot.weekday]} ${slot.startTime}–${slot.endTime}`}
                  title="Remove this slot?"
                  description="Sessions already scheduled aren't affected."
                  confirmLabel="Remove"
                  destructive
                  action={removeAvailabilityAction.bind(null, slot.id)}
                />
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
