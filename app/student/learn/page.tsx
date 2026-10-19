import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listCourses } from "@/lib/server/courses/learn";
import { COMPETENCIES } from "@/types/courses";

export const metadata: Metadata = { title: "Learn" };

export default async function LearnPage() {
  const result = await listCourses();
  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader title="Learn" subtitle="Structured courses reviewed by SSB experts. Reading a lesson is learning; practice is where you show it." />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load courses. Please try again."} />
      ) : result.data.length === 0 ? (
        <div className="glass-regular rounded-card">
          <EmptyState icon={<BookOpen aria-hidden="true" size={22} />} title="Courses are on their way" description="Lessons appear here once our experts have reviewed them." />
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {result.data.map((c) => (
            <li key={c.slug}>
              <Link href={`/student/learn/${c.slug}`} className="glass-hover-lift glass-regular flex h-full flex-col gap-2 rounded-card px-5 py-5 no-underline">
                <span className="text-[11px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{COMPETENCIES[c.competency]}</span>
                <span className="text-[17px] font-semibold text-ink">{c.title}</span>
                <span className="text-[13px] text-ink-secondary">{c.summary}</span>
                <span className="mt-auto text-[13px] text-ink">
                  {c.completed} of {c.lessons} lessons completed
                </span>
                <span className="h-1.5 w-full overflow-hidden rounded-full bg-hairline">
                  <span className="block h-full rounded-full bg-brand-accent" style={{ width: `${c.lessons ? (c.completed / c.lessons) * 100 : 0}%` }} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
