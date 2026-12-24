import Link from "next/link";
import { ArrowRight, Check, Library, MessagesSquare, Newspaper } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { ProgressRing } from "@/components/charts/progress-ring";
import { RetryLink } from "@/components/student/retry-link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { areaRows, learnTotals, minutesText, pickNextLesson } from "@/lib/student/learn";
import { COMPETENCIES, type LearnCourseSummary } from "@/types/courses";
import type { ReadinessProfile, ReadinessState } from "@/types/readiness";

// The student's Learn tab (Field Manual, T123, owner-approved 2026-12-24): the next lesson to read,
// lessons done in each area beside how the student stands in it, every course, and the library,
// resources and AI Mentor. Numbers come straight from the courses and the readiness profile.

const STATE_WORDS: Record<ReadinessState, string> = { strong: "Strong", improving: "Improving", developing: "Developing", needs_attention: "Needs attention", not_enough_evidence: "Not enough evidence" };
const panel = "flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8";
const outline = "border-brand-accent bg-white text-brand-accent hover:bg-(--tint-selected) hover:text-brand-accent";
const MORE = [
  { href: "/student/library", Icon: Library, title: "Library", note: "Articles and documents from the platform and your academy." },
  { href: "/student/resources", Icon: Newspaper, title: "Resources", note: "Hand-picked guides for each SSB day, and defence news." },
  { href: "/student/mentor", Icon: MessagesSquare, title: "Ask the AI Mentor", note: "Answers from the approved lessons, with the evidence." },
];

export function LearnHome({ courses, error, readiness }: { courses?: LearnCourseSummary[]; error?: string; readiness: ReadinessProfile | null }) {
  const dims = readiness?.dimensions ?? null;
  return (
    <div className="field-manual flex flex-col gap-6 pb-10 sm:gap-8">
      <Hero courses={courses} />
      {!courses ? (
        <section className={panel}>
          <RetryErrorState message={error ?? "We couldn't load courses. Please try again."} />
        </section>
      ) : courses.length === 0 ? (
        <section className={panel}>
          <EmptyState icon={<Check aria-hidden="true" size={22} />} title="Courses are on their way" description="Lessons appear here once our experts have reviewed them." />
        </section>
      ) : (
        <>
          <NextLesson courses={courses} dims={dims} />
          <ByArea courses={courses} readiness={readiness} />
          <Courses courses={courses} />
        </>
      )}
      <MoreToRead />
    </div>
  );
}

function Hero({ courses }: { courses?: LearnCourseSummary[] }) {
  const t = courses && courses.length > 0 ? learnTotals(courses) : null;
  const pct = t && t.total > 0 ? Math.round((t.done / t.total) * 100) : 0;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-end gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-8">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Step 1 · Learn</p>
        <h1 className="text-[30px] leading-tight font-bold text-ink sm:text-[40px]">Learn</h1>
        <p className="max-w-[600px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Short lessons reviewed by SSB experts. Read one, then practise it.</p>
      </div>
      {t && t.total > 0 && (
        <div className="flex items-center gap-5 rounded-panel border border-l-4 border-hairline border-l-ink bg-white px-5 py-4 sm:px-6 sm:py-5">
          <ProgressRing pct={pct} size={96} stroke={11} label={`${pct}% of lessons done`}>
            <span className="text-[21px]">{pct}%</span>
          </ProgressRing>
          <div className="flex flex-col gap-0.5">
            <p className="text-[16px] font-semibold text-ink">
              {t.done} of {t.total} lessons done
            </p>
            {t.minutesLeft !== null && t.done < t.total && <p className="text-[14px] text-ink-secondary">About {minutesText(t.minutesLeft)} left</p>}
          </div>
        </div>
      )}
    </div>
  );
}

function NextLesson({ courses, dims }: { courses: LearnCourseSummary[]; dims: ReadinessProfile["dimensions"] | null }) {
  const pick = pickNextLesson(courses, dims);
  return (
    <section aria-labelledby="next-lesson-title" className={panel}>
      <div className="flex flex-col gap-1.5">
        <p className="label-muted">Read next</p>
        <h2 id="next-lesson-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          Your next lesson
        </h2>
      </div>
      {!pick || !pick.course.next ? (
        <p className="rounded-card bg-surface-base px-5 py-4 text-[14px] text-ink">You&apos;ve read every lesson. Open any course below to go over it again.</p>
      ) : (
        <div className="do-first flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-7">
          <ProgressRing pct={Math.round((pick.course.completed / Math.max(1, pick.course.lessons)) * 100)} size={112} stroke={12} tone="warm" label={`${pick.course.completed} of ${pick.course.lessons} lessons done in ${pick.course.title}`}>
            <span className="flex flex-col items-center leading-tight">
              <span className="text-[22px]">{pick.course.completed}</span>
              <span className="text-[11px] font-semibold text-ink-secondary">of {pick.course.lessons}</span>
            </span>
          </ProgressRing>
          <div className="flex min-w-0 flex-1 flex-col gap-2.5">
            <p className="label-warm">
              1 · {pick.course.completed === 0 ? "Start here" : "Do this first"} · {COMPETENCIES[pick.course.competency]} course
            </p>
            <p className="font-[family-name:var(--font-serif)] text-[20px] leading-snug font-bold text-ink sm:text-[24px]">
              Lesson {pick.course.next.number} · {pick.course.next.title}
            </p>
            <p className="text-[15px] leading-relaxed text-ink-secondary">
              {pick.course.title}.{pick.areaName ? ` ${pick.areaName} is an area with a lot to gain.` : ""}
            </p>
            <Button asChild size="primary" className="mt-1 w-full no-underline sm:w-fit">
              <Link href={`/student/learn/${pick.course.slug}/${pick.course.next.id}`}>
                {pick.course.completed === 0 ? `Start lesson ${pick.course.next.number}` : `Continue lesson ${pick.course.next.number}`}
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function ByArea({ courses, readiness }: { courses: LearnCourseSummary[]; readiness: ReadinessProfile | null }) {
  const rows = areaRows(courses, readiness?.dimensions ?? null);
  return (
    <section aria-labelledby="area-title" className={panel}>
      <div className="flex max-w-2xl flex-col gap-1.5">
        <p className="eyebrow">By area</p>
        <h2 id="area-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          What you have covered
        </h2>
        <p className="text-[15px] text-ink-secondary">Lessons done in each area, next to how you stand in it from your practice. Start where you are weakest.</p>
      </div>
      {!readiness && (
        <p className="flex flex-wrap items-center gap-x-2 text-[14px] text-ink-secondary">
          We couldn&apos;t load how you stand in each area. <RetryLink />
        </p>
      )}
      {rows.length > 0 && (
        <ul className="grid grid-cols-2 gap-x-3 lg:grid-cols-4 lg:gap-3.5">
          {rows.map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-3 lg:rounded-card lg:border lg:border-hairline lg:bg-white lg:p-4">
              {r.total > 0 && r.done >= r.total ? (
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-accent text-white lg:size-[60px]">
                  <Check size={22} strokeWidth={3} />
                </span>
              ) : (
                <ProgressRing pct={r.total > 0 ? Math.round((r.done / r.total) * 100) : 0} size={52} stroke={6} label={`${r.name}: ${r.done} of ${r.total} lessons done`}>
                  <span className="text-[14px]">{r.done}</span>
                </ProgressRing>
              )}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-[15px] font-semibold text-ink">{r.name}</span>
                <span className="text-[13px] text-ink-secondary">{r.total > 0 ? `${r.done} of ${r.total} lessons` : "No course yet"}</span>
                {r.state ? (
                  <span className="state-tag text-[13px]!" data-state={r.state}>
                    {STATE_WORDS[r.state]}
                  </span>
                ) : (
                  <span className="text-[13px] text-ink-secondary">General skills</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Courses({ courses }: { courses: LearnCourseSummary[] }) {
  return (
    <section aria-labelledby="courses-title" className={panel}>
      <div className="flex flex-col gap-1.5">
        <p className="label-muted">Courses</p>
        <h2 id="courses-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          All courses
        </h2>
      </div>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
        {courses.map((c) => {
          const pct = c.lessons > 0 ? Math.round((c.completed / c.lessons) * 100) : 0;
          const all = c.lessons > 0 && c.completed >= c.lessons && c.next === null;
          return (
            <li key={c.slug} className="min-w-0">
              <Link href={`/student/learn/${c.slug}`} className="flex h-full gap-4 rounded-card border border-hairline bg-white p-5 no-underline sm:gap-5 sm:p-6">
                <ProgressRing pct={pct} size={64} stroke={7} label={`${c.completed} of ${c.lessons} lessons done`}>
                  <span className="text-[17px]">{c.completed}</span>
                </ProgressRing>
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="eyebrow text-[11px]!">{COMPETENCIES[c.competency]}</span>
                  <span className="text-[17px] leading-snug font-semibold text-ink">{c.title}</span>
                  {c.summary && <span className="text-[14px] leading-snug text-ink-secondary">{c.summary}</span>}
                  <span className="text-[13px] text-ink-secondary">
                    {c.completed} of {c.lessons} lessons{c.minutesLeft !== null && !all ? ` · ${minutesText(c.minutesLeft)} left` : ""}
                  </span>
                  <span className={`mt-1 inline-flex min-h-10 w-fit items-center rounded-button border px-4 text-[15px] font-semibold ${outline}`}>{all ? "Review" : c.completed === 0 ? "Start" : "Continue"}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MoreToRead() {
  return (
    <section aria-labelledby="more-title" className={panel}>
      <div className="flex flex-col gap-1.5">
        <p className="label-muted">More to read</p>
        <h2 id="more-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
          Library, resources and questions
        </h2>
      </div>
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-3.5 md:grid-cols-3">
        {MORE.map(({ href, Icon, title, note }) => (
          <li key={href} className="min-w-0">
            <Link href={href} className="practice-tile flex h-full items-start gap-4 rounded-card border border-hairline bg-white p-5 no-underline md:flex-col md:gap-3">
              <span className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-surface-base text-brand-accent">
                <Icon aria-hidden="true" size={22} />
              </span>
              <span className="flex flex-1 flex-col gap-1">
                <span className="text-[16px] font-semibold text-ink">{title}</span>
                <span className="text-[14px] leading-snug text-ink-secondary">{note}</span>
              </span>
              <span className="mt-auto hidden items-center gap-1 text-[15px] font-semibold text-brand-accent md:inline-flex">
                Open <ArrowRight aria-hidden="true" size={15} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
