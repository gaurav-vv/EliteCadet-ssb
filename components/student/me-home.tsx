import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { RadarChart } from "@/components/charts/radar-chart";
import { CalendarLeaf, WeeksBar } from "@/components/charts/small-visuals";
import { Button } from "@/components/ui/button";
import { dayMonth, shortDay } from "@/lib/student/home-format";
import { profileChips, recheckProgress, strongCount } from "@/lib/student/me";
import type { DiagnosticOverview } from "@/types/diagnostic";
import type { NotificationRecord } from "@/types/notifications";
import type { ReadinessProfile } from "@/types/readiness";
import type { Roadmap } from "@/types/roadmap";
import type { StudentPreferences } from "@/types/student";

// The student's Me tab (Field Manual, T123, owner-approved 2026-12-24): who you are and your SSB
// countdown, then one tile per page behind it, each showing one real fact. A tile whose data
// failed to load drops its detail line and still links through.

const SPLIT = ["bg-brand-accent", "bg-[#79a58b]", "bg-[#c4d8cb]"];
const DOT = ["bg-brand-accent", "bg-[#79a58b]", "bg-[#c4d8cb]"];
const STATE_WORDS = [
  ["Needs attention", "#8f5600"],
  ["Developing", "#4a5a70"],
  ["Improving", "#1b4d2e"],
  ["Strong", "#167a35"],
] as const;

export interface MeHomeProps {
  fullName: string;
  hasAcademy: boolean;
  nowIso: string;
  prefs?: StudentPreferences;
  roadmap?: Roadmap;
  readiness: ReadinessProfile | null;
  diagnostic?: DiagnosticOverview;
  assessments?: { count: number; nextDueAt: string | null };
  notifications?: { unread: number; items: NotificationRecord[] };
  signOut: () => void | Promise<void>;
}

export function MeHome(p: MeHomeProps) {
  const initials = p.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "ME";
  const days = p.roadmap?.daysToTarget ?? null;
  const target = p.prefs?.targetSsbDate ?? null;
  return (
    <div className="field-manual flex flex-col gap-6 pb-10 sm:gap-8">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Me</p>
        <h1 className="text-[30px] leading-tight font-bold text-ink sm:text-[40px]">Your preparation</h1>
        <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Your plan, your progress and your settings.</p>
      </div>

      <section aria-label="You" className="grid grid-cols-[minmax(0,1fr)] items-center gap-5 rounded-panel border border-l-4 border-hairline border-l-ink bg-white px-5 py-5 sm:px-8 sm:py-7 md:grid-cols-2 md:gap-10">
        <div className="flex items-center gap-4 sm:gap-5">
          <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-full bg-ink text-[20px] font-bold text-white sm:size-16">
            {initials}
          </span>
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-serif)] text-[22px] leading-tight font-bold text-ink sm:text-[26px]">{p.fullName}</p>
            <p className="mt-1 text-[14px] text-ink-secondary">{p.hasAcademy ? "Student in an academy" : "Preparing on your own"}</p>
          </div>
        </div>
        {target && days !== null && days >= 0 ? (
          <div className="flex items-center gap-4 border-t border-(--rule) pt-4 md:border-t-0 md:pt-0">
            <p className="text-center">
              <span className="block font-[family-name:var(--font-serif)] text-[40px] leading-none font-bold text-ink">{days}</span>
              <span className="text-[13px] text-ink-secondary">{days === 1 ? "day to go" : "days to go"}</span>
            </p>
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <p className="text-[15px] font-semibold text-ink">{longDate(target)}</p>
              <WeeksBar daysToTarget={days} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5 border-t border-(--rule) pt-4 md:border-t-0 md:pt-0">
            <p className="label-muted">Your SSB date</p>
            <p className="text-[15px] text-ink-secondary">{target && days !== null && days < 0 ? "Your saved date has passed." : p.prefs ? "Not set yet" : "We couldn't load your date."}</p>
            <Button asChild variant="outline" className="w-fit border-brand-accent bg-white text-brand-accent no-underline hover:bg-(--tint-selected) hover:text-brand-accent">
              <Link href="/student/profile">{target ? "Change date" : "Set a date"}</Link>
            </Button>
          </div>
        )}
      </section>

      <section aria-labelledby="me-tiles" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">Everything about you</p>
          <h2 id="me-tiles" className="text-[22px] font-bold text-ink sm:text-[26px]">
            Plan, progress and settings
          </h2>
        </div>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-3">
          <PlanTile roadmap={p.roadmap} />
          <ProgressTile readiness={p.readiness} />
          <AssessmentsTile data={p.assessments} />
          <DiagnosticTile d={p.diagnostic} nowIso={p.nowIso} />
          <NotificationsTile data={p.notifications} />
          <ProfileTile prefs={p.prefs} />
        </ul>
      </section>

      <form action={p.signOut}>
        <Button type="submit" variant="outline" className="min-h-11 w-full border-brand-accent bg-white text-brand-accent hover:bg-(--tint-selected) hover:text-brand-accent sm:w-auto">
          Sign out
        </Button>
      </form>
    </div>
  );
}

function longDate(d: string): string {
  return new Date(`${d}T12:00:00+05:30`).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

function Tile({ href, title, note, head, children, className = "" }: { href: string; title: string; note: string; head?: React.ReactNode; children?: React.ReactNode; className?: string }) {
  return (
    <li className={`min-w-0 ${className}`}>
      <Link href={href} className="flex h-full flex-col gap-3 rounded-card border border-hairline bg-white p-5 no-underline sm:p-6">
        <span className="flex items-center justify-between gap-3">
          <span className="text-[18px] font-bold text-ink sm:text-[20px]">{title}</span>
          {head}
        </span>
        <span className="text-[14px] leading-snug text-ink-secondary">{note}</span>
        {children && <span className="mt-auto flex flex-col gap-2.5 pt-1">{children}</span>}
        <span className="inline-flex items-center gap-1 text-[15px] font-semibold text-brand-accent">
          Open <ArrowRight aria-hidden="true" size={15} />
        </span>
      </Link>
    </li>
  );
}

const Badge = ({ n, label }: { n: number; label: string }) => (
  <span role="img" aria-label={label} className="flex size-11 shrink-0 items-center justify-center rounded-full border border-(--accent-warm) bg-[#fdf1e6] text-[18px] font-bold text-[#a14b05]">
    {n}
  </span>
);
const quiet = (t: string) => <span className="text-[14px] text-ink-secondary">{t}</span>;

function PlanTile({ roadmap }: { roadmap?: Roadmap }) {
  const plan = roadmap?.weekPlan ?? [];
  const total = plan.reduce((n, w) => n + w.minutes, 0);
  return (
    <Tile href="/student/roadmap" title="Your plan" note="Your stage, focus areas and how to split your daily time." head={total > 0 ? <span className="text-[13px] text-ink-secondary">{total} min a day</span> : undefined}>
      {!roadmap ? (
        quiet("We couldn't load your plan.")
      ) : plan.length === 0 ? (
        <>
          <span aria-hidden="true" className="h-3.5 rounded-full bg-(--rule)" />
          {quiet("Take the starting-point check to see your plan.")}
        </>
      ) : (
        <>
          <span role="img" aria-label={`Daily time: ${plan.map((w) => `${w.label} ${w.minutes} minutes`).join(", ")}`} className="flex h-5 gap-0.5 overflow-hidden rounded-full">
            {plan.map((w, i) => (
              <span key={w.label} style={{ flex: w.minutes }} className={SPLIT[i % 3]} />
            ))}
          </span>
          <span className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-ink">
            {plan.map((w, i) => (
              <span key={w.label} className="inline-flex items-center gap-1.5">
                <span aria-hidden="true" className={`size-2.5 rounded-full ${DOT[i % 3]}`} />
                {w.label} <b>{w.minutes} min</b>
              </span>
            ))}
          </span>
        </>
      )}
    </Tile>
  );
}

function ProgressTile({ readiness }: { readiness: ReadinessProfile | null }) {
  const dims = readiness?.dimensions ?? [];
  const c = strongCount(dims);
  const none = dims.every((d) => d.state === "not_enough_evidence");
  return (
    <Tile href="/student/progress" title="Progress and readiness" note="How each area is going, with the evidence behind it." className="md:row-span-2">
      {!readiness ? (
        quiet("We couldn't load your readiness.")
      ) : (
        <>
          <span className="flex justify-center">
            <RadarChart dims={dims} compact />
          </span>
          {!none && (
            <span className="flex flex-wrap justify-center gap-x-3.5 gap-y-1 text-[13px] text-ink">
              {STATE_WORDS.map(([w, col]) => (
                <span key={w} className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: col }} />
                  {w}
                </span>
              ))}
            </span>
          )}
          <span className="text-center text-[16px] font-semibold text-brand-accent">{none ? "No evidence yet. It builds as you practise." : `${c.good} of ${c.total} areas strong or improving`}</span>
        </>
      )}
    </Tile>
  );
}

function AssessmentsTile({ data }: { data?: { count: number; nextDueAt: string | null } }) {
  return (
    <Tile href="/student/assessments" title="Assessments" note="Work your mentor set, and their reviews." head={data && data.count > 0 ? <Badge n={data.count} label={`${data.count} open`} /> : undefined}>
      {!data ? (
        quiet("We couldn't load your assessments.")
      ) : data.count === 0 ? (
        quiet("None open.")
      ) : (
        <span className="flex items-center gap-4">
          {data.nextDueAt && <CalendarLeaf iso={data.nextDueAt} />}
          <span className="flex flex-col gap-0.5">
            <span className="text-[16px] font-semibold text-ink">{data.nextDueAt ? `Next due ${shortDay(data.nextDueAt)}` : "No due date"}</span>
            <span className="text-[14px] text-ink-secondary">{data.count} open</span>
          </span>
        </span>
      )}
    </Tile>
  );
}

function DiagnosticTile({ d, nowIso }: { d?: DiagnosticOverview; nowIso: string }) {
  const last = d ? (d.latest ?? d.baseline) : null;
  const pct = last && d ? recheckProgress(last.submittedAt, d.nextAllowedAt, nowIso) : null;
  const open = last && (d?.nextAllowedAt === null || (d?.nextAllowedAt && Date.parse(d.nextAllowedAt) <= Date.parse(nowIso)));
  return (
    <Tile href="/student/diagnostic" title="Starting-point check" note="Your diagnostic, and a re-check once a week." head={d && !last ? <span className="label-warm">Do this first</span> : undefined}>
      {!d ? (
        quiet("We couldn't load your check.")
      ) : !last ? (
        <>
          <Timeline pct={0} />
          <span className="flex justify-between text-[13px] text-ink-secondary">
            <span>Not taken</span>
            <span>Re-check</span>
          </span>
        </>
      ) : (
        <>
          <Timeline pct={open ? 100 : (pct ?? 0)} />
          <span className="flex justify-between text-[13px] text-ink-secondary">
            <span>Taken {dayMonth(last.submittedAt)}</span>
            <span>{open ? "Re-check open now" : d.nextAllowedAt ? `Re-check ${dayMonth(d.nextAllowedAt)}` : ""}</span>
          </span>
        </>
      )}
    </Tile>
  );
}

function Timeline({ pct }: { pct: number }) {
  return (
    <span aria-hidden="true" className="relative block h-3.5">
      <span className="absolute inset-x-1.5 top-1.5 h-[3px] rounded-full bg-(--rule)" />
      <span className="absolute top-1.5 left-1.5 h-[3px] rounded-full bg-brand-accent" style={{ width: `calc(${pct}% - 6px)` }} />
      <span className="absolute top-px left-0 size-3 rounded-full bg-brand-accent" />
      <span className="absolute top-px right-0 box-border size-3 rounded-full border-2 border-brand-accent bg-white" />
    </span>
  );
}

function NotificationsTile({ data }: { data?: { unread: number; items: NotificationRecord[] } }) {
  return (
    <Tile href="/student/notifications" title="Notifications" note="Everything we've told you, in one list." head={data && data.unread > 0 ? <Badge n={data.unread} label={`${data.unread} unread`} /> : undefined}>
      {!data ? (
        quiet("We couldn't load your notifications.")
      ) : data.items.length === 0 ? (
        quiet("Nothing new.")
      ) : (
        <span className="flex flex-col gap-1.5">
          {data.items.slice(0, 3).map((n) => (
            <span key={n.id} className={`flex items-center gap-2.5 text-[14px] ${n.readAt ? "text-ink-secondary" : "font-semibold text-ink"}`}>
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${n.readAt ? "bg-[#d6d2c6]" : "bg-(--accent-warm)"}`} />
              <span className="min-w-0 truncate">
                {n.title}
                {!n.readAt && <span className="sr-only"> (unread)</span>}
              </span>
            </span>
          ))}
        </span>
      )}
    </Tile>
  );
}

function ProfileTile({ prefs }: { prefs?: StudentPreferences }) {
  const chips = prefs ? profileChips(prefs) : [];
  return (
    <Tile href="/student/profile" title="Profile and preferences" note="Your entry, target date, language and daily time." className="md:col-span-3">
      {!prefs ? (
        quiet("We couldn't load your details.")
      ) : (
        <span className="flex flex-wrap gap-2">
          {chips.map((c) => (
            <span key={c} className="rounded-pill border border-hairline bg-surface-base px-3 py-1 text-[13px] font-semibold text-ink">
              {c}
            </span>
          ))}
        </span>
      )}
    </Tile>
  );
}
