// The super admin's "Needs attention" steps (pure; tests/unit/lib/admin-today.test.ts).
// Work only the platform team can move forward: requests waiting for a quote,
// accepted requests to start, and lessons waiting for a second reviewer.

import type { NextStep } from "@/components/ui/next-steps";
import type { AdminCourseSummary } from "@/types/courses";
import type { ContentRequestStatus } from "@/types/content";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function adminSteps(requests: { status: ContentRequestStatus }[], courses: Pick<AdminCourseSummary, "inReview">[]): NextStep[] {
  const steps: NextStep[] = [];
  const toQuote = requests.filter((r) => r.status === "requested").length;
  const toStart = requests.filter((r) => r.status === "accepted").length;
  const inReview = courses.reduce((n, c) => n + c.inReview, 0);
  if (toQuote > 0) steps.push({ title: `Quote ${plural(toQuote, "content request", "content requests")}`, why: "Mentors are waiting for a price before any work starts.", href: "/admin/content-requests?status=requested" });
  if (toStart > 0) steps.push({ title: `Start ${plural(toStart, "accepted request", "accepted requests")}`, why: "The mentor accepted your quote.", href: "/admin/content-requests?status=accepted" });
  if (inReview > 0) steps.push({ title: `Review ${plural(inReview, "lesson", "lessons")}`, why: "Students see a lesson only after someone other than its author approves it.", href: "/admin/courses" });
  return steps;
}
