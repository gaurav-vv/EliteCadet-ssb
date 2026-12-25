import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BackLink, PageTitle } from "@/components/admin/people/people-parts";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { LessonEditor } from "@/components/courses/lesson-editor";
import { getActor } from "@/lib/server/auth/guard";
import { getLessonAdmin } from "@/lib/server/courses/admin";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { LESSON_STATES } from "@/types/courses";

export const metadata: Metadata = { title: "Lesson" };

const ACTION: Record<string, string> = {
  "lesson.created": "Created the lesson",
  "lesson.version_created": "Started a new version",
  "lesson.review": "Sent for review",
  "lesson.draft": "Requested changes",
  "lesson.approved": "Approved",
  "lesson.published": "Published",
  "lesson.archived": "Archived",
};

export default async function AdminLessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [result, actor] = await Promise.all([getLessonAdmin(id), getActor()]);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data || !actor)
    return (
      <RetryErrorState
        message={
          result.error?.message ??
          "We couldn't load this lesson. Please try again."
        }
      />
    );
  const { versions, history } = result.data;
  const working = versions[0];
  const inProgress = versions.some((v) =>
    ["draft", "review", "approved"].includes(v.state),
  );
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <BackLink href={`/admin/courses/${result.data.courseId}`}>
        {result.data.courseTitle} · {result.data.moduleTitle}
      </BackLink>
      <PageTitle eyebrow="Lesson" title={working?.title ?? "Lesson"} />
      {working && (
        <LessonEditor
          key={working.id + working.state}
          lessonId={id}
          version={working}
          me={actor.id}
          canStartNew={!inProgress}
        />
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Section id="versions" eyebrow="Versions" title="All versions">
          <ul>
            {versions.map((v) => (
              <li
                key={v.id}
                className="border-t border-(--rule) py-3.5 first:border-t-0"
              >
                <p className="text-[15.5px] font-bold text-ink">
                  Version {v.version} · {v.title}
                </p>
                <p className="text-[14px] text-ink-secondary">
                  {LESSON_STATES[v.state]}
                  {v.publishedAt ? ` · ${formatIstDay(v.publishedAt)}` : ""}
                </p>
              </li>
            ))}
          </ul>
        </Section>
        <Section id="history" eyebrow="History" title="What happened">
          <ol>
            {history.map((h, i) => (
              <li
                key={i}
                className="border-t border-(--rule) py-3.5 first:border-t-0"
              >
                <p className="text-[15.5px] font-bold text-ink">
                  {ACTION[h.action] ?? h.action}
                  {h.version ? ` (v${h.version})` : ""}
                </p>
                <p className="text-[14px] text-ink-secondary">
                  {h.actorName ?? "someone"} · {formatIstDay(h.at)}
                </p>
                {h.note && (
                  <p className="text-[14px] text-ink-secondary">“{h.note}”</p>
                )}
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </div>
  );
}
