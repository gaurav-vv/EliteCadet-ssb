"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { retryFeedbackAction } from "@/lib/actions/practice";
import { safeAction } from "@/lib/utils/safe-action";

const FALLBACK = "We couldn't try again just now. Please check your connection and tap Try again.";

// Student: ask for feedback that failed to be prepared again (0050 checks
// ownership and the 3-tries cap). On success the page re-reads and shows
// "Feedback is being prepared"; on failure the reason shows here and the
// button stays, because the answers are already saved. Outline, because the
// page's own "Practise again" is its one filled button (AGENTS.md §7.0).
export function RetryFeedback({ jobId, triesLeft }: { jobId: string; triesLeft: number }) {
  const router = useRouter();
  const triesId = useId();
  const [sending, setSending] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const busy = sending || refreshing;

  async function retry() {
    setSending(true);
    setError(null);
    const res = await safeAction(retryFeedbackAction(jobId));
    setSending(false);
    if (!res.ok) return setError(res.error?.message ?? FALLBACK);
    startRefresh(() => router.refresh());
  }

  return (
    <div className="flex flex-col items-center gap-2 pt-2">
      <Button type="button" variant="outline" size="primary" onClick={retry} disabled={busy} aria-describedby={triesId}>
        <RotateCw aria-hidden="true" />
        {busy ? "Trying again…" : "Try again"}
      </Button>
      <p id={triesId} className="text-[12px] text-ink-secondary">
        {triesLeft === 1 ? "1 try left for this attempt." : `${triesLeft} tries left for this attempt.`}
      </p>
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
