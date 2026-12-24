"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { setContentDoneAction } from "@/lib/actions/progress";
import { safeAction } from "@/lib/utils/safe-action";

// Library item: "Mark as done" is the screen's one filled button; once done it
// turns into an outline toggle that says it counts (pressing it again undoes it).
export function MarkDoneButton({ contentId, initialDone }: { contentId: string; initialDone: boolean }) {
  const [done, setDone] = useState(initialDone);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggle = () =>
    start(async () => {
      const result = await safeAction(setContentDoneAction(contentId, !done));
      if (result.ok) {
        setDone(!done);
        setError(null);
      } else setError(result.error?.message ?? "We couldn't save that. Please try again.");
    });

  return (
    <div className="flex flex-col gap-3">
      <Button type="button" size="primary" variant={done ? "outline" : "default"} onClick={toggle} disabled={pending} aria-pressed={done} className="min-h-12 w-full text-[16px] whitespace-normal sm:w-fit">
        {done && <Check aria-hidden="true" size={18} />}
        {done ? "Done — counted in your progress" : "Mark as done"}
      </Button>
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
