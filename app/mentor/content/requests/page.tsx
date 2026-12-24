import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { CategoryTag } from "@/components/content/content-tags";
import {
  RequestStatusTag,
  SettlementTag,
} from "@/components/content/request-tags";
import { RequestForm } from "@/components/mentor/content/request-form";
import { ConfirmActionDialog } from "@/components/shared/confirm-action-dialog";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import {
  cancelRequestAction,
  respondToQuoteAction,
} from "@/lib/actions/mentor-content";
import { getMyRequests } from "@/lib/server/content/requests";
import { formatInr } from "@/lib/server/content/validation";
import { formatDay } from "@/lib/utils/format-date";
import { CONTENT_TYPES } from "@/types/content";

export const metadata: Metadata = { title: "Content requests" };

export default async function MyRequestsPage() {
  const result = await getMyRequests();

  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <Link
        href="/mentor/content"
        className="w-fit text-[15px] font-semibold text-ink-secondary no-underline hover:text-ink"
      >
        ‹ My content
      </Link>
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">My content</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Content requests
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Ask our team to create content for you. You&apos;ll get a quote to accept
          before any work starts.
        </p>
      </div>
      <RequestForm />
      <Section
        id="requests"
        eyebrow="Your requests"
        title="Progress and quotes"
      >
        {!result.ok || !result.data ? (
          <RetryErrorState
            message={
              result.error?.message ??
              "We couldn't load your requests. Please try again."
            }
          />
        ) : result.data.length === 0 ? (
          <div className="flex flex-col items-center gap-1.5 rounded-card border border-hairline px-5 py-8 text-center">
            <p className="text-[17px] font-semibold text-ink">
              No requests yet
            </p>
            <p className="text-[14.5px] text-ink-secondary">
              Requests you send appear here with their quote and progress.
            </p>
          </div>
        ) : (
          <ul aria-label="Your requests">
            {result.data.map((r) => (
              <li
                key={r.id}
                className="flex flex-col gap-3 border-t border-(--rule) py-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[16px] font-semibold text-ink">
                      {r.title}
                    </p>
                    <p className="text-[13px] text-ink-secondary">
                      {CONTENT_TYPES[r.type]} · requested{" "}
                      {formatDay(r.createdAt)}
                      {r.neededBy
                        ? ` · needed by ${formatDay(r.neededBy)}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <CategoryTag category={r.category} />
                    <RequestStatusTag status={r.status} />
                    <SettlementTag settlement={r.settlement} />
                  </div>
                </div>
                {r.quotedFeeInr !== null && (
                  <p className="text-sm text-ink">
                    Quoted fee:{" "}
                    <span className="font-semibold">
                      {formatInr(r.quotedFeeInr)}
                    </span>
                    {r.quoteNote ? (
                      <span className="text-ink-secondary">
                        {" "}
                        — {r.quoteNote}
                      </span>
                    ) : null}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  {r.status === "quoted" && (
                    <>
                      <ConfirmActionDialog
                        triggerLabel="Accept quote"
                        title="Accept this quote?"
                        description={`Our team will start work. ${r.quotedFeeInr !== null ? formatInr(r.quotedFeeInr) : "The fee"} will be recorded as owed and deducted from your payout by our team — nothing is charged here.`}
                        confirmLabel="Accept quote"
                        action={respondToQuoteAction.bind(null, r.id, true)}
                      />
                      <ConfirmActionDialog
                        triggerLabel="Decline"
                        title="Decline this quote?"
                        description="The request closes. You can send a new one any time."
                        confirmLabel="Decline"
                        destructive
                        action={respondToQuoteAction.bind(null, r.id, false)}
                      />
                    </>
                  )}
                  {(r.status === "requested" || r.status === "quoted") && (
                    <ConfirmActionDialog
                      triggerLabel="Cancel request"
                      title="Cancel this request?"
                      description="It closes and no fee is due."
                      confirmLabel="Cancel request"
                      destructive
                      action={cancelRequestAction.bind(null, r.id)}
                    />
                  )}
                  {r.status === "delivered" && r.deliveredContentId && (
                    <Link
                      href={`/mentor/content/${r.deliveredContentId}`}
                      className="inline-flex min-h-11 items-center text-sm text-brand-accent"
                    >
                      Open the delivered content
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
