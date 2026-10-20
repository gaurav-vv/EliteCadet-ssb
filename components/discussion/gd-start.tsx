"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { startDiscussionAction } from "@/lib/actions/discussion";
import { safeAction } from "@/lib/utils/safe-action";
import type { GdTopic } from "@/types/discussion";
import { cn } from "cn";

export function GdStart({ topics }: { topics: GdTopic[] }) {
  const router = useRouter();
  const [topic, setTopic] = useState(topics[0]?.key ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function start() {
    setPending(true);
    setError(null);
    const result = await safeAction(startDiscussionAction(topic));
    if (result.ok && result.data) router.push(`/student/practice/gto/gd/${result.data.id}`);
    else {
      setPending(false);
      setError(result.error?.message ?? "We couldn't start the discussion. Please try again.");
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-ink">Choose a topic</legend>
        {topics.map((t) => (
          <label key={t.key} className={cn("glass-regular flex min-h-11 cursor-pointer items-start gap-3 rounded-card border px-4 py-3", topic === t.key ? "border-brand-accent" : "border-transparent")}>
            <input type="radio" name="gd-topic" value={t.key} checked={topic === t.key} onChange={() => setTopic(t.key)} className="mt-1 size-4 accent-[var(--brand-accent)]" />
            <span className="text-sm text-ink">{t.topic}</span>
          </label>
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <Button type="button" onClick={() => void start()} disabled={pending || !topic} className="min-h-11 w-fit">
        {pending ? "Starting…" : "Start the discussion"}
      </Button>
    </div>
  );
}
