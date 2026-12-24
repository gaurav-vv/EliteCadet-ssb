import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { cn } from "cn";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { CompleteLesson } from "@/components/courses/complete-lesson";
import { LessonBody } from "@/components/courses/lesson-body";
import { BackLink, lessonMeta } from "@/components/student/learn/learn-bits";
import { getActor } from "@/lib/server/auth/guard";
import { getCourse, getLesson } from "@/lib/server/courses/learn";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  // The course outline gives the lesson's number, its module and the side list.
  const [result, course, actor] = await Promise.all([getLesson(slug, lessonId), getCourse(slug), getActor()]);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data)
    return (
      <div className="flex flex-col gap-4">
        <BackLink href={`/student/learn/${slug}`} label="Back to the course" />
        <RetryErrorState message={result.error?.message ?? "We couldn't load this lesson. Please try again."} />
      </div>
    );
  const l = result.data;

  const modules = course.ok && course.data ? course.data.modules : [];
  const flat = modules.flatMap((m, mi) => m.lessons.map((x) => ({ ...x, module: mi + 1 })));
  const at = flat.findIndex((x) => x.id === l.id);
  const here = at === -1 ? null : flat[at];
  const doneCount = flat.filter((x) => x.progress !== "not_started").length;
  const next = l.nextLessonId ? flat.find((x) => x.id === l.nextLessonId) : undefined;

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <BackLink href={`/student/learn/${l.courseSlug}`} label={l.courseTitle} />
      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_300px]">
        <article aria-labelledby="lesson-title" className="flex flex-col gap-4 lg:gap-[18px] lg:rounded-panel lg:border lg:border-hairline lg:bg-white lg:px-14 lg:py-12">
          <header className="flex flex-col gap-2 border-b border-hairline pb-4 lg:gap-2.5 lg:border-[var(--rule)] lg:pb-5">
            {here && (
              <p className="eyebrow">
                Lesson {at + 1} of {flat.length} · Module {here.module}
              </p>
            )}
            {here && (
              <span aria-hidden="true" className="flex gap-1 lg:hidden">
                {flat.map((x, i) => (
                  <span key={x.id} className={cn("h-1 flex-1 rounded-sm", i === at ? "bg-ink" : x.progress !== "not_started" ? "bg-brand-accent" : "bg-hairline")} />
                ))}
              </span>
            )}
            <h1 id="lesson-title" className="mt-1 text-[26px] leading-snug font-bold text-ink lg:mt-0 lg:text-[36px]">
              {l.title}
            </h1>
            <p className="text-[14px] text-ink-secondary lg:text-[15px]">
              {lessonMeta(l)} · Version {l.version}
            </p>
          </header>

          {l.progress === "updated" && (
            <p className="rounded-card border border-hairline bg-surface-base px-4 py-3 text-[15px] text-ink">This lesson was updated after you completed it. Your earlier completion still counts.</p>
          )}

          {/* LessonBody is shared with the lesson editor; the reading size is set here. */}
          <div className="[&_h2]:mt-2 [&_h2]:text-[19px] [&_h2]:leading-snug [&_h2]:font-bold lg:[&_h2]:text-[22px] [&_li]:text-[16px] [&_li]:leading-relaxed lg:[&_li]:text-[17px] [&_p]:text-[16px] [&_p]:leading-[1.7] lg:[&_p]:text-[17px]">
            <LessonBody title={l.title} format={l.format} body={l.body} videoUrl={l.videoUrl} />
          </div>

          <div className="mt-2 border-t border-hairline pt-5 lg:mt-4 lg:border-[var(--rule)] lg:pt-6">
            <CompleteLesson
              lessonId={l.id}
              done={l.progress === "done"}
              canTrack={actor?.profile.role === "student"}
              nextHref={l.nextLessonId ? `/student/learn/${l.courseSlug}/${l.nextLessonId}` : null}
              nextTitle={next?.title ?? null}
              courseHref={`/student/learn/${l.courseSlug}`}
            />
          </div>
        </article>

        {flat.length > 0 && (
          <aside aria-labelledby="course-outline" className="hidden flex-col gap-2.5 rounded-panel border border-hairline bg-white px-4 py-6 lg:flex">
            <h2 id="course-outline" className="label-muted mx-3">
              In this course · {doneCount} of {flat.length} done
            </h2>
            <ol className="flex flex-col gap-0.5">
              {flat.map((x, i) => {
                const current = x.id === l.id;
                const read = x.progress !== "not_started";
                return (
                  <li key={x.id}>
                    <Link
                      href={`/student/learn/${l.courseSlug}/${x.id}`}
                      aria-current={current ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-control px-3 py-2.5 text-[14px] no-underline hover:text-ink",
                        current ? "tint-selected font-semibold text-ink" : "text-ink-secondary",
                      )}
                    >
                      {read && !current ? (
                        <span aria-hidden="true" className="step-circle" data-size="sm" data-tone="done">
                          <Check size={14} />
                        </span>
                      ) : (
                        <span aria-hidden="true" className="step-circle" data-size="sm">
                          {i + 1}
                        </span>
                      )}
                      <span>
                        {read && !current && <span className="sr-only">{x.progress === "updated" ? "Updated since you read it: " : "Completed: "}</span>}
                        {x.title}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </aside>
        )}
      </div>
    </div>
  );
}
