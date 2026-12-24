import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Bell, ClipboardList, Flag, LineChart, UserRound } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { formatDailyMinutes, formatDateOnly, formatDaysToTarget } from "@/components/me/format";
import { BlockHead, MeHeader, panel } from "@/components/me/me-header";
import { Button } from "@/components/ui/button";
import { getMyUnreadCount } from "@/lib/server/notifications/service";
import { getMyRoadmap } from "@/lib/server/roadmap/service";
import { getMyPreferences } from "@/lib/server/student/preferences";
import { ENTRY_SCHEMES, PREPARATION_STAGES } from "@/types/student";

export const metadata: Metadata = { title: "Me" };

const ICONS = { progress: LineChart, assessments: ClipboardList, diagnostic: Flag, profile: UserRound, notifications: Bell } as const;

const ROWS: { key: keyof typeof ICONS; href: string; title: string; note: string }[] = [
  { key: "progress", href: "/student/progress", title: "Progress and readiness", note: "How each area is going, with the evidence behind it." },
  { key: "assessments", href: "/student/assessments", title: "Assessments", note: "Work your mentor set, and their reviews." },
  { key: "diagnostic", href: "/student/diagnostic", title: "Starting-point check", note: "Your diagnostic, and a re-check once a week." },
  { key: "profile", href: "/student/profile", title: "Profile and preferences", note: "Your entry, target date, language and daily time." },
  { key: "notifications", href: "/student/notifications", title: "Notifications", note: "Everything we've told you, in one list." },
];

const NOT_SET = "Not set";

// Everything about you (T123, Field Manual): your plan first with the one
// main action, then your records and settings, then your details.
export default async function MePage() {
  const now = new Date().toISOString();
  const [roadmap, prefs, unread] = await Promise.all([getMyRoadmap(now), getMyPreferences(), getMyUnreadCount()]);
  const plan = roadmap.ok && roadmap.data ? roadmap.data : null;
  const p = prefs.ok && prefs.data ? prefs.data : null;
  const meta: Partial<Record<keyof typeof ICONS, string>> = { notifications: unread > 0 ? `${unread} unread` : undefined };

  return (
    <div className="flex flex-col gap-6 pb-10 lg:gap-8">
      <MeHeader eyebrow="Me" title="Your preparation" intro="Your plan, your progress and your settings, in one place." />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="flex flex-col gap-6 lg:col-span-2 lg:gap-8">
          <section aria-labelledby="me-plan" className={panel("gap-4 px-4 py-5 sm:gap-5 sm:p-8")}>
            {plan ? (
              <>
                <BlockHead id="me-plan" label="Your plan · Suggested stage" title={plan.stage.label} intro={plan.stage.explanation} />
                <dl className="flex flex-col border-t border-(--rule) sm:grid sm:grid-cols-3 sm:border-b">
                  <div className="flex justify-between gap-4 border-b border-(--rule) py-3 text-[15px] sm:flex-col sm:justify-start sm:gap-1 sm:border-b-0 sm:py-4">
                    <dt className="text-ink-secondary sm:text-[14px]">SSB date</dt>
                    <dd className="font-semibold text-ink sm:font-[family-name:var(--font-serif)] sm:text-[20px] sm:font-bold">{formatDaysToTarget(plan.daysToTarget) ?? NOT_SET}</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-(--rule) py-3 text-[15px] sm:flex-col sm:justify-start sm:gap-1 sm:border-b-0 sm:border-l sm:py-4 sm:pl-5">
                    <dt className="text-ink-secondary sm:text-[14px]">
                      <span className="sm:hidden">Focus</span>
                      <span className="hidden sm:inline">This week&apos;s focus</span>
                    </dt>
                    <dd className="text-right font-semibold text-ink sm:text-left sm:text-[16px]">{plan.focus.length > 0 ? plan.focus.map((f) => f.name).join(", ") : "Nothing yet"}</dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-(--rule) py-3 text-[15px] sm:flex-col sm:justify-start sm:gap-1 sm:border-b-0 sm:border-l sm:py-4 sm:pl-5">
                    <dt className="text-ink-secondary sm:text-[14px]">Daily time</dt>
                    <dd className="font-semibold text-ink sm:font-[family-name:var(--font-serif)] sm:text-[20px] sm:font-bold">{formatDailyMinutes(p?.dailyStudyMinutes ?? null) ?? NOT_SET}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <>
                <BlockHead id="me-plan" label="Your plan" title="Your plan" />
                <RetryErrorState message={roadmap.error?.message ?? "We couldn't load your plan. Please try again."} />
              </>
            )}
            <Button asChild size="primary" className="min-h-12 w-full no-underline sm:w-fit">
              <Link href="/student/roadmap">
                Open your plan <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </Button>
          </section>

          <section aria-labelledby="me-more" className={panel("gap-2 px-4 pt-5 pb-1 sm:gap-3 sm:px-8 sm:pt-8 sm:pb-3")}>
            <BlockHead id="me-more" label="Everything else" title="Your records and settings" size="sm" />
            <ul>
              {ROWS.map((r) => {
                const Icon = ICONS[r.key];
                const m = meta[r.key];
                return (
                  <li key={r.href} className="border-t border-(--rule)">
                    <Link href={r.href} className="flex min-h-[72px] items-center gap-3.5 py-3 text-ink no-underline hover:bg-surface-base sm:min-h-[76px] sm:gap-4.5 sm:px-1">
                      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-control border border-hairline">
                        <Icon size={20} className="text-ink" />
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className="text-[16px] font-semibold sm:text-[17px]">{r.title}</span>
                          {m && <span className="text-[13px] text-ink-secondary sm:hidden">{m}</span>}
                        </span>
                        <span className="text-[14px] leading-snug text-ink-secondary sm:text-[15px]">{r.note}</span>
                      </span>
                      {m && <span className="hidden shrink-0 text-[14px] text-ink-secondary sm:inline">{m}</span>}
                      <ArrowRight aria-hidden="true" size={18} className="hidden shrink-0 text-ink-secondary sm:block" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="flex flex-col gap-6 lg:gap-8">
          <section aria-labelledby="me-details" className={panel("hidden gap-1 p-7 lg:flex")}>
            <div className="flex items-center gap-3.5 border-b border-(--rule) pb-4">
              <span aria-hidden="true" className="flex size-13 shrink-0 items-center justify-center rounded-full bg-ink text-[18px] font-semibold text-white">
                {initials(p?.fullName ?? "")}
              </span>
              <h2 id="me-details" className="me-sans-heading text-[18px] font-semibold text-ink">
                {p?.fullName || "Your details"}
              </h2>
            </div>
            {p ? (
              <dl className="ruled">
                <DetailRow label="Entry" value={p.entryScheme ? ENTRY_SCHEMES[p.entryScheme] : NOT_SET} />
                <DetailRow label="Target SSB date" value={formatDateOnly(p.targetSsbDate) ?? NOT_SET} />
                <DetailRow label="Where you are" value={p.preparationStage ? PREPARATION_STAGES[p.preparationStage] : NOT_SET} />
                <DetailRow label="Language" value={p.preferredLanguage === "hi" ? "Hindi" : "English"} />
              </dl>
            ) : (
              <p className="py-3 text-[15px] text-ink-secondary">We couldn&apos;t load your details. Open your profile to see them.</p>
            )}
            <Button asChild size="primary" variant="outline" className="mt-2 border-brand-accent text-brand-accent no-underline">
              <Link href="/student/profile">Edit your details</Link>
            </Button>
          </section>

          <section aria-labelledby="me-ai" className={panel("hidden gap-2 p-7 lg:flex")}>
            <h2 id="me-ai" className="label-muted">
              Stuck on something?
            </h2>
            <p className="text-[15px] leading-normal text-ink-secondary">Ask the AI Mentor. Answers come from approved lessons and your own progress.</p>
            <Link href="/student/mentor" className="inline-flex min-h-11 w-fit items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
              Ask a question
            </Link>
          </section>

          <Link href="/student/mentor" className="flex min-h-14 items-center justify-between rounded-card border border-hairline bg-white px-4 text-[15px] text-ink no-underline lg:hidden">
            <span>
              Stuck? <span className="font-semibold text-brand-accent">Ask the AI Mentor</span>
            </span>
            <ArrowRight aria-hidden="true" size={16} className="text-ink-secondary" />
          </Link>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-3 text-[15px]">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-right text-ink">{value}</dd>
    </div>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}
