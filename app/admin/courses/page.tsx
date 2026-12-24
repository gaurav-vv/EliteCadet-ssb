import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { PageTitle } from "@/components/admin/people/people-parts";
import { Row, Rows } from "@/components/academy/progress/progress-parts";
import { CourseForm } from "@/components/courses/course-form";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { SectionLinks } from "@/components/ui/section-links";
import { CONTENT_LINKS } from "@/lib/admin/sections";
import { listCoursesAdmin } from "@/lib/server/courses/admin";
import { COMPETENCIES } from "@/types/courses";

export const metadata: Metadata = { title: "Courses" };

const STATE = {
  published: "Published",
  archived: "Archived",
  draft: "Draft",
} as const;

export default async function AdminCoursesPage() {
  const result = await listCoursesAdmin();
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <PageTitle
        eyebrow="Content"
        title="Courses"
        sub="Structured learning. Every lesson is reviewed by someone other than its author before students see it."
      />
      <SectionLinks
        label="Content"
        links={CONTENT_LINKS}
        current="/admin/courses"
      />
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load courses. Please try again."
          }
        />
      ) : (
        <Section id="courses" eyebrow="Courses" title="All courses">
          {result.data.length === 0 ? (
            <p className="text-[15px] text-ink-secondary">
              No courses yet. Create the first one below.
            </p>
          ) : (
            <Rows>
              {result.data.map((c) => (
                <Row
                  key={c.id}
                  title={c.title}
                  sub={`Builds ${COMPETENCIES[c.competency].toLowerCase()}`}
                  href={`/admin/courses/${c.id}`}
                >
                  <span
                    className={`inline-flex items-center gap-2 font-semibold ${c.status === "published" ? "text-brand-accent" : "text-[#a14b05]"}`}
                  >
                    <span
                      aria-hidden="true"
                      className="size-2 rounded-full bg-current"
                    />
                    {STATE[c.status as keyof typeof STATE] ?? "Draft"}
                  </span>
                  <span>
                    {c.publishedLessons} published of {c.lessons}
                  </span>
                  {c.inReview > 0 && (
                    <span className="font-semibold text-[#a14b05]">
                      {c.inReview} waiting for review
                    </span>
                  )}
                </Row>
              ))}
            </Rows>
          )}
        </Section>
      )}
      <Section id="new-course" eyebrow="New" title="New course">
        <CourseForm />
      </Section>
    </div>
  );
}
