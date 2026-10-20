import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { DataTable } from "@/components/academy/shared/data-table";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { CourseForm } from "@/components/courses/course-form";
import { PageHeader } from "@/components/ui/page-header";
import { listCoursesAdmin } from "@/lib/server/courses/admin";
import { COMPETENCIES } from "@/types/courses";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/admin/sections";

export const metadata: Metadata = { title: "Courses" };

export default async function AdminCoursesPage() {
  const result = await listCoursesAdmin();
  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader eyebrow="Content" title="Courses" subtitle="Structured learning. Every lesson is reviewed by someone other than its author before students see it." />
      <SectionLinks label="Content" links={CONTENT_LINKS} current="/admin/courses" />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load courses. Please try again."} />
      ) : (
        <div className="glass-regular rounded-card p-2 sm:p-4">
          <DataTable
            caption="Courses"
            rows={result.data}
            getRowKey={(c) => c.id}
            getRowHref={(c) => `/admin/courses/${c.id}`}
            columns={[
              { key: "title", header: "Course", cell: (c) => c.title },
              { key: "comp", header: "Builds", cell: (c) => COMPETENCIES[c.competency] },
              { key: "status", header: "Status", cell: (c) => <StatusBadge label={c.status === "published" ? "Published" : c.status === "archived" ? "Archived" : "Draft"} tone={c.status === "published" ? "success" : "neutral"} /> },
              { key: "lessons", header: "Lessons", cell: (c) => `${c.publishedLessons} published of ${c.lessons}` },
              { key: "review", header: "In review", cell: (c) => (c.inReview > 0 ? <StatusBadge label={`${c.inReview} waiting`} tone="info" /> : <span className="text-ink-secondary">—</span>) },
            ]}
          />
        </div>
      )}
      <section aria-labelledby="new-course" className="glass-regular flex flex-col gap-4 rounded-card p-6">
        <h2 id="new-course" className="text-[18px] font-semibold text-ink">New course</h2>
        <CourseForm />
      </section>
    </div>
  );
}
