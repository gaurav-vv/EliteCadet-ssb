import Link from "next/link";
import { ArrowRight } from "lucide-react";
import {
  Fact,
  Row,
  Rows,
  StatsPanel,
} from "@/components/academy/progress/progress-parts";
import { StatusDot } from "@/components/admin/people/people-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { CONTENT_CATEGORIES, type ContentCategory } from "@/types/content";
import type { PlatformAnalytics } from "@/types/analytics";

const pct = (v: number | null) => (v === null ? "—" : `${v}%`);
export const WINDOW_LABEL: Record<number, string> = {
  30: "Last 30 days",
  90: "Last 90 days",
  365: "Last 12 months",
};
const MONTH = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const more =
  "inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-brand-accent no-underline hover:underline";

// Platform Analytics (Field Manual, T123): same data as before, as number panels and ruled lists.
export function AnalyticsView({ d }: { d: PlatformAnalytics }) {
  const window = d.window;
  const maxPublished = Math.max(1, ...d.content.map((c) => c.published));
  return (
    <>
      <StatsPanel
        label="Platform"
        items={[
          {
            value: String(d.totals.academies),
            label:
              d.totals.academies > d.totals.academiesActive
                ? `Academies (${d.totals.academies - d.totals.academiesActive} suspended)`
                : "Academies",
          },
          { value: String(d.totals.students), label: "Students" },
          { value: String(d.totals.mentors), label: "Mentors" },
          { value: String(d.totals.batchesActive), label: "Active batches" },
        ]}
      />
      <StatsPanel
        label={WINDOW_LABEL[window]}
        items={[
          { value: String(d.totals.newUsers), label: "New accounts" },
          { value: String(d.activity.sessionsHeld), label: "Sessions held" },
          { value: String(d.activity.submissions), label: "Submissions" },
          { value: String(d.activity.reviews), label: "Reviews" },
          { value: pct(d.activity.avgScorePct), label: "Average score" },
          { value: pct(d.activity.attendancePct), label: "Attendance" },
          {
            value: String(d.activity.libraryCompletions),
            label: "Library reads",
          },
        ]}
      />

      <Section
        id="academies"
        eyebrow="Academies"
        title="By academy"
        sub={`Activity figures cover the ${WINDOW_LABEL[window].toLowerCase()}.`}
      >
        {d.academies.length === 0 ? (
          <p className="text-[15px] text-ink-secondary">
            No academies yet. Create one from Academies.
          </p>
        ) : (
          <Rows>
            {d.academies.map((a) => (
              <Row key={a.id} title={a.name} href={`/admin/academies/${a.id}`}>
                <StatusDot active={a.status === "active"} />
                <Fact label="Students" value={a.students} />
                <Fact label="Mentors" value={a.mentors} />
                <Fact label="Sessions" value={a.sessionsHeld} />
                <Fact label="Submissions" value={a.submissions} />
                <Fact label="Avg score" value={pct(a.avgScorePct)} />
                <Fact label="Attendance" value={pct(a.attendancePct)} />
              </Row>
            ))}
          </Rows>
        )}
        <Link href="/admin/academies" className={more}>
          Academies <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </Section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section
          id="months"
          eyebrow="Months"
          title="By month"
          sub="Last six months, IST."
        >
          {d.monthly.every(
            (m) => m.newUsers + m.submissions + m.reviews === 0,
          ) ? (
            <p className="text-[15px] text-ink-secondary">
              No activity yet. Accounts, submissions and reviews appear here
              month by month.
            </p>
          ) : (
            <Rows>
              {d.monthly.map((m) => (
                <Row
                  key={m.month}
                  title={MONTH.format(new Date(`${m.month}-15T00:00:00Z`))}
                >
                  <Fact label="New accounts" value={m.newUsers} />
                  <Fact label="Submissions" value={m.submissions} />
                  <Fact label="Reviews" value={m.reviews} />
                </Row>
              ))}
            </Rows>
          )}
        </Section>

        <Section id="content" eyebrow="Content" title="Published content">
          {d.content.length === 0 ? (
            <p className="text-[15px] text-ink-secondary">
              Nothing published yet. Publish items from the Library.
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {d.content.map((c) => (
                <li
                  key={c.category}
                  className="grid grid-cols-[130px_1fr_36px] items-center gap-3 text-[14.5px]"
                >
                  <span className="text-ink">
                    {CONTENT_CATEGORIES[c.category as ContentCategory] ??
                      c.category}
                  </span>
                  <span
                    className="h-2 overflow-hidden rounded-full bg-(--rule)"
                    aria-hidden="true"
                  >
                    <span
                      className="block h-full rounded-full bg-brand-accent"
                      style={{
                        width: `${(c.published / maxPublished) * 100}%`,
                      }}
                    />
                  </span>
                  <span className="text-right font-bold text-ink">
                    {c.published}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/content" className={more}>
            Library <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </Section>
      </div>
    </>
  );
}
