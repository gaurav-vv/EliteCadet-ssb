"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startDiscussionAction } from "@/lib/actions/discussion";
import { safeAction } from "@/lib/utils/safe-action";
import type { GdTopic } from "@/types/discussion";
import "@/styles/t123-gto-interview.css";

// Step 1 of 3: choose a topic, then start. The chosen card is marked by a
// thicker border, a tint and a heavier label, and by the radio itself.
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
    <div className="flex flex-col gap-4 sm:gap-5">
      <fieldset className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
        <legend className="sr-only">Choose a topic</legend>
        {topics.map((t) => (
          <label key={t.key} data-selected={topic === t.key} className="gi-choice min-h-14 items-start gap-3 p-3.5 text-[15px] leading-snug sm:min-h-[72px] sm:px-4">
            <input type="radio" name="gd-topic" value={t.key} checked={topic === t.key} onChange={() => setTopic(t.key)} className="mt-0.5 size-[18px] shrink-0" />
            <span className="gi-choice-title">{t.topic}</span>
          </label>
        ))}
      </fieldset>
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
        <Button type="button" size="primary" onClick={() => void start()} disabled={pending || !topic} className="w-full sm:w-fit">
          {pending ? "Starting…" : "Start the discussion"}
          {!pending && <ArrowRight aria-hidden="true" size={16} />}
        </Button>
        <span className="text-center text-[14px] text-ink-secondary sm:text-left">Five points, one at a time. Each one is saved as you make it.</span>
      </div>
    </div>
  );
}
