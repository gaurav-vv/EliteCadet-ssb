"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { completeLessonAction } from "@/lib/actions/courses";
import { safeAction } from "@/lib/utils/safe-action";

// The end of a lesson: one filled button. Before completing, that is "Mark as
// complete" (Next lesson is an outline button); once completed, it is the next
// lesson. Non-students (canTrack false) only get the way on.
export function CompleteLesson({
  lessonId,
  done,
  nextHref,
  nextTitle = null,
  courseHref = null,
  canTrack,
}: {
  lessonId: string;
  done: boolean;
  nextHref: string | null;
  nextTitle?: string | null;
  courseHref?: string | null;
  canTrack: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  async function complete() {
    setState("saving");
    const r = await safeAction(completeLessonAction(lessonId));
    if (r.ok) {
      setState("idle");
      router.refresh();
    } else setState("error");
  }
  const pending = canTrack && !done;
  const wide = "min-h-12 w-full text-[16px] sm:w-auto";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {canTrack &&
          (done ? (
            <span role="status" className="inline-flex min-h-12 items-center justify-center gap-2 px-1.5 text-[16px] font-semibold text-brand-accent sm:justify-start">
              <CheckCircle2 aria-hidden="true" size={20} />
              Completed · counted in your progress
            </span>
          ) : (
            <Button type="button" size="primary" onClick={complete} disabled={state === "saving"} className={wide}>
              {state === "saving" ? "Saving…" : "Mark as complete"}
            </Button>
          ))}
        {nextHref ? (
          <Button asChild size="primary" variant={pending ? "outline" : "default"} className={`${wide} whitespace-normal`}>
            <Link href={nextHref}>
              {!pending && nextTitle ? `Next lesson: ${nextTitle}` : "Next lesson"}
              <ArrowRight aria-hidden="true" size={18} />
            </Link>
          </Button>
        ) : (
          courseHref &&
          !pending && (
            <Button asChild size="primary" variant="outline" className={wide}>
              <Link href={courseHref}>Back to the course</Link>
            </Button>
          )
        )}
      </div>
      {!nextHref && done && <p className="text-[14px] text-ink-secondary">This is the last lesson in the course.</p>}
      {state === "error" && (
        <p role="alert" className="text-[13px] text-danger-text">
          We couldn&apos;t save your progress. Please try again.
        </p>
      )}
    </div>
  );
}
