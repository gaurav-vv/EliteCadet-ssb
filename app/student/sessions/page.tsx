import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { SessionAgenda } from "@/components/sessions/session-agenda";
import { SessionFilterTabs } from "@/components/sessions/session-filter-tabs";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSection } from "@/components/ui/page-section";
import { getActor } from "@/lib/server/auth/guard";
import { getMyStudentSessions } from "@/lib/server/sessions/service";
import { parseSessionFilter } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Sessions" };

// Sessions for the student's batch, or ones they were selected for (RLS).
// A student with no academy (signed up on their own) has no batch or mentor, so
// they get one honest line and a way back to Practice instead of "wait for your mentor".
export default async function StudentSessionsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const filter = parseSessionFilter((await searchParams).view);
  // getActor reuses the profile the layout already read (memoised per request).
  const [result, actor] = await Promise.all([getMyStudentSessions(filter, new Date().toISOString()), getActor()]);
  const noAcademy = actor !== null && !actor.profile.academyId;
  return (
    <PageSection
      headingLevel={1}
      eyebrow={noAcademy ? "Step 3 · Live sessions" : "Step 3 · With your mentor"}
      title="Sessions"
      intro={noAcademy ? "Live sessions with a mentor, for students in an academy. Times are in IST." : "Your batch's sessions with your mentor. Join the room up to 15 minutes early. Times are in IST."}
    >
      <SessionFilterTabs active={filter} hrefFor={(f) => (f === "upcoming" ? "/student/sessions" : `/student/sessions?view=${f}`)} />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load your sessions. Please try again."} />
      ) : noAcademy && result.data.length === 0 ? (
        // wrap-anywhere: a long email address must never push the page sideways at 375px.
        <div className="glass-regular rounded-card wrap-anywhere">
          <EmptyState
            icon={<CalendarClock aria-hidden="true" size={22} />}
            title="Sessions come with an academy"
            description={`You're preparing on your own, so there are no mentor sessions here.${actor.email ? ` If you join an academy, they can add you with ${actor.email}.` : ""}`}
            action={<Link href="/student/practice" className="inline-flex min-h-11 items-center text-[13px] font-medium text-brand-accent underline-offset-4 hover:underline">Keep practising</Link>}
          />
        </div>
      ) : (
        <SessionAgenda sessions={result.data} show={{ mentor: true, link: true }} hrefFor={(s) => `/student/sessions/${s.id}`} empty={filter === "upcoming" ? { title: "No upcoming sessions", description: "When your mentor schedules one, it appears here." } : { title: "Nothing here", description: "Nothing to show for this view." }} />
      )}
    </PageSection>
  );
}
