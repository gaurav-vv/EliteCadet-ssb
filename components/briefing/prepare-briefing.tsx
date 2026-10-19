"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { requestBriefingAction } from "@/lib/actions/briefing";

export function PrepareBriefing({ sessionId, studentId, label = "Prepare briefing", variant = "default" }: { sessionId: string; studentId: string; label?: string; variant?: "default" | "outline" }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function prepare() {
    setPending(true);
    setError(null);
    try {
      const r = await requestBriefingAction(sessionId, studentId);
      if (!r.ok) setError(r.error?.message ?? "We couldn't prepare the briefing. Please try again.");
      else router.refresh();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant={variant} className="min-h-11" disabled={pending} onClick={() => void prepare()}>
        {pending ? "Gathering…" : label}
      </Button>
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
    </div>
  );
}
