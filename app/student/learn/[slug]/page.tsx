import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BackLink, LessonStatus, ProgressBar, joinNumbers, lessonMeta } from "@/components/student/learn/learn-bits";
import { Button } from "@/components/ui/button";
import { StepCircle } from "@/components/ui/step-circle";
import { getCourse } from "@/lib/server/courses/learn";
import { COMPETENCIES, type Competency } from "@/types/courses";

export const metadata: Metadata = { title: "Course" };

// Where to practise what the course teaches (existing Practice pages only).
const PRACTISE: Partial<Record<Competency, { href: string; label: string }>> = {
  psychology: { href: "/student/practice/psychology", label: "Practise the psychology tests after this" },
  gto: { href: "/student/practice/gto", label: "Practise the GTO tasks after this" },
  interview: { href: "/student/practice/interview", label: "Practise the interview after this" },
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getCourse(slug);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data)
    return (
      <div className="flex flex-col gap-4">
        <BackLink href="/student/learn" label="Learn" />
        <RetryErrorState message={result.error?.message ?? "We couldn't load this course. Please try again."} />
      </div>
    );
  const c = result.data;

  // Number lessons across the whole course; the first unread one is "do this first".
  let n = 0;
  const modules = c.modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, number: ++n })) }));
  const flat = modules.flatMap((m) => m.lessons);
  const total = flat.length;
  const done = flat.filter((l) => l.progress !== "not_started").length;
  const nextId = flat.find((l) => l.progress === "not_started")?.id ?? null;
  const updated = flat.filter((l) => l.progress === "updated").map((l) => l.number);
  const minutesLeft = flat.filter((l) => l.progress === "not_started").reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);
  const updatedNote =
    updated.length === 0 ? null : `${updated.length === 1 ? "Lesson" : "Lessons"} ${joinNumbers(updated)} changed after you read ${updated.length === 1 ? "it" : "them"}. Your completion still counts.`;
  const practise = PRACTISE[c.competency] ?? { href: "/student/practice", label: "Go to Practice after this" };

  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <BackLink href="/student/learn" label="Learn" />
      <div className="flex max-w-3xl flex-col gap-2 md:gap-2.5">
        <p className="eyebrow">
          <span className="hidden md:inline">Step 1 · </span>Learn · {COMPETENCIES[c.competency]} course
        </p>
        <h1 className="text-[26px] leading-tight font-bold text-ink md:text-[40px]">{c.title}</h1>
        <p className="text-[16px] leading-normal text-ink-secondary md:text-[17px]">
          {c.summary}
          {total > 0 && <span className="hidden md:inline"> {`${plural(total, "short lesson", "short lessons")} in ${plural(modules.length, "module", "modules")}.`}</span>}
        </p>
        {total > 0 && (
          <span className="mt-1.5 flex items-center gap-3 lg:hidden">
            <ProgressBar done={done} total={total} className="flex-1" />
            <span className="text-[14px] font-semibold text-ink">
              {done} of {total} done
            </span>
          </span>
        )}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8">
        <div className="flex flex-col gap-5 md:gap-6">
          {modules.length === 0 && <p className="rounded-panel border border-hairline bg-white px-5 py-6 text-[15px] text-ink-secondary">Lessons for this course are on their way.</p>}
          {modules.map((m, mi) => (
            <section key={`${mi}-${m.title}`} aria-labelledby={`module-${mi}`} className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 pt-5 pb-1.5 md:px-8 md:py-7">
              <p className="label-muted">
                Module {mi + 1} · {plural(m.lessons.length, "lesson", "lessons")}
              </p>
              <h2 id={`module-${mi}`} className="text-[19px] font-bold text-ink md:text-[22px]">
                {m.title}
              </h2>
              <ol className="ruled flex flex-col">
                {m.lessons.map((l) =>
                  l.id === nextId ? (
                    <li key={l.id} className="do-first my-1.5 flex flex-col gap-2.5 p-4 md:flex-row md:items-center md:gap-[18px] md:p-5">
                      <span className="flex items-center gap-3 md:contents">
                        <StepCircle n={l.number} tone="first" />
                        <span className="eyebrow md:hidden">Do this first · Next lesson</span>
                      </span>
                      <span className="flex flex-1 flex-col gap-1">
                        <span className="eyebrow hidden md:block">Do this first · Next lesson</span>
                        <span className="text-[17px] font-semibold text-ink">
                          <span className="sr-only">Lesson {l.number}: </span>
                          {l.title}
                        </span>
                        <span className="text-[14px] text-ink-secondary">{lessonMeta(l)}</span>
                      </span>
                      <Button asChild size="primary" className="min-h-12 w-full text-[16px] md:w-auto">
                        <Link href={`/student/learn/${c.slug}/${l.id}`}>
                          Start lesson
                          <ArrowRight aria-hidden="true" size={18} />
                        </Link>
                      </Button>
                    </li>
                  ) : (
                    <li key={l.id}>
                      <Link
                        href={`/student/learn/${c.slug}/${l.id}`}
                        className="flex min-h-12 items-start gap-3 py-3.5 text-ink no-underline md:items-center md:gap-[18px] md:rounded-control md:px-5 md:py-4 md:hover:bg-[var(--tint-selected)]"
                      >
                        <StepCircle n={l.number} tone={l.progress === "not_started" ? "default" : "done"} />
                        <span className="flex flex-1 flex-col gap-1 md:flex-row md:items-center md:justify-between md:gap-4">
                          <span className="flex flex-col gap-1">
                            <span className="text-[16px] leading-snug font-semibold">
                              <span className="sr-only">Lesson {l.number}: </span>
                              {l.title}
                            </span>
                            <span className="text-[14px] text-ink-secondary">{lessonMeta(l)}</span>
                          </span>
                          <LessonStatus progress={l.progress} />
                        </span>
                      </Link>
                    </li>
                  ),
                )}
              </ol>
            </section>
          ))}
          {updatedNote && <p className="text-[14px] leading-normal text-ink-secondary lg:hidden">{updatedNote}</p>}
        </div>

        <aside aria-labelledby="course-progress" className="hidden flex-col gap-1 rounded-panel border border-hairline bg-white p-7 lg:flex">
          <h2 id="course-progress" className="label-muted mb-2.5">
            Your progress
          </h2>
          <span className="font-[family-name:var(--font-serif)] text-[32px] leading-tight font-bold text-ink">
            {done} of {total}
          </span>
          <span className="mb-2.5 text-[15px] text-ink-secondary">lessons done</span>
          <ProgressBar done={done} total={total} />
          {minutesLeft > 0 && (
            <p className="mt-3 flex justify-between border-t border-[var(--rule)] pt-3.5 pb-3 text-[15px]">
              <span className="text-ink-secondary">Time left</span>
              <span className="font-semibold text-ink">about {minutesLeft} min</span>
            </p>
          )}
          {updatedNote && <p className="border-t border-[var(--rule)] pt-3 text-[14px] leading-normal text-ink-secondary">{updatedNote} Reread when you have a minute.</p>}
          <Link href={practise.href} className="mt-2 inline-flex min-h-11 items-center gap-1 text-[15px] font-semibold text-brand-accent">
            {practise.label}
            <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </aside>
      </div>
    </div>
  );
}
