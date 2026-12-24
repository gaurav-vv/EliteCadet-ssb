import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Library, MessagesSquare, Newspaper } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { EmptyState } from "@/components/ui/empty-state";
import { PageSection } from "@/components/ui/page-section";
import { listCourses } from "@/lib/server/courses/learn";
import { COMPETENCIES } from "@/types/courses";

export const metadata: Metadata = { title: "Learn" };

const MORE = [
  { href: "/student/library", icon: Library, title: "Library", note: "Articles and documents from the platform and your academy." },
  { href: "/student/resources", icon: Newspaper, title: "Resources", note: "Hand-picked guides for each SSB day, and defence news." },
  { href: "/student/mentor", icon: MessagesSquare, title: "Ask the AI Mentor", note: "Answers from the approved lessons, with the evidence." },
];

// Learn = courses first, then everything else to read, in one place (2026-10-20).
export default async function LearnPage() {
  const result = await listCourses();
  return (
    <div className="flex flex-col gap-6">
      <PageSection headingLevel={1} eyebrow="Step 1 · Learn" title="Courses" intro="Short lessons reviewed by SSB experts. Read one, then practise it.">
        {!result.ok || !result.data ? (
          <RetryErrorState message={result.error?.message ?? "We couldn't load courses. Please try again."} />
        ) : result.data.length === 0 ? (
          <EmptyState icon={<BookOpen aria-hidden="true" size={22} />} title="Courses are on their way" description="Lessons appear here once our experts have reviewed them." />
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {result.data.map((c) => (
              <li key={c.slug}>
                <Link href={`/student/learn/${c.slug}`} className="flex h-full flex-col gap-2 rounded-card border border-hairline bg-white px-5 py-5 no-underline hover:bg-surface-base">
                  <span className="eyebrow">{COMPETENCIES[c.competency]}</span>
                  <span className="text-[17px] font-semibold text-ink">{c.title}</span>
                  <span className="text-[13px] text-ink-secondary">{c.summary}</span>
                  <span className="mt-auto text-[13px] text-ink">
                    {c.completed} of {c.lessons} lessons done
                  </span>
                  <span className="h-1.5 w-full overflow-hidden rounded-full bg-hairline" aria-hidden="true">
                    <span className="block h-full rounded-full bg-brand-accent" style={{ width: `${c.lessons ? (c.completed / c.lessons) * 100 : 0}%` }} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PageSection>

      <PageSection tone="grey" eyebrow="More to read" title="Library, resources and questions">
        <ul className="grid gap-4 md:grid-cols-3">
          {MORE.map((m) => (
            <li key={m.href}>
              <Link href={m.href} className="flex h-full items-start gap-3 rounded-card border border-hairline bg-white p-5 no-underline hover:bg-surface-base">
                <m.icon aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-brand-accent" />
                <span className="flex flex-col gap-1">
                  <span className="flex items-center gap-1 font-semibold text-ink">
                    {m.title}
                    <ArrowRight aria-hidden="true" size={14} />
                  </span>
                  <span className="text-[13px] text-ink-secondary">{m.note}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </PageSection>
    </div>
  );
}
