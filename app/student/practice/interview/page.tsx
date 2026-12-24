import type { Metadata } from "next";
import Link from "next/link";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { BackLink } from "@/components/gto-interview/page-parts";
import { BankPracticeRunner } from "@/components/practice/bank-practice-runner";
import { MOCK_SESSIONS } from "@/lib/practice/config";
import { getModuleDetail } from "@/lib/practice/journey";
import { getBank, getMyAnswers } from "@/lib/server/practice/service";
import type { GuidedPracticeItem } from "@/types/ssb-journey";

export const metadata: Metadata = { title: "Interview" };

const mock = MOCK_SESSIONS.interview;
const OTHER_WAYS = [
  { href: "/student/practice/interview/ai", title: "AI interview", note: "An AI interviewer follows up on what you say. AI-assisted feedback at the end." },
  { href: "/student/practice/interview/mock", title: "Timed mock, no AI", note: `${mock.questionCount} questions, ${mock.secondsPerQuestion / 60} minutes each, then you review your own answers.` },
  { href: "/student/practice/interview/piq", title: "My PIQ questions", note: "Questions built from what you wrote in your PIQ form." },
];

// The interview's other modes, as one ruled panel in the right-hand column.
function OtherWays() {
  return (
    <section aria-labelledby="interview-ways" className="flex w-full flex-col gap-1 rounded-panel border border-hairline bg-white px-4 pt-5 pb-1 sm:px-7 sm:pt-6">
      <p className="label-muted">More practice</p>
      <h2 id="interview-ways" className="text-[20px] font-bold text-ink">
        Other ways to practise
      </h2>
      <ul className="ruled mt-1 flex flex-col">
        {OTHER_WAYS.map((w) => (
          <li key={w.href}>
            <Link href={w.href} className="flex min-h-11 flex-col gap-1 py-3.5 no-underline">
              <span className="text-[16px] font-semibold text-brand-accent">
                {w.title} <span aria-hidden="true">→</span>
              </span>
              <span className="text-[14px] leading-normal text-ink-secondary">{w.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Linked from Day 4 ("Personal Interview") via the module's href.
export default async function InterviewPracticePage() {
  const mod = getModuleDetail("day-4", "personal-interview");
  const [bank, answers] = await Promise.all([getBank("interview"), getMyAnswers("interview")]);
  if (!bank.ok || !bank.data || !answers.ok || !answers.data) {
    return (
      <div className="flex flex-col gap-4 pb-10">
        <BackLink href="/student/practice/day-4" label="Day 4" />
        <RetryErrorState message={bank.error?.message ?? answers.error?.message ?? "We couldn't load the interview questions. Please try again."} />
      </div>
    );
  }

  return (
    <BankPracticeRunner
      slug="interview"
      backHref="/student/practice/day-4"
      backLabel="Day 4"
      eyebrow="Step 2 · Practise · Day 4"
      title="Personal interview"
      description="One-on-one with the Interviewing Officer, based on your PIQ form. Answer each question here at your own pace."
      next={{ href: "/student/practice/day-5", label: "Go to Day 5" }}
      context={mod?.context}
      responseItems={bank.data.items as GuidedPracticeItem[]}
      initialAnswers={answers.data}
      selfReview={mod?.selfReview}
      aside={<OtherWays />}
    />
  );
}
