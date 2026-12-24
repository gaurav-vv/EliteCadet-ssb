import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Library, MessagesSquare, Newspaper, NotebookText } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { CourseStatus, LearnPageHeader, ProgressBar, courseState, lessonMeta } from "@/components/student/learn/learn-bits";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCourse, listCourses } from "@/lib/server/courses/learn";
import { COMPETENCIES, type LearnCourseSummary } from "@/types/courses";

export const metadata: Metadata = { title: "Learn" };

const MORE = [
  { href: "/student/library", icon: Library, title: "Library", note: "Articles and documents from the platform and your academy." },
  { href: "/student/news", icon: Newspaper, title: "News", note: "Defence and exam updates from official sources." },
  { href: "/student/resources", icon: NotebookText, title: "Resources", note: "Hand-picked guides for each SSB day." },
  { href: "/student/mentor", icon: MessagesSquare, title: "Ask the AI Mentor", note: "Answers from the approved lessons, with the evidence." },
];

// The one "do this first" item: the next unread lesson of the first course the
// student has started and not finished, or else the first lesson of the first
// course not started yet. Nothing when every course is finished.
async function nextLesson(courses: LearnCourseSummary[]) {
  const started = courses.find((c) => c.completed > 0 && c.completed < c.lessons);
  const course = started ?? courses.find((c) => c.completed === 0 && c.lessons > 0);
  if (!course) return null;
  const detail = await getCourse(course.slug);
  const flat = detail.ok && detail.data ? detail.data.modules.flatMap((m) => m.lessons) : [];
  const at = flat.findIndex((l) => l.progress === "not_started");
  return { course, started: Boolean(started), lesson: at === -1 ? null : { ...flat[at], number: at + 1 } };
}

// Learn = courses first, then everything else to read, in one place (2026-10-20).
export default async function LearnPage() {
  const result = await listCourses();
  const courses = result.ok && result.data ? result.data : null;
  const next = courses && courses.length > 0 ? await nextLesson(courses) : null;

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <LearnPageHeader eyebrow="Step 1 · Learn" title="Learn" intro="Short lessons reviewed by SSB experts. Read one, then practise it." />

      {next && (
        <section aria-labelledby="learn-next" className="do-first grid gap-4 rounded-panel px-4 py-5 md:grid-cols-[minmax(0,1fr)_320px] md:items-center md:gap-8 md:p-8">
          <div className="flex flex-col gap-2.5">
            <p className="eyebrow">
              Do this first<span className="hidden md:inline"> · {next.started ? "Pick up where you stopped" : "Start here"}</span>
            </p>
            <h2 id="learn-next" className="text-[21px] leading-snug font-bold text-ink md:text-[26px]">
              {next.course.title}
            </h2>
            {next.lesson && (
              <p className="text-[15px] leading-normal text-ink-secondary md:text-[16px]">
                Next: Lesson {next.lesson.number} · {next.lesson.title}. {lessonMeta(next.lesson, ", ")}.
              </p>
            )}
            <span className="flex items-center gap-3 md:hidden">
              <ProgressBar done={next.course.completed} total={next.course.lessons} className="flex-1 bg-white" />
              <span className="text-[14px] text-ink">
                {next.course.completed} of {next.course.lessons} done
              </span>
            </span>
            <Button asChild size="primary" className="mt-1.5 min-h-12 w-full text-[16px] md:w-fit">
              <Link href={next.lesson ? `/student/learn/${next.course.slug}/${next.lesson.id}` : `/student/learn/${next.course.slug}`}>
                {next.started ? "Continue the lesson" : "Start the lesson"}
                <ArrowRight aria-hidden="true" size={18} />
              </Link>
            </Button>
          </div>
          <div className="hidden flex-col gap-2.5 border-l border-hairline pl-8 md:flex">
            <p className="eyebrow">Course progress</p>
            <span className="font-[family-name:var(--font-serif)] text-[30px] leading-none font-bold text-ink">
              {next.course.completed} of {next.course.lessons}
            </span>
            <ProgressBar done={next.course.completed} total={next.course.lessons} className="bg-white" />
            <span className="text-[14px] text-ink-secondary">lessons done</span>
          </div>
        </section>
      )}

      <section aria-labelledby="learn-courses" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 pt-5 pb-1 md:gap-5 md:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">Courses{courses ? ` · ${courses.length}` : ""}</p>
          <h2 id="learn-courses" className="text-[20px] font-bold text-ink md:text-[24px]">
            All courses
          </h2>
          <p className="hidden text-[15px] text-ink-secondary md:block">Each course is a few short lessons. Finished lessons count in your progress.</p>
        </div>
        {!courses ? (
          <div className="pb-4">
            <RetryErrorState message={result.error?.message ?? "We couldn't load courses. Please try again."} />
          </div>
        ) : courses.length === 0 ? (
          <EmptyState icon={<BookOpen aria-hidden="true" size={22} />} title="Courses are on their way" description="Lessons appear here once our experts have reviewed them." />
        ) : (
          <ul className="flex flex-col md:grid md:grid-cols-2 md:gap-4 lg:grid-cols-3">
            {courses.map((c) => {
              const state = courseState(c.completed, c.lessons);
              return (
                <li key={c.slug} className="border-t border-[var(--rule)] first:border-t-0 md:border-t-0">
                  <Link
                    href={`/student/learn/${c.slug}`}
                    className="flex h-full flex-col gap-2 py-[18px] text-ink no-underline md:gap-2.5 md:rounded-card md:border md:border-hairline md:bg-white md:p-6 md:transition-colors md:hover:border-brand-accent/40"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="label-muted">{COMPETENCIES[c.competency]}</span>
                      <span className="md:hidden">
                        <CourseStatus state={state} />
                      </span>
                    </span>
                    <span className="text-[17px] leading-snug font-semibold md:text-[18px]">{c.title}</span>
                    {c.summary && <span className="text-[14px] leading-normal text-ink-secondary md:flex-1 md:text-[15px]">{c.summary}</span>}
                    <span className="flex items-center gap-3">
                      <ProgressBar done={c.completed} total={c.lessons} size="sm" className="flex-1" />
                      <span className="text-[13px] md:hidden">
                        {c.completed} of {c.lessons}
                      </span>
                    </span>
                    <span className="hidden items-center justify-between gap-3 md:flex">
                      <span className="text-[14px]">
                        {c.completed} of {c.lessons} lessons done
                      </span>
                      <CourseStatus state={state} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section
        aria-labelledby="learn-more"
        className="flex flex-col gap-1 rounded-panel border border-hairline bg-white px-4 pt-5 pb-1 md:gap-4 md:rounded-none md:border-0 md:border-t md:border-ink md:bg-transparent md:px-0 md:pt-6 md:pb-0"
      >
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">More to read</p>
          <h2 id="learn-more" className="text-[20px] font-bold text-ink md:text-[24px]">
            Library, news and questions
          </h2>
          <p className="hidden text-[15px] text-ink-secondary md:block">Everything else to read, in one place.</p>
        </div>
        <ul className="flex flex-col md:grid md:grid-cols-2 md:gap-4 lg:grid-cols-4">
          {MORE.map((m) => (
            <li key={m.href} className="border-t border-[var(--rule)] first:border-t-0 md:border-t-0">
              <Link
                href={m.href}
                className="flex h-full min-h-11 items-start gap-3.5 py-4 text-ink no-underline md:rounded-card md:border md:border-hairline md:bg-white md:p-[22px] md:transition-colors md:hover:border-brand-accent/40"
              >
                <m.icon aria-hidden="true" size={22} className="shrink-0 text-brand-accent" />
                <span className="flex flex-1 flex-col gap-1 md:gap-1.5">
                  <span className="text-[16px] font-semibold">
                    {m.title}
                    <span aria-hidden="true" className="hidden text-brand-accent md:inline">
                      {" "}
                      →
                    </span>
                  </span>
                  <span className="text-[14px] leading-normal text-ink-secondary">{m.note}</span>
                </span>
                <ArrowRight aria-hidden="true" size={18} className="mt-0.5 shrink-0 text-brand-accent md:hidden" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
