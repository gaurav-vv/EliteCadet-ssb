import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BackLink, PageIntro } from "@/components/gto-interview/page-parts";
import { InterviewRoom } from "@/components/interview/interview-room";
import { getMyInterview } from "@/lib/server/ai/interview";
import { formatIstDay } from "@/lib/server/sessions/validation";

export const metadata: Metadata = { title: "AI interview" };

const MODE = { guided: "Guided interview", topic: "Topic interview", mock: "Mock interview" } as const;

export default async function AiInterviewSessionPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const result = await getMyInterview(sessionId);
  if (!result.ok && result.error?.code === "not_found") notFound();
  const back = { href: "/student/practice/interview/ai", label: "AI interview" };
  if (!result.ok || !result.data) {
    return (
      <div className="flex flex-col gap-4 pb-10">
        <BackLink {...back} />
        <RetryErrorState message={result.error?.message ?? "We couldn't load this interview. Please try again."} />
      </div>
    );
  }
  const view = result.data;
  const done = view.status === "completed";
  const startedOn = formatIstDay(view.createdAt);
  const answered = view.turns.filter((t) => t.answeredAt).length;
  const topic = view.topic ? `Topic: ${view.topic}` : null;
  const intro = done ? [topic, `${answered} of ${view.maxQuestions} answered`].filter(Boolean).join(" · ") : (topic ?? (view.mode === "mock" ? "Two minutes for each answer, no hints — like the real thing." : "Answer with something real you did, and keep it to a few sentences."));
  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-7">
      <PageIntro back={back} eyebrow={done ? `Practice · Day 4 · AI interview · ${startedOn}` : "Practice · Day 4 · AI interview"} title={MODE[view.mode]} intro={intro} />
      <InterviewRoom view={view} startedOn={startedOn} />
    </div>
  );
}
