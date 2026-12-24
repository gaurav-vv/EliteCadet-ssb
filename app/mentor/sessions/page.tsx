import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MentorSessionList } from "@/components/mentor/sessions/mentor-session-list";
import { SessionFilterTabs } from "@/components/sessions/session-filter-tabs";
import { Button } from "@/components/ui/button";
import { getMySessions } from "@/lib/server/sessions/service";
import { parseSessionFilter } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Sessions" };

export default async function MentorSessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const filter = parseSessionFilter((await searchParams).view);
  const result = await getMySessions(filter, new Date().toISOString());

  return (
    <div className="field-manual flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">Sessions</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            Sessions
          </h1>
          <p className="max-w-[620px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            Your schedule across your batches. Times are in IST.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            asChild
            size="primary"
            variant="outline"
            className="border-brand-accent bg-white text-brand-accent no-underline hover:bg-(--tint-selected) hover:text-brand-accent"
          >
            <Link href="/mentor/sessions/availability">My availability</Link>
          </Button>
          <Button asChild size="primary" className="no-underline">
            <Link href="/mentor/sessions/new">Schedule session</Link>
          </Button>
        </div>
      </div>
      <SessionFilterTabs
        active={filter}
        hrefFor={(f) =>
          f === "upcoming" ? "/mentor/sessions" : `/mentor/sessions?view=${f}`
        }
      />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load your sessions. Please try again."
          }
        />
      ) : (
        <MentorSessionList
          sessions={result.data}
          empty={
            filter === "upcoming"
              ? {
                  title: "Nothing scheduled",
                  description: "Schedule a session for one of your batches.",
                }
              : {
                  title: "Nothing here",
                  description:
                    filter === "past"
                      ? "Sessions you've run appear here."
                      : "Cancelled sessions appear here.",
                }
          }
        />
      )}
    </div>
  );
}
