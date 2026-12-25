import { IntentPrefetchLink as Link } from "@/components/ui/intent-prefetch-link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BigStat } from "@/components/ui/page-section";
import { StepCircle } from "@/components/ui/step-circle";
import type { DashboardMetric, DashboardTask } from "@/types/academy";
import type { AcademyDashboard as AcademyDashboardData } from "@/types/dashboards";

interface AcademyDashboardProps {
  data: AcademyDashboardData;
  view: { metrics: DashboardMetric[]; tasks: DashboardTask[] };
  adminFirstName: string;
}

// The academy admin's Home (Field Manual, T123, owner-approved 2026-12-25): what needs attention,
// in order, then the academy in six numbers and who is flagged. Every value comes from
// lib/server/dashboards (real rows).
const actionFor = (href: string) =>
  href.startsWith("/academy/performance")
    ? "Open performance"
    : href.startsWith("/academy/assessments")
      ? "See assessments"
      : href.startsWith("/academy/batches")
        ? "Open batches"
        : href.startsWith("/academy/mentors")
          ? "Open mentors"
          : href.startsWith("/academy/sessions")
            ? "Open sessions"
            : "Open students";

export function AcademyDashboard({
  data,
  view,
  adminFirstName,
}: AcademyDashboardProps) {
  const steps = view.tasks
    .slice(0, 3)
    .map((t) => ({ title: t.title, why: t.description, href: t.href }));
  return (
    <div className="field-manual flex flex-col gap-6 sm:gap-8">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">{data.academyName}</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Welcome back, {adminFirstName}
        </h1>
        <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          {steps.length > 0
            ? `${steps.length === 1 ? "One thing needs" : `${steps.length} things need`} attention, most urgent first.`
            : "Nothing needs attention right now. Flagged students, waiting reviews and unassigned batches show up here."}
        </p>
      </div>

      {steps.length > 0 && (
        <ol className="flex flex-col gap-3" aria-label="Needs attention">
          {steps.map((s, i) =>
            i === 0 ? (
              <li
                key={s.href}
                className="do-first flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6"
              >
                <div className="flex min-w-0 flex-1 gap-4">
                  <StepCircle tone="first" size="lg">
                    1
                  </StepCircle>
                  <div className="flex min-w-0 flex-col gap-1.5">
                    <p className="label-warm">1 · Do this first</p>
                    <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[23px]">
                      {s.title}
                    </p>
                    <p className="text-[15px] leading-relaxed text-ink-secondary">
                      {s.why}
                    </p>
                  </div>
                </div>
                <Button
                  asChild
                  size="primary"
                  className="w-full no-underline sm:w-fit sm:shrink-0"
                >
                  <Link href={s.href}>
                    {actionFor(s.href)}
                    <ArrowRight aria-hidden="true" size={16} />
                  </Link>
                </Button>
              </li>
            ) : (
              <li
                key={s.href}
                className="flex flex-col gap-3 rounded-card border border-hairline bg-white p-5 sm:flex-row sm:items-center sm:gap-5 sm:px-6"
              >
                <div className="flex min-w-0 flex-1 gap-4">
                  <StepCircle>{i + 1}</StepCircle>
                  <div className="flex min-w-0 flex-col gap-1">
                    <p className="text-[17px] font-semibold text-ink">
                      {s.title}
                    </p>
                    <p className="text-[14.5px] leading-snug text-ink-secondary">
                      {s.why}
                    </p>
                  </div>
                </div>
                <Button
                  asChild
                  size="primary"
                  variant="outline"
                  className="w-full border-brand-accent bg-white text-brand-accent no-underline hover:bg-(--tint-selected) hover:text-brand-accent sm:w-fit sm:shrink-0"
                >
                  <Link href={s.href}>{actionFor(s.href)}</Link>
                </Button>
              </li>
            ),
          )}
        </ol>
      )}

      <section
        aria-labelledby="academy-title"
        className="flex flex-col gap-6 rounded-panel border border-hairline bg-white p-5 sm:p-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1.5">
            <p className="eyebrow">At a glance</p>
            <h2
              id="academy-title"
              className="text-[22px] font-bold text-ink sm:text-[26px]"
            >
              Your academy
            </h2>
          </div>
          <Link
            href="/academy/students"
            className="inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-brand-accent no-underline hover:underline"
          >
            All students <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-3 sm:gap-x-8 sm:gap-y-7">
          {view.metrics.map((m) => (
            <BigStat key={m.id} value={m.value} label={m.label} />
          ))}
          <BigStat
            value={String(data.sessionsNext7Days)}
            label="Sessions in the next 7 days"
          />
        </div>
        {data.attention.length > 0 && (
          <div className="flex flex-col">
            <h3 className="label-muted mb-1">Flagged for a look</h3>
            <ul>
              {data.attention.map((a) => (
                <li key={a.studentId} className="border-t border-(--rule)">
                  <Link
                    href={`/academy/students/${a.studentId}`}
                    className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3.5 no-underline hover:bg-(--tint-selected)"
                  >
                    <span className="text-[15.5px] font-semibold text-ink">
                      {a.name}
                    </span>
                    <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#a14b05]">
                      <span
                        aria-hidden="true"
                        className="size-2 rounded-full bg-[#a14b05]"
                      />
                      {a.reason}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
