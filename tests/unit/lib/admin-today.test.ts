import { describe, expect, it } from "vitest";
import { adminSteps } from "@/lib/admin/today";

describe("adminSteps", () => {
  it("is empty when nothing waits on the platform team", () => {
    expect(adminSteps([{ status: "delivered" }, { status: "quoted" }], [{ inReview: 0 }])).toEqual([]);
  });

  it("lists quotes, then requests to start, then lessons in review", () => {
    const steps = adminSteps([{ status: "requested" }, { status: "requested" }, { status: "accepted" }], [{ inReview: 1 }, { inReview: 2 }]);
    expect(steps.map((s) => s.title)).toEqual(["Quote 2 content requests", "Start 1 accepted request", "Review 3 lessons"]);
    expect(steps[0].href).toBe("/admin/content-requests?status=requested");
  });
});
