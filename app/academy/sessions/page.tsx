import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { MentorSessionList } from "@/components/mentor/sessions/mentor-session-list";
import { SessionFilterTabs } from "@/components/sessions/session-filter-tabs";
import { Button } from "@/components/ui/button";
import { getAcademySessions } from "@/lib/server/sessions/service";
import { parseSessionFilter } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Sessions" };

export default async function AcademySessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const filter = parseSessionFilter((await searchParams).view);
  const result = await getAcademySessions(filter, new Date().toISOString());
  return (
    <div className="field-manual flex flex-col gap-6 pb-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">Sessions</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            Sessions
          </h1>
          <p className="max-w-[620px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
            Every session in your academy, across batches. Times are in IST.
          </p>
        </div>
        <Button asChild size="primary" className="no-underline">
          <Link href="/academy/sessions/new">Schedule meeting</Link>
        </Button>
      </div>
      <SessionFilterTabs
        active={filter}
        hrefFor={(f) =>
          f === "upcoming" ? "/academy/sessions" : `/academy/sessions?view=${f}`
        }
      />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load sessions. Please try again."
          }
        />
      ) : (
        <MentorSessionList
          sessions={result.data}
          hrefBase="/academy/sessions"
          showMentor
          empty={
            filter === "upcoming"
              ? {
                  title: "No sessions here",
                  description:
                    "Schedule a live meeting, or wait for your mentors to schedule one.",
                }
              : {
                  title: "Nothing here",
                  description:
                    "Sessions appear here once they have happened or been cancelled.",
                }
          }
        />
      )}
    </div>
  );
}
