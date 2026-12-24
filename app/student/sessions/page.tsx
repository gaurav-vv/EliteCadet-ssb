import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarClock } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { NextSessionCard, SessionFilterLinks, StudentSessionAgenda } from "@/components/student/sessions/student-session-agenda";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { getStudentAssessments } from "@/lib/server/assessments/service";
import { getActor } from "@/lib/server/auth/guard";
import { getMyStudentSessions } from "@/lib/server/sessions/service";
import { parseSessionFilter } from "@/lib/server/sessions/validation";
import { MEETING_OPENS_MINUTES_BEFORE } from "@/types/sessions";

export const metadata: Metadata = { title: "Sessions" };

const WEEK_MS = 7 * 86_400_000;

// Things a student without an academy can do today (all real routes, no mentor needed).
const ON_YOUR_OWN = [
  { title: "Practise a test", why: "Problem sets and psychology tests", href: "/student/practice" },
  { title: "Take this week's contest", why: "Open to every student", href: "/student/practice/contests" },
  { title: "Learn how each SSB day works", why: "Short lessons in Learn", href: "/student/learn" },
];

// Sessions for the student's batch, or ones they were selected for (RLS).
// A student with no academy (signed up on their own) has no batch or mentor, so
// they get one honest line and a way back to Practice instead of "wait for your mentor".
export default async function StudentSessionsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const filter = parseSessionFilter((await searchParams).view);
  const nowIso = new Date().toISOString();
  // getActor reuses the profile the layout already read (memoised per request).
  const [result, actor] = await Promise.all([getMyStudentSessions(filter, nowIso), getActor()]);
  const noAcademy = actor !== null && !actor.profile.academyId;
  // "Also from your mentor": real assessment counts; if they fail to load, the link still shows.
  const assessments = noAcademy ? null : await getStudentAssessments();
  const counts =
    assessments?.ok && assessments.data
      ? {
          todo: assessments.data.filter((a) => a.status === "published" && (!a.dueAt || Date.parse(a.dueAt) >= Date.parse(nowIso)) && a.attempt?.status !== "submitted").length,
          reviewed: assessments.data.filter((a) => a.attempt?.feedback?.status === "reviewed" && a.attempt.feedback.reviewedAt && Date.parse(nowIso) - Date.parse(a.attempt.feedback.reviewedAt) <= WEEK_MS).length,
        }
      : null;
  const sessions = result.ok && result.data ? result.data : null;
  const next = filter === "upcoming" && sessions && sessions.length > 0 ? sessions[0] : null;

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-8">
      <header className="flex max-w-3xl flex-col gap-2 sm:gap-2.5">
        <p className="eyebrow">{noAcademy ? "Step 3 · Live sessions" : "Step 3 · With your mentor"}</p>
        <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">Sessions</h1>
        <p className="text-[16px] text-ink-secondary sm:text-[17px]">
          {noAcademy ? "Live sessions with a mentor, for students in an academy. Times are in IST." : `Your batch's sessions with your mentor. Join the room up to ${MEETING_OPENS_MINUTES_BEFORE} minutes early. Times are in IST.`}
        </p>
      </header>

      {!sessions ? (
        <>
          <SessionFilterLinks active={filter} />
          <RetryErrorState message={result.error?.message ?? "We couldn't load your sessions. Please try again."} />
        </>
      ) : noAcademy && sessions.length === 0 ? (
        <div className="flex max-w-2xl flex-col gap-5">
          {/* wrap-anywhere: a long email address must never push the page sideways at 375px. */}
          <section aria-labelledby="no-academy" className="wrap-anywhere flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-6 sm:p-8">
            <span className="flex size-11 items-center justify-center rounded-card border border-hairline text-ink">
              <CalendarClock aria-hidden="true" size={22} />
            </span>
            <h2 id="no-academy" className="text-[21px] font-bold text-ink">
              Sessions come with an academy
            </h2>
            <p className="text-[15px] text-ink-secondary">
              You&apos;re preparing on your own, so there are no mentor sessions here.{actor.email ? ` If you join an academy, they can add you with ${actor.email}.` : ""}
            </p>
            <Button asChild size="primary" className="mt-1 w-full no-underline sm:w-fit">
              <Link href="/student/practice">
                Keep practising
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </Button>
          </section>
          <section aria-labelledby="on-your-own" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 pt-5 pb-2 sm:px-8 sm:pt-7">
            <p className="label-muted">On your own</p>
            <h2 id="on-your-own" className="text-[20px] font-bold text-ink">
              What you can do today
            </h2>
            <p className="mb-1 text-[15px] text-ink-secondary">Everything here works without a mentor.</p>
            <ol className="ruled">
              {ON_YOUR_OWN.map((item, i) => (
                <li key={item.href}>
                  <Link href={item.href} className="flex min-h-16 items-center gap-3 py-2 text-ink no-underline hover:underline">
                    <StepCircle n={i + 1} size="sm" />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="text-[16px] font-semibold">{item.title}</span>
                      <span className="text-[14px] text-ink-secondary">{item.why}</span>
                    </span>
                    <ArrowRight aria-hidden="true" size={18} className="shrink-0" />
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        </div>
      ) : (
        <div className="grid items-start gap-5 sm:gap-8 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-5 sm:gap-6 lg:col-span-2">
            <SessionFilterLinks active={filter} />
            {next && <NextSessionCard session={next} nowIso={nowIso} />}
            <StudentSessionAgenda sessions={sessions} filter={filter} />
          </div>
          {!noAcademy && (
            <aside className="flex flex-col gap-5 sm:gap-8">
              <section aria-labelledby="how-joining" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
                <div className="flex flex-col gap-1.5">
                  <p className="label-muted">How it works</p>
                  <h2 id="how-joining" className="text-[20px] font-bold text-ink">
                    Joining a live session
                  </h2>
                </div>
                <ol className="ruled">
                  {[
                    `The room opens ${MEETING_OPENS_MINUTES_BEFORE} minutes before the start.`,
                    "In batch sessions you join listening. Raise your hand to speak.",
                    "You are marked present after 75% of the scheduled time in the room.",
                  ].map((text, i) => (
                    <li key={text} className="flex gap-3.5 py-3">
                      <StepCircle n={i + 1} size="sm" />
                      <span className="text-[15px] text-ink">{text}</span>
                    </li>
                  ))}
                </ol>
                <p className="text-[14px] text-ink-secondary">Sessions are not recorded.</p>
              </section>
              <Link href="/student/assessments" className="flex min-h-16 items-center gap-3 rounded-panel border border-hairline bg-white px-4 py-4 text-ink no-underline hover:border-ink-secondary sm:p-7">
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="label-muted">Also from your mentor</span>
                  <span className="text-[17px] font-semibold">Assessments</span>
                  {counts && (
                    <span className="text-[15px] text-ink-secondary">
                      {counts.todo} to do · {counts.reviewed} reviewed this week
                    </span>
                  )}
                </span>
                <ArrowRight aria-hidden="true" size={18} className="shrink-0" />
              </Link>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
