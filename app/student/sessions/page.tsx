import type { Metadata } from "next";
import { SessionsHome } from "@/components/student/sessions-home";
import { getActor } from "@/lib/server/auth/guard";
import { getStudentDashboard } from "@/lib/server/dashboards/service";
import { getMyStudentSessions } from "@/lib/server/sessions/service";
import { parseSessionFilter } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Sessions" };

// Sessions for the student's batch, or ones they were selected for (RLS). A student with no
// academy has no batch or mentor, so they get one honest line and a way back to Practice.
// Each block loads on its own: a failed attendance count never hides the sessions.
export default async function StudentSessionsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const filter = parseSessionFilter((await searchParams).view);
  const nowIso = new Date().toISOString();
  // getActor reuses the profile the layout already read (memoised per request).
  const [upcoming, listed, dash, actor] = await Promise.all([getMyStudentSessions("upcoming", nowIso), filter === "upcoming" ? null : getMyStudentSessions(filter, nowIso), getStudentDashboard(nowIso), getActor()]);
  const list = filter === "upcoming" ? upcoming : listed;
  const summary = dash.ok && dash.data ? dash.data.summary : null;
  return (
    <SessionsHome
      upcoming={upcoming.ok ? upcoming.data : undefined}
      list={list?.ok ? list.data : undefined}
      error={list?.error?.message}
      filter={filter}
      present={summary ? summary.sessionsPresent : null}
      absent={summary ? summary.sessionsAbsent : null}
      nowIso={nowIso}
      noAcademy={actor !== null && !actor.profile.academyId}
      email={actor?.email ?? null}
    />
  );
}
