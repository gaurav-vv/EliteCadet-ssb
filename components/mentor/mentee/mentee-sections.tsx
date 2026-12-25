import Link from "next/link";
import { CategoryBars } from "@/components/progress/progress-views";
import { ScoreTrendChart } from "@/components/progress/score-trend-chart-lazy";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { CONTENT_CATEGORIES } from "@/types/content";
import type {
  MenteePracticeAnswer,
  MenteePracticeAttempt,
} from "@/types/practice";
import type { ProgressSummary, StudentProgress } from "@/types/progress";
import type {
  ReadinessConfidence,
  ReadinessProfile,
  ReadinessState,
} from "@/types/readiness";

// Mentor-only parts of the mentee page (Field Manual, T123). The shared progress and readiness
// views (used by Student and Academy) are untouched; this reuses their chart and bars.
export function Section({
  id,
  eyebrow,
  title,
  sub,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  sub?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      className="scroll-mt-24 flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8"
    >
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">{eyebrow}</p>
        <h2
          id={`${id}-h`}
          className="text-[22px] leading-snug font-bold text-ink sm:text-[24px]"
        >
          {title}
        </h2>
        {sub && (
          <p className="text-[14.5px] leading-relaxed text-ink-secondary">
            {sub}
          </p>
        )}
      </div>
      {children}
    </section>
  );
}

export function Identity({
  name,
  email,
  batch,
  mentors,
  lastLogin,
  ariaLabel = "Mentee details",
  extra = [],
}: {
  name: string;
  email: string;
  batch: string | null;
  mentors: string;
  lastLogin: string | null;
  // Academy reuse: a different screen-reader label and extra fact cells (e.g. Account).
  ariaLabel?: string;
  extra?: [string, React.ReactNode][];
}) {
  const cells: [string, React.ReactNode][] = [
    ["Batch", batch ?? "—"],
    ["Mentors on this batch", mentors || "—"],
    ["Last login", lastLogin ?? "Never"],
    ...extra,
  ];
  return (
    <section
      aria-label={ariaLabel}
      className="flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-7"
    >
      <div className="flex items-center gap-4 sm:gap-5">
        <span
          aria-hidden="true"
          className="flex size-15 shrink-0 items-center justify-center rounded-full bg-(--tint-selected) text-[20px] font-semibold text-brand-accent sm:size-18 sm:text-[24px]"
        >
          {name.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-bold text-ink sm:text-[34px]">
            {name}
          </h1>
          <p className="truncate text-[15px] text-ink-secondary">{email}</p>
        </div>
      </div>
      <dl
        className={`grid gap-4 border-t border-(--rule) pt-5 sm:gap-7 ${cells.length > 3 ? "sm:grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-3"}`}
      >
        {cells.map(([k, v]) => (
          <div key={k} className="flex flex-col gap-1">
            <dt className="label-muted">{k}</dt>
            <dd className="text-[15.5px] font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function JumpNav({ items }: { items: { id: string; label: string }[] }) {
  return (
    <nav
      aria-label="On this page"
      className="flex gap-6 overflow-x-auto border-b border-hairline sm:gap-7"
    >
      {items.map((i, n) => (
        <a
          key={i.id}
          href={`#${i.id}`}
          className={`inline-flex min-h-11 shrink-0 items-center border-b-[3px] text-[15px] no-underline ${n === 0 ? "-mb-px border-brand-accent font-bold text-ink" : "border-transparent text-ink-secondary hover:text-ink"}`}
        >
          {i.label}
        </a>
      ))}
    </nav>
  );
}

const pct = (v: number | null) => (v === null ? "—" : `${v}%`);

function Big({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-serif text-[32px] leading-tight text-ink sm:text-[34px]">
        {value}
      </span>
      <span className="text-[13.5px] text-ink-secondary">{label}</span>
    </div>
  );
}

function EmptyCard({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5 rounded-card border border-hairline px-5 py-9 text-center">
      <p className="text-[17px] font-semibold text-ink">{title}</p>
      <p className="max-w-[420px] text-[14.5px] text-ink-secondary">{text}</p>
    </div>
  );
}

export function ProgressSection({
  progress,
  firstName,
  emptyHint,
}: {
  progress: StudentProgress;
  firstName: string;
  emptyHint: string;
}) {
  const { summary, trend, categories, strength, weakArea, recentFeedback } =
    progress;
  return (
    <Section
      id="progress"
      eyebrow="Progress"
      title={`How ${firstName} is doing`}
      sub={
        trend.length
          ? "Each point is one mentor-reviewed assessment."
          : undefined
      }
    >
      {trend.length === 0 ? (
        <EmptyCard title="No reviewed scores yet" text={emptyHint} />
      ) : (
        <>
          <Stats summary={summary} />
          <div className="grid gap-6 border-t border-(--rule) pt-5 lg:grid-cols-2 lg:gap-10">
            <div>
              <h3 className="mb-2 text-[16px] font-semibold text-ink">
                Score trend
              </h3>
              <ScoreTrendChart points={trend} />
              <details className="mt-2 text-[13px]">
                <summary className="min-h-9 cursor-pointer py-1.5 text-ink-secondary">
                  View as table
                </summary>
                <ul className="mt-1">
                  {trend.map((p) => (
                    <li
                      key={p.assessmentId}
                      className="flex justify-between gap-3 border-t border-(--rule) py-1.5"
                    >
                      <span className="text-ink">
                        {p.title}{" "}
                        <span className="text-ink-secondary">
                          · {formatIstDay(p.reviewedAt)}
                        </span>
                      </span>
                      <span className="text-ink">
                        {p.score}/{p.maxScore} ({p.scorePct}%)
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
            <div className="flex flex-col gap-3">
              <h3 className="text-[16px] font-semibold text-ink">By area</h3>
              <p className="text-[13.5px] text-ink-secondary">
                {strength && weakArea
                  ? `Strongest: ${CONTENT_CATEGORIES[strength.category]} · Needs work: ${CONTENT_CATEGORIES[weakArea.category]}`
                  : "Strengths and weak areas appear once two areas are reviewed."}
              </p>
              <CategoryBars categories={categories} />
            </div>
          </div>
          <div className="border-t border-(--rule) pt-5">
            <h3 className="mb-3 text-[16px] font-semibold text-ink">
              Recent mentor feedback
            </h3>
            {recentFeedback.length === 0 ? (
              <p className="text-[14px] text-ink-secondary">
                No written feedback yet.
              </p>
            ) : (
              <ul className="flex flex-col gap-4">
                {recentFeedback.map((f) => (
                  <li
                    key={f.assessmentId}
                    className="text-[14px] leading-relaxed"
                  >
                    <p className="text-[15px] font-semibold text-ink">
                      {f.title}
                    </p>
                    {f.strengths && (
                      <p className="text-ink-secondary">
                        <span className="font-semibold text-ink">
                          Strengths:
                        </span>{" "}
                        {f.strengths}
                      </p>
                    )}
                    {f.improvementAreas && (
                      <p className="text-ink-secondary">
                        <span className="font-semibold text-ink">Work on:</span>{" "}
                        {f.improvementAreas}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </Section>
  );
}

function Stats({ summary }: { summary: ProgressSummary }) {
  return (
    <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
      <Big value={pct(summary.avgScorePct)} label="Average score" />
      <Big value={summary.reviewedCount} label="Reviewed" />
      <Big value={pct(summary.attendancePct)} label="Attendance" />
      <Big value={summary.contentCompleted} label="Library read" />
    </div>
  );
}

const STATE: Record<ReadinessState, { label: string; cls: string }> = {
  strong: { label: "Strong", cls: "text-[#167a35] bg-[#167a35]" },
  improving: { label: "Improving", cls: "text-brand-accent bg-brand-accent" },
  developing: {
    label: "Developing",
    cls: "text-ink-secondary bg-ink-secondary",
  },
  needs_attention: {
    label: "Needs attention",
    cls: "text-[#a14b05] bg-[#a14b05]",
  },
  not_enough_evidence: {
    label: "Not enough evidence yet",
    cls: "text-ink-secondary bg-ink-secondary",
  },
};
const CONFIDENCE: Record<ReadinessConfidence, string> = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Low confidence",
};

export function ReadinessSection({ profile }: { profile: ReadinessProfile }) {
  return (
    <Section
      id="readiness"
      eyebrow="Readiness"
      title="Seven areas, each from real evidence"
      sub="Mentor reviews, AI practice feedback, practice and attendance. A preparation guide, not a score or an SSB result."
    >
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {profile.dimensions.map((d) => {
          const [text, dot] = STATE[d.state].cls.split(" ");
          return (
            <li
              key={d.id}
              className="flex flex-col gap-1.5 rounded-card border border-hairline px-4 py-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[15.5px] font-semibold text-ink">
                  {d.name}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 text-[14px] font-semibold ${text}`}
                >
                  <span
                    aria-hidden="true"
                    className={`size-2 rounded-full ${dot}`}
                  />
                  {STATE[d.state].label}
                </span>
              </div>
              {d.state !== "not_enough_evidence" && (
                <span className="text-[12.5px] text-ink-secondary">
                  {CONFIDENCE[d.confidence]}
                </span>
              )}
              {d.evidence.length > 0 && (
                <ul className="flex flex-col gap-1 text-[13.5px] leading-snug text-ink-secondary">
                  {d.evidence.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              {d.next && (
                <p className="text-[13.5px] text-ink">Next: {d.next}</p>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

const PSYCHOLOGY = ["tat", "wat", "srt", "sdt"];

export function PracticeSection({
  studentId,
  firstName,
  answers,
  attempts,
}: {
  studentId: string;
  firstName: string;
  answers: MenteePracticeAnswer[];
  attempts: MenteePracticeAttempt[];
}) {
  return (
    <Section
      id="practice"
      eyebrow="Practice"
      title={`What ${firstName} has practised`}
    >
      {answers.length === 0 && attempts.length === 0 ? (
        <EmptyCard
          title="No practice yet"
          text="Answers and tests from the student's Practice journey appear here."
        />
      ) : (
        <div className="grid gap-7 lg:grid-cols-2 lg:gap-10">
          <div className="flex flex-col gap-4">
            <h3 className="text-[16px] font-semibold text-ink">
              Latest written answers
            </h3>
            {answers.length === 0 ? (
              <p className="text-[14px] text-ink-secondary">None yet.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {answers.map((a, i) => (
                  <li
                    key={`${a.updatedAt}-${i}`}
                    className="text-[14.5px] leading-relaxed"
                  >
                    <p className="text-[13px] text-ink-secondary">
                      {a.bankTitle} · {formatIstDay(a.updatedAt)}
                      {a.done ? " · marked done" : ""}
                    </p>
                    <p className="font-semibold text-ink">{a.prompt}</p>
                    <p className="whitespace-pre-wrap text-ink">{a.answer}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="flex flex-col">
            <h3 className="mb-2 text-[16px] font-semibold text-ink">
              Tests and mock runs
            </h3>
            {attempts.length === 0 ? (
              <p className="text-[14px] text-ink-secondary">None yet.</p>
            ) : (
              <ul>
                {attempts.map((t) => (
                  <li
                    key={t.id}
                    className="flex min-h-11 items-center justify-between gap-3 border-t border-(--rule) py-2.5"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-[14.5px] font-semibold text-ink">
                        {t.bankTitle}
                      </span>
                      <span className="block text-[13px] text-ink-secondary">
                        {t.mode === "mock" ? "Mock run" : "Timed test"} ·{" "}
                        {formatIstDay(t.submittedAt)}
                      </span>
                    </span>
                    {t.mode === "test" && PSYCHOLOGY.includes(t.bankSlug) ? (
                      <Link
                        href={`/mentor/mentees/${studentId}/practice/${t.id}`}
                        className="inline-flex min-h-11 shrink-0 items-center text-right text-[14px] font-semibold text-brand-accent no-underline"
                      >
                        Answers and AI feedback →
                      </Link>
                    ) : (
                      <span className="shrink-0 text-[14px] font-semibold text-brand-accent">
                        {t.correct !== null
                          ? `${t.correct} / ${t.total} correct`
                          : `${t.total} answered`}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Section>
  );
}

export function RuledRows({
  rows,
  label,
}: {
  rows: {
    id: string;
    href: string;
    title: string;
    meta: string;
    end: React.ReactNode;
  }[];
  label: string;
}) {
  return (
    <ul aria-label={label}>
      {rows.map((r) => (
        <li key={r.id} className="border-t border-(--rule)">
          <Link
            href={r.href}
            className="flex min-h-11 items-center justify-between gap-4 py-3.5 no-underline hover:bg-(--tint-selected)"
          >
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-[15px] font-semibold text-ink">
                {r.title}
              </span>
              <span className="text-[13.5px] text-ink-secondary">{r.meta}</span>
            </span>
            <span className="shrink-0 text-[14.5px] font-semibold text-brand-accent">
              {r.end}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
