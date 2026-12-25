import { Sparkles } from "lucide-react";
import { formatIstDay } from "@/lib/server/sessions/validation";
import { MENTOR_DIMENSIONS } from "@/types/assessments";
import type { Briefing, BriefingFacts, Level } from "@/types/briefing";

const LEVEL: Record<Level, string> = {
  strong: "strong",
  developing: "developing",
  needs_attention: "needs attention",
};
const PRACTICE: Record<string, string> = {
  "psychology-tat": "TAT",
  "psychology-wat": "WAT",
  "psychology-srt": "SRT",
  "psychology-sdt": "Self Description",
  interview: "AI interview",
  diagnostic: "Diagnostic",
  "general-response": "Practice answer",
};
const STAGE: Record<string, string> = {
  just_starting: "just starting",
  in_progress: "in progress",
  final_stretch: "final stretch",
};
const human = (id: string) =>
  id in MENTOR_DIMENSIONS
    ? MENTOR_DIMENSIONS[id as keyof typeof MENTOR_DIMENSIONS].name
    : id.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
const n = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;
const day = (d: string | null) => (d ? formatIstDay(`${d}T06:00:00Z`) : null);

function Card({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-panel border border-hairline bg-white flex flex-col gap-3 p-5 sm:p-6">
      <h2 className="label-muted">{title}</h2>
      {children}
    </section>
  );
}

/** The database-gathered facts: always shown, whatever happened to the AI summary. */
export function BriefingFactsView({ facts }: { facts: BriefingFacts }) {
  const a = facts.activity28d;
  const s = facts.student;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card title="Preparation">
        <ul className="flex flex-col gap-1 text-sm text-ink">
          <li>
            Entry: {s.entryScheme ? s.entryScheme.toUpperCase() : "not set"}
            {s.targetSsbDate ? ` · SSB around ${day(s.targetSsbDate)}` : ""}
          </li>
          <li>
            Says they are{" "}
            {s.selfReportedStage
              ? (STAGE[s.selfReportedStage] ?? s.selfReportedStage)
              : "—"}
            {s.dailyStudyMinutes ? ` · ${s.dailyStudyMinutes} min a day` : ""}
          </li>
          <li>Last active: {day(facts.lastActiveOn) ?? "no activity yet"}</li>
          {facts.awaitingMentorReview > 0 && (
            <li>
              {facts.awaitingMentorReview} submission
              {facts.awaitingMentorReview === 1 ? "" : "s"} waiting for a mentor
              review
            </li>
          )}
        </ul>
      </Card>
      <Card title="Last 4 weeks">
        <ul className="grid grid-cols-2 gap-2 text-sm text-ink">
          <li>{n(a.practiceQuestions, "practice question")}</li>
          <li>{n(a.timedTests, "timed test")}</li>
          <li>{n(a.aiInterviews, "AI interview")}</li>
          <li>{n(a.lessonsAndLibrary, "lesson")} read</li>
          <li>{n(a.sessionsAttended, "session")} attended</li>
          <li>{n(a.sessionsMissed, "session")} missed</li>
        </ul>
      </Card>
      <Card title="Mentor reviews">
        {facts.mentorReviews.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            No reviewed assessments yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-3 text-sm">
            {facts.mentorReviews.map((m, i) => (
              <li key={i} className="flex flex-col gap-0.5">
                <span className="text-ink">
                  {m.assessment}
                  {m.scorePct !== null ? ` · ${m.scorePct}%` : ""}
                  <span className="text-ink-secondary">
                    {m.reviewedOn ? ` · ${day(m.reviewedOn)}` : ""}
                  </span>
                </span>
                {m.ratings.length > 0 && (
                  <span className="text-ink-secondary">
                    {m.ratings
                      .map((r) => `${human(r.dimension)}: ${LEVEL[r.rating]}`)
                      .join(" · ")}
                  </span>
                )}
                {m.areasToImprove && (
                  <span className="text-ink-secondary">
                    Work on: {m.areasToImprove}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="AI practice feedback">
        {facts.aiPracticeFeedback.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            No AI practice feedback yet.
          </p>
        ) : (
          <ul className="flex flex-col gap-3 text-sm">
            {facts.aiPracticeFeedback.map((e, i) => (
              <li key={i} className="flex flex-col gap-0.5">
                <span className="text-ink">
                  {PRACTICE[e.practice] ?? human(e.practice)}
                  <span className="text-ink-secondary">
                    {e.on ? ` · ${day(e.on)}` : ""}
                  </span>
                </span>
                {e.ratings.length > 0 && (
                  <span className="text-ink-secondary">
                    {e.ratings
                      .map((r) => `${human(r.dimension)}: ${LEVEL[r.rating]}`)
                      .join(" · ")}
                  </span>
                )}
                {e.suggestedAction && (
                  <span className="text-ink-secondary">
                    Suggested: {e.suggestedAction}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {facts.diagnostic &&
          (facts.diagnostic.knowledge || facts.diagnostic.reasoning) && (
            <p className="text-[13px] text-ink-secondary">
              Latest diagnostic (
              {facts.diagnostic.kind === "baseline"
                ? "baseline"
                : "re-assessment"}
              ):{" "}
              {facts.diagnostic.knowledge
                ? `knowledge ${facts.diagnostic.knowledge.correct}/${facts.diagnostic.knowledge.total}`
                : ""}
              {facts.diagnostic.reasoning
                ? ` · reasoning ${facts.diagnostic.reasoning.correct}/${facts.diagnostic.reasoning.total}`
                : ""}
            </p>
          )}
      </Card>
    </div>
  );
}

/** The AI part: labelled, with each focus point tied to the fact it came from. */
export function BriefingSummaryView({ briefing }: { briefing: Briefing }) {
  if (briefing.status === "preparing") {
    return (
      <section
        role="status"
        className="rounded-panel border border-hairline bg-white flex items-center gap-3 p-6 text-sm text-ink-secondary"
      >
        <Sparkles aria-hidden="true" size={18} />
        Preparing the AI summary. The facts below are ready now.
      </section>
    );
  }
  if (briefing.status === "unavailable" || !briefing.summary) {
    return (
      <section
        role="status"
        className="rounded-panel border border-hairline bg-white p-6 text-sm text-ink-secondary"
      >
        The AI summary isn&apos;t available right now. Everything it would draw
        on is below; you can prepare it again.
      </section>
    );
  }
  const s = briefing.summary;
  return (
    <section
      aria-labelledby="summary-heading"
      className="rounded-panel border border-hairline bg-white flex flex-col gap-4 p-5 sm:p-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-col gap-1.5">
          <p className="eyebrow">Summary</p>
          <h2
            id="summary-heading"
            className="text-[22px] leading-snug font-bold text-ink sm:text-[24px]"
          >
            Worth time in this session
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-hairline bg-(--surface-base) px-3 py-0.5 text-[13px] font-semibold text-ink-secondary">
          <Sparkles aria-hidden="true" size={14} />
          {briefing.label}
        </span>
      </div>
      <p className="text-[15px] text-ink">{s.overview}</p>
      <div className="flex flex-col gap-2">
        <h3 className="label-muted">Worth time in this session</h3>
        <ul className="flex flex-col gap-2">
          {s.focusPoints.map((f, i) => (
            <li key={i} className="text-sm">
              <span className="text-ink">{f.point}</span>
              {f.evidence && (
                <span className="text-ink-secondary"> — from {f.evidence}</span>
              )}
            </li>
          ))}
        </ul>
      </div>
      {s.questions.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="label-muted">Questions to open with</h3>
          <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-ink">
            {s.questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-[12px] text-ink-secondary">
        Written by AI from the facts below to help you prepare. Check it against
        them; it is not an assessment of the student.
      </p>
    </section>
  );
}
