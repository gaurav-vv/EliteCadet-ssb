// The mentor's "Needs you today" steps (pure; tests/unit/lib/mentor-today.test.ts).
// At most three, in a fixed, explainable order: the next session today (it's
// time-bound), work waiting for review, students' questions, then whoever is
// flagged. Every step links to where the mentor acts on it.

import type { NextStep } from "@/components/ui/next-steps";
import type { MentorDashboard } from "@/types/dashboards";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function mentorSteps(
  d: Pick<MentorDashboard, "todaysSessions" | "reviewQueue" | "attention">,
  openQuestions: number,
  timeOf: (startsAt: string, endsAt: string) => string,
): NextStep[] {
  const steps: NextStep[] = [];
  const session = d.todaysSessions.find((s) => s.status === "scheduled");
  if (session) {
    steps.push({ title: session.title, why: `${timeOf(session.startsAt, session.endsAt)} · ${session.batchName ?? "Your batch"}. Read each student's briefing first.`, href: `/mentor/sessions/${session.id}` });
  }
  const queue = d.reviewQueue;
  if (queue.length > 0) {
    const first = queue[0];
    steps.push({
      title: `Review ${plural(queue.length, "submitted assessment", "submitted assessments")}`,
      why: `Next: ${first.studentName}, ${first.assessmentTitle}.`,
      href: queue.length === 1 ? `/mentor/evaluations/${first.attemptId}` : "/mentor/evaluations",
    });
  }
  if (openQuestions > 0) {
    steps.push({ title: `Answer ${plural(openQuestions, "student question", "student questions")}`, why: "Students passed these to you from the AI Mentor.", href: "/mentor/questions" });
  }
  if (d.attention.length > 0) {
    const first = d.attention[0];
    steps.push(
      d.attention.length === 1
        ? { title: `Check on ${first.name}`, why: first.reason, href: `/mentor/mentees/${first.studentId}` }
        : { title: `Check on ${plural(d.attention.length, "student", "students")}`, why: `${first.name}: ${first.reason}`, href: "/mentor/mentees" },
    );
  }
  return steps.slice(0, 3);
}
