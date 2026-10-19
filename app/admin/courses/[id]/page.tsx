import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { AddItem } from "@/components/courses/add-item";
import { CourseForm } from "@/components/courses/course-form";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { getCourseAdmin } from "@/lib/server/courses/admin";
import { LESSON_STATES } from "@/types/courses";

export const metadata: Metadata = { title: "Course" };

export default async function AdminCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const result = await getCourseAdmin(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/admin/courses" className="inline-flex w-fit items-center gap-1 text-[13px] text-ink-secondary no-underline hover:text-ink">
        <ChevronLeft aria-hidden="true" size={16} />
        Courses
      </Link>
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load this course. Please try again."} />
      ) : (
        <>
          <h1 className="text-[28px] font-bold text-ink">{result.data.title}</h1>
          <section className="glass-regular rounded-card p-6">
            <CourseForm course={result.data} />
          </section>
          {result.data.modules.map((m) => (
            <section key={m.id} className="flex flex-col gap-3">
              <h2 className="text-[18px] font-semibold text-ink">{m.position}. {m.title}</h2>
              {m.lessons.length > 0 && (
                <ListPanel>
                  {m.lessons.map((l) => (
                    <ListRow key={l.id} href={`/admin/courses/lessons/${l.id}`}>
                      <span className="flex flex-col">
                        <span className="text-sm text-ink">{l.title}</span>
                        <span className="text-[12px] text-ink-secondary">Version {l.latestVersion}{l.hasPublished ? " · a version is live" : " · not live yet"}</span>
                      </span>
                      <StatusBadge label={LESSON_STATES[l.latestState]} tone={l.latestState === "published" ? "success" : l.latestState === "review" || l.latestState === "approved" ? "info" : "neutral"} />
                    </ListRow>
                  ))}
                </ListPanel>
              )}
              <AddItem kind="lesson" parentId={m.id} label="New lesson title" />
            </section>
          ))}
          <section className="glass-regular flex flex-col gap-3 rounded-card p-6">
            <h2 className="text-[18px] font-semibold text-ink">Add a module</h2>
            <AddItem kind="module" parentId={result.data.id} label="New module title" />
          </section>
        </>
      )}
    </div>
  );
}
