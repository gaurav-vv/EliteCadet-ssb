"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bot } from "lucide-react";
import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { moveOnAction, postContributionAction } from "@/lib/actions/discussion";
import { GD_MAX_CONTRIBUTION, SPEAKERS } from "@/lib/practice/discussion";
import { safeAction } from "@/lib/utils/safe-action";
import type { GdMessage, GdView } from "@/types/discussion";
import { cn } from "cn";

const MOVE_ON_AFTER_MS = 30_000;

// The discussion so far. Simulated participants are always marked as such
// (FR-GTO-03) — by name tag and icon, not colour alone.
export function GdTranscript({ messages, studentLabel = "You" }: { messages: GdMessage[]; studentLabel?: string }) {
  return (
    <ol className="flex flex-col gap-3" aria-label="Discussion so far">
      {messages.map((m) => {
        const who = SPEAKERS[m.speaker];
        const mine = m.speaker === "student";
        return (
          <li key={m.id} className={cn("flex flex-col gap-1 rounded-card border px-5 py-3", mine ? "ml-6 border-brand-accent/30 bg-(--accent) sm:ml-16" : m.speaker === "moderator" ? "border-hairline bg-surface-base" : "mr-6 border-hairline bg-white sm:mr-16")}>
            <p className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-ink">
              {mine ? studentLabel : who.name}
              {who.simulated && (
                <span className="inline-flex items-center gap-1 rounded-pill border border-hairline px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                  <Bot aria-hidden="true" size={12} />
                  Simulated
                </span>
              )}
            </p>
            <p className="text-sm whitespace-pre-wrap text-ink">{m.body}</p>
          </li>
        );
      })}
    </ol>
  );
}

function YourTurn({ view }: { view: GdView }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const n = view.studentTurns + 1;
  const last = n === view.maxTurns;

  async function submit() {
    if (pending || !text.trim()) return;
    setPending(true);
    setError(null);
    const result = await safeAction(postContributionAction(view.id, text));
    setPending(false);
    if (result.ok) {
      setText("");
      router.refresh();
    } else setError(result.error?.message ?? "We couldn't add your point. It's still here — please try again.");
  }

  return (
    <section aria-labelledby="your-turn" className="glass-regular flex flex-col gap-3 rounded-card p-5">
      <h2 id="your-turn" className="text-[16px] font-semibold text-ink">
        {last ? "Your last point — sum up if you can" : view.studentTurns === 0 ? "Open the discussion — anyone may begin" : "Your turn"}
      </h2>
      <Textarea aria-label="Your point" value={text} onChange={(e) => setText(e.target.value)} maxLength={GD_MAX_CONTRIBUTION} className="min-h-28" placeholder="Make one clear point, and respond to what was just said…" />
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={() => void submit()} disabled={pending || !text.trim()} className="min-h-11">
          {pending ? "Adding…" : last ? "Make my last point" : "Speak"}
        </Button>
        <span className="text-[12px] text-ink-secondary">{text.length} / {GD_MAX_CONTRIBUTION.toLocaleString("en-IN")}</span>
      </div>
    </section>
  );
}

function OthersReplying({ view }: { view: GdView }) {
  const router = useRouter();
  const [canMoveOn, setCanMoveOn] = useState(false);
  const [pending, setPending] = useState(false);
  // If the replies are slow, the student can hand the floor to the moderator.
  useEffect(() => {
    const waited = view.waitingSince ? Date.now() - Date.parse(view.waitingSince) : 0;
    const id = setTimeout(() => setCanMoveOn(true), Math.max(0, MOVE_ON_AFTER_MS - waited));
    return () => clearTimeout(id);
  }, [view.waitingSince]);

  async function moveOn() {
    setPending(true);
    await safeAction(moveOnAction(view.id));
    setPending(false);
    router.refresh();
  }
  return (
    <div role="status" className="glass-regular flex flex-col items-start gap-3 rounded-card p-5">
      <PendingRefresh active intervalMs={2500} />
      <p className="text-sm text-ink">The others are responding to your point…</p>
      {canMoveOn && (
        <Button type="button" variant="outline" onClick={moveOn} disabled={pending} className="min-h-11">
          Move on
        </Button>
      )}
    </div>
  );
}

export function GdRoom({ view }: { view: GdView }) {
  const waiting = view.status === "active" && view.waitingSince !== null;
  const shown = Math.min(view.studentTurns + (view.status === "active" && !waiting ? 1 : 0), view.maxTurns);
  return (
    <div className="flex flex-col gap-5">
      {view.status === "active" && (
        <div className="flex flex-col gap-2">
          <p className="eyebrow" aria-live="polite">
            Your point {Math.max(shown, 1)} of {view.maxTurns}
          </p>
          <span aria-hidden="true" className="block h-1.5 w-full overflow-hidden rounded-full bg-hairline">
            <span className="block h-full rounded-full bg-brand-accent" style={{ width: `${(view.studentTurns / view.maxTurns) * 100}%` }} />
          </span>
        </div>
      )}
      {view.status === "completed" && (
        <>
          <PendingRefresh active={view.feedback.status === "pending"} />
          <AiFeedbackView state={view.feedback} />
        </>
      )}
      <GdTranscript messages={view.messages} />
      {view.status === "active" && (waiting ? <OthersReplying view={view} /> : <YourTurn key={view.messages.length} view={view} />)}
    </div>
  );
}
