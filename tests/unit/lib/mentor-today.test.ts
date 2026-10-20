import { describe, expect, it } from "vitest";
import { mentorSteps } from "@/lib/mentor/today";
import type { MentorDashboard } from "@/types/dashboards";
import type { SessionRecord } from "@/types/sessions";

const time = () => "4:00–5:00 pm";
const empty: Pick<MentorDashboard, "todaysSessions" | "reviewQueue" | "attention"> = { todaysSessions: [], reviewQueue: [], attention: [] };
const session = (over: Partial<SessionRecord> = {}) =>
  ({ id: "s1", batchName: "Alpha", title: "GD practice", startsAt: "2026-10-20T10:30:00Z", endsAt: "2026-10-20T11:30:00Z", status: "scheduled", ...over }) as SessionRecord;
const review = (n: number) => ({ attemptId: `a${n}`, studentName: `Student ${n}`, assessmentTitle: "TAT", submittedAt: "2026-10-19T10:00:00Z" });

describe("mentorSteps", () => {
  it("is empty when nothing needs the mentor", () => {
    expect(mentorSteps(empty, 0, time)).toEqual([]);
  });

  it("orders today's session, reviews, questions, then flagged students, at most three", () => {
    const steps = mentorSteps({ todaysSessions: [session()], reviewQueue: [review(1), review(2)], attention: [{ studentId: "x", name: "Aarav", batchName: null, reason: "Missed 2 sessions" }] }, 3, time);
    expect(steps.map((s) => s.href)).toEqual(["/mentor/sessions/s1", "/mentor/evaluations", "/mentor/questions"]);
    expect(steps[1].title).toBe("Review 2 submitted assessments");
    expect(steps[2].title).toBe("Answer 3 student questions");
  });

  it("links a single item straight to where it's handled", () => {
    const steps = mentorSteps({ ...empty, reviewQueue: [review(1)], attention: [{ studentId: "x", name: "Aarav", batchName: null, reason: "No practice this week" }] }, 0, time);
    expect(steps).toEqual([
      { title: "Review 1 submitted assessment", why: "Next: Student 1, TAT.", href: "/mentor/evaluations/a1" },
      { title: "Check on Aarav", why: "No practice this week", href: "/mentor/mentees/x" },
    ]);
  });

  it("skips cancelled sessions", () => {
    expect(mentorSteps({ ...empty, todaysSessions: [session({ status: "cancelled" })] }, 0, time)).toEqual([]);
  });
});
