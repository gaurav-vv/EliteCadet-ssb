import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ClipboardCheck } from "lucide-react";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { StepCircle } from "@/components/ui/step-circle";
import { getStudentAssessments } from "@/lib/server/assessments/service";
import { getActor } from "@/lib/server/auth/guard";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { EVALUATION_STATUSES, evaluationStatusOf, type AssessmentRecord, type AttemptRecord } from "@/types/assessments";
import { CONTENT_CATEGORIES } from "@/types/content";
import "@/styles/t123-sessions.css";

export const metadata: Metadata = { title: "Assessments" };

type Item = AssessmentRecord & { attempt: AttemptRecord | null };

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const answeredOf = (a: Item) => a.attempt?.answers.filter((x) => x.answer.trim()).length ?? 0;

// A student with no academy (signed up on their own) has no mentor to open an
// assessment, so the empty state says so honestly and points back to Practice.
// Assessments sit under the Practice tab (owner decision, T123).
export default async function StudentAssessmentsPage() {
  const nowIso = new Date().toISOString();
  // getActor reuses the profile the layout already read (memoised per request).
  const [result, actor] = await Promise.all([getStudentAssessments(), getActor()]);
  const noAcademy = actor !== null && !actor.profile.academyId;
  const isOpen = (a: Item) => a.status === "published" && (!a.dueAt || Date.parse(a.dueAt) >= Date.parse(nowIso));

  const all = result.ok && result.data ? result.data : null;
  // To do: open and not submitted, soonest due first. With your mentor: submitted, not yet reviewed.
  // Done: reviewed, or closed without a submission.
  const todo = (all ?? []).filter((a) => isOpen(a) && a.attempt?.status !== "submitted").sort((x, y) => (x.dueAt ? Date.parse(x.dueAt) : Infinity) - (y.dueAt ? Date.parse(y.dueAt) : Infinity));
  const withMentor = (all ?? []).filter((a) => a.attempt && ["pending", "in_review"].includes(evaluationStatusOf(a.attempt) ?? ""));
  const done = (all ?? []).filter((a) => !todo.includes(a) && !withMentor.includes(a));
  const [first, ...restTodo] = todo;

  return (
    <div className="flex flex-col gap-5 pb-10 sm:gap-7">
      <Link href="/student/practice" className="inline-flex min-h-11 w-fit items-center gap-1.5 text-[15px] text-ink-secondary no-underline hover:text-ink">
        <ChevronLeft aria-hidden="true" size={18} />
        Practice
      </Link>
      <header className="-mt-2 flex max-w-3xl flex-col gap-2 sm:-mt-3 sm:gap-2.5">
        <p className="eyebrow">Practice · Assessments</p>
        <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">Assessments</h1>
        <p className="text-[16px] text-ink-secondary sm:text-[17px]">Written assessments from your mentors, and their feedback.</p>
      </header>

      {!all ? (
        <RetryErrorState message={result.error?.message ?? "We couldn't load your assessments. Please try again."} />
      ) : all.length === 0 ? (
        noAcademy ? (
          // wrap-anywhere: a long email address must never push the page sideways at 375px.
          <section aria-labelledby="no-academy" className="wrap-anywhere flex max-w-2xl flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-6 sm:p-8">
            <span className="flex size-11 items-center justify-center rounded-card border border-hairline text-ink">
              <ClipboardCheck aria-hidden="true" size={22} />
            </span>
            <h2 id="no-academy" className="text-[21px] font-bold text-ink">
              Assessments come with an academy
            </h2>
            <p className="text-[15px] text-ink-secondary">
              You&apos;re preparing on your own, so there are no mentor assessments here.{actor.email ? ` If you join an academy, they can add you with ${actor.email}.` : ""}
            </p>
            <Button asChild size="primary" className="mt-1 w-full no-underline sm:w-fit">
              <Link href="/student/practice">
                Keep practising
                <ArrowRight aria-hidden="true" size={16} />
              </Link>
            </Button>
          </section>
        ) : (
          <div className="max-w-2xl rounded-panel border border-hairline bg-white">
            <EmptyState icon={<ClipboardCheck aria-hidden="true" size={22} />} title="No assessments yet" description="When your mentor opens one for your batch, it appears here." />
          </div>
        )
      ) : (
        <div className="grid items-start gap-5 sm:gap-8 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-5 sm:gap-7 lg:col-span-2">
            <Group id="todo" label={`To do · ${todo.length}`} title="Waiting for your answers" intro="Answers save as you type. Submit once you are happy with them.">
              {first ? (
                <>
                  <div className="do-first my-1.5 flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:gap-5 sm:p-6">
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <p className="eyebrow" data-tone="warm">
                        Do this first{first.dueAt ? ` · due ${formatIstDay(first.dueAt)}` : ""}
                      </p>
                      <Link href={`/student/assessments/${first.id}`} className="text-[17px] font-semibold text-ink no-underline hover:underline sm:text-[19px]">
                        {first.title}
                      </Link>
                      <p className="text-[14px] text-ink-secondary sm:text-[15px]">
                        {[first.mentorName, plural(first.questions.length, "question"), CONTENT_CATEGORIES[first.category], first.attempt ? "Draft saved" : null].filter(Boolean).join(" · ")}
                      </p>
                      {first.attempt && first.questions.length > 0 && (
                        <div className="flex items-center gap-3">
                          <div aria-hidden="true" className="assess-bar max-w-[300px] flex-1">
                            <span style={{ width: `${Math.round((answeredOf(first) / first.questions.length) * 100)}%` }} />
                          </div>
                          <span className="text-[14px] text-ink">
                            {answeredOf(first)} of {first.questions.length} answered
                          </span>
                        </div>
                      )}
                    </div>
                    <Button asChild size="primary" className="w-full shrink-0 no-underline sm:w-fit">
                      <Link href={`/student/assessments/${first.id}`}>
                        {first.attempt ? "Continue" : "Start"}
                        <span className="sr-only"> {first.title}</span>
                        <ArrowRight aria-hidden="true" size={16} />
                      </Link>
                    </Button>
                  </div>
                  {restTodo.length > 0 && (
                    <ul className="ruled">
                      {restTodo.map((a) => (
                        <Row key={a.id} item={a} meta={[a.mentorName, plural(a.questions.length, "question"), a.dueAt ? `due ${formatIstDay(a.dueAt)}` : null]} state="open" status={a.attempt ? "Draft saved" : "Open"} action={a.attempt ? "Continue" : "Start"} />
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="pb-4 text-[15px] text-ink">Nothing to answer right now.</p>
              )}
            </Group>

            {withMentor.length > 0 && (
              <Group id="with-mentor" label={`With your mentor · ${withMentor.length}`} title="Waiting for review" intro="Submitted and locked. Feedback appears here when your mentor has reviewed it.">
                <ul className="ruled">
                  {withMentor.map((a) => {
                    const ev = evaluationStatusOf(a.attempt!)!;
                    return <Row key={a.id} item={a} meta={[a.mentorName, plural(a.questions.length, "question"), a.attempt?.submittedAt ? `submitted ${formatIstDay(a.attempt.submittedAt)}` : null]} state={ev} status={EVALUATION_STATUSES[ev]} />;
                  })}
                </ul>
              </Group>
            )}

            {done.length > 0 && (
              <Group id="done" label={`Done · ${done.length}`} title="Reviewed and closed" intro="Read the feedback, then practise the area it points to.">
                <ul className="ruled">
                  {done.map((a) => {
                    const fb = a.attempt?.feedback;
                    const reviewed = a.attempt?.status === "submitted" && fb?.status === "reviewed";
                    return reviewed ? (
                      <Row
                        key={a.id}
                        item={a}
                        meta={[a.mentorName, plural(a.questions.length, "question"), fb?.reviewedAt ? `reviewed ${formatIstDay(fb.reviewedAt)}` : null, fb?.score != null ? `${fb.score} / ${a.maxScore}` : null]}
                        state="reviewed"
                        status="Reviewed"
                        action="Read feedback"
                        quiet
                      />
                    ) : (
                      <Row key={a.id} item={a} meta={[a.mentorName, plural(a.questions.length, "question"), `${a.dueAt && Date.parse(a.dueAt) < Date.parse(nowIso) ? "due date passed" : "closed"}, ${a.attempt ? "not submitted" : "not answered"}`]} state="closed" status="Closed" />
                    );
                  })}
                </ul>
              </Group>
            )}
          </div>

          <aside className="flex flex-col gap-5 sm:gap-8">
            <section aria-labelledby="how-feedback" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-7">
              <div className="flex flex-col gap-1.5">
                <p className="label-muted">How it works</p>
                <h2 id="how-feedback" className="text-[20px] font-bold text-ink">
                  From answer to feedback
                </h2>
              </div>
              <ol className="ruled">
                {["Answer in your own words. Your draft saves a moment after you stop typing.", "Submit once. After that your answers are locked.", "Your mentor reviews it and writes feedback by area."].map((text, i) => (
                  <li key={text} className="flex gap-3.5 py-3">
                    <StepCircle n={i + 1} size="sm" />
                    <span className="text-[15px] text-ink">{text}</span>
                  </li>
                ))}
              </ol>
              <p className="text-[14px] text-ink-secondary">Mentor feedback guides your preparation. It isn&apos;t an SSB result.</p>
            </section>
          </aside>
        </div>
      )}
    </div>
  );
}

function Group({ id, label, title, intro, children }: { id: string; label: string; title: string; intro: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-1.5 rounded-panel border border-hairline bg-white px-4 pt-5 pb-1.5 sm:px-8 sm:pt-7 sm:pb-3">
      <p className="label-muted">{label}</p>
      <h2 id={id} className="text-[20px] font-bold text-ink sm:text-[22px]">
        {title}
      </h2>
      <p className="mb-1.5 text-[15px] text-ink-secondary">{intro}</p>
      {children}
    </section>
  );
}

// One ruled row: category chip, title (the whole row is the link), meta, status (dot + words), optional action.
function Row({ item: a, meta, state, status, action, quiet }: { item: Item; meta: (string | null)[]; state: string; status: string; action?: string; quiet?: boolean }) {
  return (
    <li className="relative flex flex-col gap-1.5 py-3.5 sm:flex-row sm:items-center sm:gap-5 sm:py-[18px]">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2.5 sm:hidden">
          <span className="inline-flex min-h-6 items-center rounded-control border border-hairline px-2 text-[12px] text-ink-secondary">{CONTENT_CATEGORIES[a.category]}</span>
          <Status state={state} label={status} />
        </div>
        <Link href={`/student/assessments/${a.id}`} className="text-[16px] font-semibold text-ink no-underline after:absolute after:inset-0 hover:underline sm:text-[17px]">
          {a.title}
        </Link>
        <p className="flex flex-wrap items-center gap-2.5 text-[14px] text-ink-secondary">
          <span className="hidden min-h-[26px] items-center rounded-control border border-hairline px-2.5 text-[13px] sm:inline-flex">{CONTENT_CATEGORIES[a.category]}</span>
          {meta.filter(Boolean).join(" · ")}
        </p>
      </div>
      <span className="hidden sm:inline-flex">
        <Status state={state} label={status} />
      </span>
      {action &&
        (quiet ? (
          <span aria-hidden="true" className="hidden min-h-11 shrink-0 items-center text-[15px] font-semibold text-brand-accent underline sm:inline-flex">
            {action}
          </span>
        ) : (
          <span aria-hidden="true" className="hidden min-h-11 shrink-0 items-center rounded-button border border-brand-accent px-4.5 text-[15px] font-semibold text-brand-accent sm:inline-flex">
            {action}
          </span>
        ))}
    </li>
  );
}

function Status({ state, label }: { state: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2 text-[13px] whitespace-nowrap text-ink sm:text-[14px]">
      <span aria-hidden="true" className="sess-dot" data-state={state} />
      {label}
    </span>
  );
}
