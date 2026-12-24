import Link from "next/link";
import { Button } from "@/components/ui/button";
import { formatIstDay } from "@/lib/server/sessions/validation";
import {
  ASSESSMENT_STATUSES,
  EVALUATION_STATUSES,
  evaluationStatusOf,
  type AssessmentRecord,
  type AssessmentStatus,
  type AttemptRecord,
  type EvaluationStatus,
} from "@/types/assessments";
import { CONTENT_CATEGORIES } from "@/types/content";

// The mentor's Assessments tab (Field Manual, T123): "Set assessments" as a ruled table (cards on a
// phone) and "Review submissions" as a list with one filled Review button for the oldest. Status is
// always a dot plus text, never colour alone (AGENTS.md §7.10).
type SetRow = AssessmentRecord & { submitted: number; reviewed: number };
type QueueRow = AttemptRecord & {
  assessmentTitle: string;
  batchName: string | null;
};

const STATUS_COLOUR: Record<AssessmentStatus, string> = {
  published: "text-brand-accent",
  draft: "text-[#a14b05]",
  closed: "text-ink-secondary",
};
const STATUS_DOT: Record<AssessmentStatus, string> = {
  published: "bg-brand-accent",
  draft: "bg-[#a14b05]",
  closed: "bg-ink-secondary",
};
const EVAL_COLOUR: Record<EvaluationStatus, string> = {
  pending: "text-[#a14b05]",
  in_review: "text-brand-accent",
  reviewed: "text-brand-accent",
};
const EVAL_DOT: Record<EvaluationStatus, string> = {
  pending: "bg-[#a14b05]",
  in_review: "bg-brand-accent",
  reviewed: "bg-brand-accent",
};

function Tag({
  text,
  colour,
  dot,
}: {
  text: string;
  colour: string;
  dot: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[14px] font-semibold whitespace-nowrap ${colour}`}
    >
      <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
      {text}
    </span>
  );
}

const Chip = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex rounded-full border border-hairline bg-(--surface-base) px-2.5 py-0.5 text-[13px] font-semibold text-ink">
    {children}
  </span>
);
const initials = (n: string) =>
  n
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p, i, a) => (i === 0 || i === a.length - 1 ? p[0] : ""))
    .join("")
    .toUpperCase() || "?";

export function SetAssessmentsList({ rows }: { rows: SetRow[] }) {
  return (
    <>
      <table className="hidden w-full border-collapse md:table">
        <caption className="sr-only">Assessments</caption>
        <thead>
          <tr className="label-muted text-left">
            <th scope="col" className="pb-3 pl-1 font-normal">
              Assessment
            </th>
            <th scope="col" className="pb-3 font-normal">
              Category
            </th>
            <th scope="col" className="pb-3 font-normal">
              Status
            </th>
            <th scope="col" className="pb-3 font-normal">
              Due
            </th>
            <th scope="col" className="pb-3 text-right font-normal">
              Submitted
            </th>
            <th scope="col" className="pb-3 pr-1 text-right font-normal">
              Reviewed
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr
              key={a.id}
              className="border-t border-(--rule) hover:bg-(--tint-selected)"
            >
              <td className="py-4 pl-1">
                <Link
                  href={`/mentor/assessments/${a.id}`}
                  className="flex flex-col no-underline"
                >
                  <span className="text-[15.5px] font-semibold text-ink">
                    {a.title}
                  </span>
                  <span className="text-[13px] text-ink-secondary">
                    {a.batchName ?? "Batch"}
                  </span>
                </Link>
              </td>
              <td>
                <Chip>{CONTENT_CATEGORIES[a.category]}</Chip>
              </td>
              <td>
                <Tag
                  text={ASSESSMENT_STATUSES[a.status]}
                  colour={STATUS_COLOUR[a.status]}
                  dot={STATUS_DOT[a.status]}
                />
              </td>
              <td className="text-[14.5px] text-ink-secondary">
                {a.dueAt ? formatIstDay(a.dueAt) : "No due date"}
              </td>
              <td className="text-right text-[15px]">{a.submitted}</td>
              <td className="pr-1 text-right text-[15px]">
                {a.reviewed} / {a.submitted}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="flex flex-col gap-3 md:hidden" aria-label="Assessments">
        {rows.map((a) => (
          <li key={a.id}>
            <Link
              href={`/mentor/assessments/${a.id}`}
              className="flex flex-col gap-3 rounded-card border border-hairline bg-white p-4 no-underline"
            >
              <span className="flex items-start justify-between gap-3">
                <span className="flex min-w-0 flex-col">
                  <span className="text-[16px] font-semibold text-ink">
                    {a.title}
                  </span>
                  <span className="text-[13px] text-ink-secondary">
                    {a.batchName ?? "Batch"} · {CONTENT_CATEGORIES[a.category]}
                  </span>
                </span>
                <Tag
                  text={ASSESSMENT_STATUSES[a.status]}
                  colour={STATUS_COLOUR[a.status]}
                  dot={STATUS_DOT[a.status]}
                />
              </span>
              <span className="grid grid-cols-3 gap-2 border-t border-(--rule) pt-3">
                <span className="flex flex-col gap-0.5">
                  <span className="label-muted text-[10px]">Due</span>
                  <span className="text-[14px] text-ink-secondary">
                    {a.dueAt ? formatIstDay(a.dueAt) : "None"}
                  </span>
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="label-muted text-[10px]">Submitted</span>
                  <span className="text-[15px]">{a.submitted}</span>
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="label-muted text-[10px]">Reviewed</span>
                  <span className="text-[15px]">
                    {a.reviewed} / {a.submitted}
                  </span>
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function ReviewList({ rows }: { rows: QueueRow[] }) {
  return (
    <ul aria-label="Submissions">
      {rows.map((t, i) => {
        const status = evaluationStatusOf(t) ?? "pending";
        const name = t.studentName ?? "Student";
        return (
          <li
            key={t.id}
            className={`flex flex-col gap-3 py-4 md:flex-row md:items-center md:gap-5 ${i > 0 ? "border-t border-(--rule)" : ""}`}
          >
            <div className="flex min-w-0 flex-1 items-center gap-3.5">
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-(--tint-selected) text-[13px] font-semibold text-brand-accent"
              >
                {initials(name)}
              </span>
              <div className="flex min-w-0 flex-col">
                <p className="text-[16px] font-semibold text-ink">
                  {name}{" "}
                  <span className="font-normal text-ink-secondary">
                    · {t.assessmentTitle}
                  </span>
                </p>
                <p className="text-[13.5px] text-ink-secondary">
                  {t.batchName ?? "Batch"} · submitted{" "}
                  {t.submittedAt ? formatIstDay(t.submittedAt) : ""}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 md:justify-end">
              <Tag
                text={EVALUATION_STATUSES[status]}
                colour={EVAL_COLOUR[status]}
                dot={EVAL_DOT[status]}
              />
              <Button
                asChild
                size="primary"
                variant={
                  i === 0 && status !== "reviewed" ? "default" : "outline"
                }
                className={
                  i === 0 && status !== "reviewed"
                    ? "no-underline"
                    : "border-brand-accent bg-white text-brand-accent no-underline hover:bg-(--tint-selected) hover:text-brand-accent"
                }
              >
                <Link href={`/mentor/evaluations/${t.id}`}>
                  {status === "reviewed" ? "Open" : "Review"}
                </Link>
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
