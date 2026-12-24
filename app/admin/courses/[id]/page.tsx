import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AddItem } from "@/components/courses/add-item";
import { CourseForm } from "@/components/courses/course-form";
import { BackLink, PageTitle } from "@/components/admin/people/people-parts";
import { Row, Rows } from "@/components/academy/progress/progress-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { getCourseAdmin } from "@/lib/server/courses/admin";
import { LESSON_STATES } from "@/types/courses";

export const metadata: Metadata = { title: "Course" };

export default async function AdminCoursePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getCourseAdmin(id);
  if (!result.ok && result.error?.code === "not_found") notFound();
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <BackLink href="/admin/courses">Courses</BackLink>
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load this course. Please try again."
          }
        />
      ) : (
        <>
          <PageTitle eyebrow="Course" title={result.data.title} />
          <Section id="details" eyebrow="Details" title="Course details">
            <CourseForm course={result.data} />
          </Section>
          {result.data.modules.map((m) => (
            <Section
              key={m.id}
              id={`module-${m.id}`}
              eyebrow={`Module ${m.position}`}
              title={m.title}
            >
              {m.lessons.length > 0 && (
                <Rows>
                  {m.lessons.map((l) => (
                    <Row
                      key={l.id}
                      title={l.title}
                      sub={`Version ${l.latestVersion}${l.hasPublished ? " · a version is live" : " · not live yet"}`}
                      href={`/admin/courses/lessons/${l.id}`}
                    >
                      <span
                        className={`inline-flex items-center gap-2 font-semibold ${l.latestState === "published" ? "text-brand-accent" : l.latestState === "review" || l.latestState === "approved" ? "text-ink" : "text-ink-secondary"}`}
                      >
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-full bg-current"
                        />
                        {LESSON_STATES[l.latestState]}
                      </span>
                    </Row>
                  ))}
                </Rows>
              )}
              <AddItem kind="lesson" parentId={m.id} label="New lesson title" />
            </Section>
          ))}
          <Section id="add-module" eyebrow="Add" title="Add a module">
            <AddItem
              kind="module"
              parentId={result.data.id}
              label="New module title"
            />
          </Section>
        </>
      )}
    </div>
  );
}
