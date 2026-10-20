import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { CompleteLesson } from "@/components/courses/complete-lesson";
import { LessonBody } from "@/components/courses/lesson-body";
import { getActor } from "@/lib/server/auth/guard";
import { getLesson } from "@/lib/server/courses/learn";

export const metadata: Metadata = { title: "Lesson" };

export default async function LessonPage({ params }: { params: Promise<{ slug: string; lessonId: string }> }) {
  const { slug, lessonId } = await params;
  const [result, actor] = await Promise.all([getLesson(slug, lessonId), getActor()]);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) return <RetryErrorState message={result.error?.message ?? "We couldn't load this lesson. Please try again."} />;
  const l = result.data;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-10">
      <Link href={`/student/learn/${l.courseSlug}`} className="text-xs text-brand-accent hover:underline">
        ← {l.courseTitle}
      </Link>
      <div>
        <p className="eyebrow">Learn · Lesson</p>
        <h1 className="text-[28px] font-bold text-ink">{l.title}</h1>
        <p className="text-[13px] text-ink-secondary">
          Version {l.version}
          {l.durationMinutes ? ` · ${l.durationMinutes} min` : ""}
        </p>
      </div>
      {l.progress === "updated" && <p className="glass-regular rounded-card px-5 py-3 text-sm text-ink">This lesson was updated after you completed it. Your earlier completion still counts.</p>}
      <div className="glass-regular rounded-card px-6 py-6">
        <LessonBody title={l.title} format={l.format} body={l.body} videoUrl={l.videoUrl} />
      </div>
      <CompleteLesson lessonId={l.id} done={l.progress === "done"} canTrack={actor?.profile.role === "student"} nextHref={l.nextLessonId ? `/student/learn/${l.courseSlug}/${l.nextLessonId}` : null} />
    </div>
  );
}
