import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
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

export default async function AdminLessonPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [result, actor] = await Promise.all([getLessonAdmin(id), getActor()]);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data || !actor) return <RetryErrorState message={result.error?.message ?? "We couldn't load this lesson. Please try again."} />;
  const { versions, history } = result.data;
  const working = versions[0];
  const inProgress = versions.some((v) => ["draft", "review", "approved"].includes(v.state));
  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href={`/admin/courses/${result.data.courseId}`} className="inline-flex w-fit items-center gap-1 text-[13px] text-ink-secondary no-underline hover:text-ink">
        <ChevronLeft aria-hidden="true" size={16} />
        {result.data.courseTitle} · {result.data.moduleTitle}
      </Link>
      <h1 className="text-[28px] font-bold text-ink">{working?.title ?? "Lesson"}</h1>
      {working && <LessonEditor key={working.id + working.state} lessonId={id} version={working} me={actor.id} canStartNew={!inProgress} />}
      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="versions" className="glass-regular flex flex-col gap-3 rounded-card p-6">
          <h2 id="versions" className="text-[18px] font-semibold text-ink">Versions</h2>
          <ul className="flex flex-col divide-y divide-hairline text-sm">
            {versions.map((v) => (
              <li key={v.id} className="flex min-h-11 items-center justify-between gap-3 py-2">
                <span className="text-ink">Version {v.version} · {v.title}</span>
                <span className="text-ink-secondary">{LESSON_STATES[v.state]}{v.publishedAt ? ` · ${formatIstDay(v.publishedAt)}` : ""}</span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="history" className="glass-regular flex flex-col gap-3 rounded-card p-6">
          <h2 id="history" className="text-[18px] font-semibold text-ink">History</h2>
          <ol className="flex flex-col gap-2 text-[13px]">
            {history.map((h, i) => (
              <li key={i}>
                <span className="text-ink">{ACTION[h.action] ?? h.action}{h.version ? ` (v${h.version})` : ""}</span>
                <span className="text-ink-secondary"> · {h.actorName ?? "someone"} · {formatIstDay(h.at)}</span>
                {h.note && <p className="text-ink-secondary">“{h.note}”</p>}
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
