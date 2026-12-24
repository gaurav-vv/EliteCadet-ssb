import { Countdown } from "@/components/student/home/countdown";
import { JourneyTrack } from "@/components/student/home/journey-track";
import { HelpLinks, NextSessionCard, NumbersCard, RecentCard } from "@/components/student/home/side-cards";
import { TodayPanel } from "@/components/student/home/today-panel";
import { WhereYouStand } from "@/components/student/home/where-you-stand";
import { greeting, longDay } from "@/lib/student/home-format";
import { todaySteps } from "@/lib/student/today";
import type { StudentDashboard } from "@/types/dashboards";

// The student's Home (Field Manual, T123, owner-approved 2026-12-24): what to do today in order, the
// SSB countdown, the five-day journey, where you stand, and a few quiet side cards. Nothing here is
// made up: a number that couldn't load shows a retry, and one with nothing behind it says what starts it.
export function StudentHome({ d, nowIso }: { d: StudentDashboard; nowIso: string }) {
  const steps = todaySteps(d, nowIso);
  const stepsFailed = steps.length === 0 && d.stepsIncomplete;
  const settingUp = steps[0] !== undefined && (steps[0].href === "/student/diagnostic" || steps[0].href === "/onboarding");
  const intro = steps.length === 0 ? null : settingUp ? "Start with a short check of where you are today. Your plan builds on it." : `${steps.length === 1 ? "One step" : `${steps.length} steps`} for today, in order. Start with the first one.`;
  return (
    <div className="field-manual flex flex-col gap-6 sm:gap-8">
      <div className="grid items-end gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <div className="flex flex-col gap-2.5">
          <p className="eyebrow">{longDay(nowIso)} · Home</p>
          <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
            {settingUp ? "Welcome" : greeting(nowIso)}, {d.firstName}
          </h1>
          {intro && <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">{intro}</p>}
        </div>
        <Countdown targetSsbDate={d.targetSsbDate} daysToTarget={d.daysToTarget} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <TodayPanel steps={steps} failed={stepsFailed} incomplete={!stepsFailed && d.stepsIncomplete} />
        <div className="flex flex-col gap-6">
          {d.nextSession ? (
            <NextSessionCard session={d.nextSession} nowIso={nowIso} />
          ) : d.hasAcademy ? (
            <section aria-labelledby="next-session-title" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white p-5 sm:p-6">
              <h2 id="next-session-title" className="label-muted">
                Next session
              </h2>
              <p className="font-semibold text-ink">Nothing scheduled yet</p>
              <p className="text-[14px] leading-relaxed text-ink-secondary">Your mentor&apos;s sessions will show here once they&apos;re booked.</p>
            </section>
          ) : null}
          <NumbersCard d={d} />
        </div>
      </div>

      <JourneyTrack days={d.journeyDays} mission={d.mission} />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
        <WhereYouStand readiness={d.readiness} focus={d.focus} />
        <div className="flex flex-col gap-6">
          <RecentCard items={d.recentActivity.slice(0, 3)} nowIso={nowIso} />
          <HelpLinks />
        </div>
      </div>
    </div>
  );
}
