"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { completeLessonAction } from "@/lib/actions/courses";
import { safeAction } from "@/lib/utils/safe-action";

export function CompleteLesson({ lessonId, done, nextHref, canTrack }: { lessonId: string; done: boolean; nextHref: string | null; canTrack: boolean }) {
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
  return (
    <div className="flex flex-wrap items-center gap-3">
      {canTrack &&
        (done ? (
          <span className="inline-flex items-center gap-2 text-sm text-ink">
            <CheckCircle2 aria-hidden="true" size={18} className="text-success-text" />
            Completed
          </span>
        ) : (
          <Button type="button" onClick={complete} disabled={state === "saving"} className="min-h-11">
            {state === "saving" ? "Saving…" : "Mark as complete"}
          </Button>
        ))}
      {nextHref && (
        <Button asChild variant="outline" className="min-h-11">
          <Link href={nextHref}>Next lesson</Link>
        </Button>
      )}
      {state === "error" && (
        <p role="alert" className="text-[13px] text-danger-text">
          We couldn&apos;t save your progress. Please try again.
        </p>
      )}
    </div>
  );
}
