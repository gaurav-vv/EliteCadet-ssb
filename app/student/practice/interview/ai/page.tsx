import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { AttemptStatus, FEEDBACK_STATUS, PageIntro, SectionHead } from "@/components/gto-interview/page-parts";
import { InterviewStart } from "@/components/interview/interview-start";
import { StepCircle } from "@/components/ui/step-circle";
import { getMyInterviews, listTopics } from "@/lib/server/ai/interview";
import { formatIstDay } from "@/lib/server/sessions/validation";
import type { InterviewSummary } from "@/types/interview";

export const metadata: Metadata = { title: "AI interview" };

const MODE = { guided: "Guided", topic: "Topic", mock: "Mock interview" } as const;
const HOW = ["You get one question at a time and type your answer.", "The next question follows up on what you wrote.", "At the end you get AI-assisted feedback. It never says anything about selection."];

function status(i: InterviewSummary) {
  if (i.status === "active") return { tone: "progress" as const, label: "In progress", action: "Continue" };
  if (i.feedback === "unavailable") return { tone: "none" as const, label: "No AI feedback", action: "Open" };
  if (i.feedback === "pending") return { tone: "pending" as const, label: "Feedback coming", action: "Open" };
  if (i.feedback === "ready") return { ...FEEDBACK_STATUS.ready, action: "Read it" };
  return { ...FEEDBACK_STATUS.none, action: "Open" };
}

export default async function AiInterviewPage() {
  const [topics, interviews] = await Promise.all([listTopics(), getMyInterviews(10)]);
  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-7">
      <PageIntro back={{ href: "/student/practice/interview", label: "Interview" }} eyebrow="Step 2 · Practise · Day 4 · Interview" title="AI interview" intro="An AI interviewer asks one question at a time and follows up on what you actually say. It is practice, not an SSB assessment." />
      <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-8">
        <section aria-labelledby="interview-new" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-[22px] sm:p-8 lg:col-span-2">
          <SectionHead id="interview-new" label="New interview" title="Choose a kind of interview" intro="Start with Guided if this is your first one." />
          {!topics.ok || !topics.data ? <RetryErrorState message={topics.error?.message ?? "We couldn't load interview options. Please try again."} /> : <InterviewStart topics={topics.data} />}
        </section>
        <aside aria-labelledby="interview-how" className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
          <h2 id="interview-how" className="mb-2 text-[20px] font-bold text-ink">
            How it works
          </h2>
          <ol className="ruled flex flex-col">
            {HOW.map((line, i) => (
              <li key={line} className="flex gap-3.5 py-3">
                <StepCircle n={i + 1} size="sm" />
                <span className="text-[15px] leading-normal text-ink">{line}</span>
              </li>
            ))}
          </ol>
        </aside>
      </div>
      {interviews.ok && interviews.data && interviews.data.length > 0 && (
        <section aria-labelledby="past-interviews" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 pt-5 pb-1.5 sm:p-8">
          <SectionHead id="past-interviews" label="History · last 10" title="Your interviews" />
          <ul className="ruled flex flex-col">
            {interviews.data.map((i) => {
              const s = status(i);
              return (
                <li key={i.id}>
                  <Link href={`/student/practice/interview/ai/${i.id}`} className="row-hover-tint flex min-h-[72px] flex-wrap items-center gap-x-5 gap-y-1 px-1 py-2.5 text-ink no-underline">
                    <span className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
                      <span className="text-[16px] font-semibold">
                        {MODE[i.mode]}
                        {i.topic ? ` · ${i.topic}` : ""}
                      </span>
                      <span className="text-[14px] text-ink-secondary">
                        {formatIstDay(i.createdAt)} · {i.answered} of {i.maxQuestions} answered
                      </span>
                    </span>
                    <AttemptStatus tone={s.tone} label={s.label} />
                    <span aria-hidden="true" className="w-[90px] text-right text-[15px] font-semibold text-brand-accent max-sm:hidden">
                      {s.action}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
