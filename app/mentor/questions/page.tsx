import type { Metadata } from "next";
import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AnswerForm } from "@/components/ai-mentor/answer-form";
import { EmptyState } from "@/components/ui/empty-state";
import { listEscalations } from "@/lib/server/ai-mentor/service";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "Questions" };

// Questions students chose to send from the AI Mentor. Mentors never see the
// rest of a student's AI conversations.
export default async function MentorQuestionsPage() {
  const result = await listEscalations();
  const items = result.ok && result.data ? result.data : [];
  const waiting = items.filter((q) => q.status === "open").length;
  const tab = "inline-flex min-h-11 items-center gap-2 text-[15.5px]";
  return (
    <div className="field-manual flex flex-col gap-5 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Mentees</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Questions
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Questions your students sent you from the AI Mentor. Your answer
          appears in their conversation.
        </p>
      </div>
      <nav aria-label="Mentees" className="flex gap-6 border-b border-hairline">
        <Link href="/mentor/mentees" className={`${tab} text-ink-secondary`}>
          Mentees
        </Link>
        <Link
          href="/mentor/questions"
          aria-current="page"
          className={`${tab} -mb-px border-b-[3px] border-brand-accent font-bold text-ink`}
        >
          Questions
          {waiting > 0 && (
            <span className="inline-flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-(--warm-bg,#fdf1e6) px-1.5 text-[13px] font-bold text-(--warm-text,#a14b05)">
              <span className="sr-only">Waiting: </span>
              {waiting}
            </span>
          )}
        </Link>
      </nav>
      {!result.ok || !result.data ? (
        <RetryErrorState
          message={
            result.error?.message ??
            "We couldn't load students' questions. Please try again."
          }
        />
      ) : items.length === 0 ? (
        <div className="rounded-panel border border-hairline bg-white">
          <EmptyState
            icon={<MessageSquare aria-hidden="true" size={20} />}
            title="No questions yet"
            description="When a student asks the AI Mentor to pass a question to you, it appears here."
          />
        </div>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((q) => (
            <li
              key={q.id}
              className="flex flex-col gap-3.5 rounded-panel border border-hairline bg-white p-5 sm:p-7"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[17px] text-ink">
                  <span className="font-bold">{q.studentName}</span>
                  <span className="text-[14.5px] text-ink-secondary">
                    {" "}
                    · {formatIstDay(q.createdAt)}
                  </span>
                </p>
                <span
                  className={`inline-flex items-center gap-2 text-[14.5px] font-semibold ${q.status === "open" ? "text-(--warm-text,#a14b05)" : "text-brand-accent"}`}
                >
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-current"
                  />
                  {q.status === "open" ? "Waiting for you" : "Answered"}
                </span>
              </div>
              <p className="text-[16px] leading-relaxed whitespace-pre-wrap text-ink">
                {q.question}
              </p>
              <details className="text-[14px] text-ink-secondary">
                <summary className="min-h-11 cursor-pointer font-semibold">
                  What the AI Mentor said
                </summary>
                <p className="mt-1 whitespace-pre-wrap">{q.aiReply}</p>
              </details>
              {q.status === "open" ? (
                <AnswerForm id={q.id} />
              ) : (
                <p className="border-t border-(--rule) pt-3 text-[14px] text-ink-secondary">
                  Your answer is in the student&apos;s conversation.
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
