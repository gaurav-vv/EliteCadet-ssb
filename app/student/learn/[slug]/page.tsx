import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { getCourse } from "@/lib/server/courses/learn";

export const metadata: Metadata = { title: "Course" };

export default async function CoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const result = await getCourse(slug);
  if (!result.ok && result.error?.code === "not_found") notFound();
  if (!result.ok || !result.data) return <RetryErrorState message={result.error?.message ?? "We couldn't load this course. Please try again."} />;
  const c = result.data;
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 pb-10">
      <Link href="/student/learn" className="text-xs text-brand-accent hover:underline">
        ← Learn
      </Link>
      <div>
        <p className="eyebrow">Learn · Course</p>
        <h1 className="text-[28px] font-bold text-ink">{c.title}</h1>
        <p className="text-[14px] text-ink-secondary">{c.summary}</p>
      </div>
      {c.modules.map((m) => (
        <section key={m.title} className="flex flex-col gap-3">
          <h2 className="text-[18px] font-semibold text-ink">{m.title}</h2>
          <ListPanel>
            {m.lessons.map((l) => (
              <ListRow key={l.id} href={`/student/learn/${c.slug}/${l.id}`}>
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium text-ink">{l.title}</span>
                  <span className="text-xs text-ink-secondary">
                    {l.format === "video" ? "Video" : "Reading"}
                    {l.durationMinutes ? ` · ${l.durationMinutes} min` : ""}
                  </span>
                </span>
                {l.progress === "done" && <StatusBadge label="Completed" tone="success" />}
                {l.progress === "updated" && <StatusBadge label="Updated since you read it" tone="info" />}
              </ListRow>
            ))}
          </ListPanel>
        </section>
      ))}
    </div>
  );
}
