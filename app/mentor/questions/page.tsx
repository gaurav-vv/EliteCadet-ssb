import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { StatusBadge } from "@/components/academy/shared/status-badge";
import { AnswerForm } from "@/components/ai-mentor/answer-form";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listEscalations } from "@/lib/server/ai-mentor/service";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { SectionLinks } from "@/components/ui/section-links";
import { MENTEES_LINKS } from "@/lib/mentor/sections";

export const metadata: Metadata = { title: "Questions" };

// Questions students chose to send from the AI Mentor. Mentors never see the
// rest of a student's AI conversations.
export default async function MentorQuestionsPage() {
  const result = await listEscalations();
  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader eyebrow="Mentees" title="Questions" subtitle="Questions your students sent you from the AI Mentor. Your answer appears in their conversation." />
      <SectionLinks label="Mentees" links={MENTEES_LINKS} current="/mentor/questions" />
      {!result.ok || !result.data ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load students' questions. Please try again."} />
      ) : result.data.length === 0 ? (
        <div className="glass-regular rounded-card">
          <EmptyState icon={<MessageSquare aria-hidden="true" size={20} />} title="No questions yet" description="When a student asks the AI Mentor to pass a question to you, it appears here." />
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {result.data.map((q) => (
            <li key={q.id} className="glass-regular flex flex-col gap-3 rounded-card p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-ink">
                  <span className="font-semibold">{q.studentName}</span>
                  <span className="text-ink-secondary"> · {formatIstDay(q.createdAt)}</span>
                </p>
                <StatusBadge label={q.status === "open" ? "Waiting for you" : "Answered"} tone={q.status === "open" ? "warning" : "success"} />
              </div>
              <p className="text-[15px] whitespace-pre-wrap text-ink">{q.question}</p>
              <details className="text-[13px] text-ink-secondary">
                <summary className="cursor-pointer">What the AI Mentor said</summary>
                <p className="mt-2 whitespace-pre-wrap">{q.aiReply}</p>
              </details>
              {q.status === "open" && <AnswerForm id={q.id} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
