"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Bot, ChevronDown, Hourglass } from "lucide-react";
import { AiFeedbackView } from "@/components/practice/ai-feedback";
import { PendingRefresh } from "@/components/practice/pending-refresh";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { moveOnAction, postContributionAction } from "@/lib/actions/discussion";
import { GD_MAX_CONTRIBUTION, SPEAKERS } from "@/lib/practice/discussion";
import { safeAction } from "@/lib/utils/safe-action";
import type { GdMessage, GdView } from "@/types/discussion";
import { cn } from "cn";
import "@/styles/t123-gto-interview.css";

const MOVE_ON_AFTER_MS = 30_000;
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// The discussion so far, one ruled row per turn. Simulated participants are
// always marked as such (FR-GTO-03) — by a "Simulated" tag with an icon, not
// colour alone; the student's own points are tinted and numbered.
// `bare`: just the rows, for use inside another panel.
export function GdTranscript({ messages, studentLabel = "You", bare = false }: { messages: GdMessage[]; studentLabel?: string; bare?: boolean }) {
  // The student's points, numbered in order ("Point 2").
  const points = new Map(messages.filter((m) => m.speaker === "student").map((m, i) => [m.id, i + 1]));
  return (
    <ol className={cn("ruled flex flex-col overflow-hidden", !bare && "rounded-panel border border-hairline bg-white")} aria-label="Discussion so far">
      {messages.map((m) => {
        const who = SPEAKERS[m.speaker];
        const mine = m.speaker === "student";
        return (
          <li key={m.id} data-kind={mine ? "mine" : m.speaker === "moderator" ? "moderator" : "other"} className="gi-msg flex flex-col gap-1.5 px-4 py-3.5 sm:grid sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-5 sm:px-6 sm:py-[18px]">
            <p className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-start sm:gap-1.5">
              <span className="text-[15px] font-semibold text-ink">{mine ? studentLabel : who.name}</span>
              {who.simulated && (
                <span className="inline-flex items-center gap-1 rounded-control border border-hairline bg-white px-2 py-0.5 text-[12px] text-ink-secondary">
                  <Bot aria-hidden="true" size={12} />
                  Simulated
                </span>
              )}
              {mine && <span className="eyebrow text-[11px]!">Point {points.get(m.id)}</span>}
            </p>
            <p className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink">{m.body}</p>
          </li>
        );
      })}
    </ol>
  );
}

function YourTurn({ view }: { view: GdView }) {
  const router = useRouter();
  const fieldId = useId();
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
    <section aria-labelledby="gd-your-turn" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-[18px] sm:gap-3.5 sm:p-7">
      <h2 id="gd-your-turn" className="text-[20px] font-bold text-ink sm:text-[22px]">
        {last ? "Your last point — sum up if you can" : view.studentTurns === 0 ? "Open the discussion — anyone may begin" : "Your turn"}
      </h2>
      <label htmlFor={fieldId} className="text-[15px] leading-normal text-ink-secondary">
        Make one clear point, and respond to what was just said.
      </label>
      <Textarea id={fieldId} value={text} onChange={(e) => setText(e.target.value)} maxLength={GD_MAX_CONTRIBUTION} className="gi-input min-h-[132px] px-3.5 py-3 text-[16px] leading-normal md:text-[16px]" placeholder="For example: I agree with Meera on…" />
      {error && (
        <p role="alert" className="text-[13px] text-danger-text">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:gap-4">
        <Button type="button" size="primary" onClick={() => void submit()} disabled={pending || !text.trim()} className="w-full sm:w-fit">
          {pending ? "Adding…" : last ? "Make my last point" : "Speak"}
        </Button>
        <span className="text-right text-[13px] text-ink-secondary sm:text-left sm:text-[14px]">
          {text.length.toLocaleString("en-IN")} / {GD_MAX_CONTRIBUTION.toLocaleString("en-IN")}
          <span className="hidden sm:inline"> characters</span>
        </span>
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
    <div role="status" className="flex flex-col items-stretch gap-3 rounded-panel border border-hairline bg-white px-4 py-[18px] sm:items-start sm:p-7">
      <PendingRefresh active intervalMs={2500} />
      <p className="flex items-center gap-2.5 text-[16px] font-semibold text-ink">
        <Hourglass aria-hidden="true" size={18} className="shrink-0" />
        The others are responding to your point…
      </p>
      {canMoveOn && (
        <>
          <p className="text-[15px] leading-normal text-ink-secondary">If it is taking a while, hand the floor to the moderator and carry on.</p>
          <Button type="button" size="primary" variant="outline" onClick={moveOn} disabled={pending}>
            Move on
          </Button>
        </>
      )}
    </div>
  );
}

function Progress({ view, waiting }: { view: GdView; waiting: boolean }) {
  const shown = Math.min(view.studentTurns + (waiting ? 0 : 1), view.maxTurns);
  return (
    <div className="flex flex-col gap-2">
      <p aria-live="polite" className="flex justify-between gap-3 font-[family-name:var(--font-label)] text-[12px] tracking-[0.14em] text-ink uppercase">
        <span>Your point {Math.max(shown, 1)} of {view.maxTurns}</span>
        <span className="text-ink-secondary">{view.studentTurns} made</span>
      </p>
      <span aria-hidden="true" className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${view.maxTurns}, minmax(0, 1fr))` }}>
        {Array.from({ length: view.maxTurns }, (_, i) => (
          <span key={i} className={cn("h-1.5 rounded-full", i < view.studentTurns ? "bg-brand-accent" : "bg-hairline")} />
        ))}
      </span>
    </div>
  );
}

function Finished({ view }: { view: GdView }) {
  return (
    <div className="flex max-w-3xl flex-col gap-5 sm:gap-6">
      <PendingRefresh active={view.feedback.status === "pending"} />
      <AiFeedbackView state={view.feedback} />
      <details className="gi-details overflow-hidden rounded-panel border border-hairline bg-white">
        <summary className="flex min-h-14 items-center justify-between gap-3 px-4 text-[16px] font-semibold text-ink sm:px-6">
          The discussion · {view.messages.length} turns
          <ChevronDown aria-hidden="true" size={18} className="gi-chevron shrink-0 text-ink-secondary" />
        </summary>
        <div className="border-t border-(--rule)">
          <GdTranscript messages={view.messages} bare />
        </div>
      </details>
      <Button asChild size="primary" className="w-full no-underline sm:w-fit">
        <Link href="/student/practice/gto/gd">
          Start another discussion
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </Button>
    </div>
  );
}

export function GdRoom({ view }: { view: GdView }) {
  if (view.status === "completed") return <Finished view={view} />;
  const waiting = view.waitingSince !== null;
  const people = (["arjun", "meera", "kabir"] as const).map((k) => SPEAKERS[k]);
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
      <div className="flex min-w-0 flex-col gap-5 sm:gap-6">
        <Progress view={view} waiting={waiting} />
        <GdTranscript messages={view.messages} />
        {waiting ? <OthersReplying view={view} /> : <YourTurn key={view.messages.length} view={view} />}
        <p className="text-[14px] leading-normal text-ink-secondary lg:hidden">Each point is saved. After your last point you get AI-assisted feedback on how you took part.</p>
      </div>
      <aside className="hidden flex-col gap-6 lg:flex">
        <section aria-labelledby="gd-table" className="flex flex-col gap-1 rounded-panel border border-hairline bg-white p-6">
          <h2 id="gd-table" className="label-muted mb-2">
            Around the table
          </h2>
          {people.map((p) => (
            <div key={p.name} className="flex flex-col gap-0.5 border-t border-(--rule) py-2.5">
              <span className="font-semibold text-ink">{`${p.name} · simulated`}</span>
              <span className="text-[14px] text-ink-secondary">{capitalise(p.style ?? "")}</span>
            </div>
          ))}
          <div className="flex flex-col gap-0.5 border-t border-(--rule) pt-2.5">
            <span className="font-semibold text-ink">You</span>
            <span className="text-[14px] text-ink-secondary">{view.maxTurns} points in all</span>
          </div>
        </section>
        <section aria-labelledby="gd-after" className="flex flex-col gap-2 rounded-panel border border-hairline bg-white p-6">
          <h2 id="gd-after" className="label-muted">
            Step 3 of 3 · Feedback
          </h2>
          <p className="text-[15px] leading-relaxed text-ink-secondary">After your last point you get AI-assisted feedback on relevance, substance and how you built on others.</p>
          <p className="text-[15px] leading-relaxed text-ink-secondary">
            Each point is saved. Leave any time and continue from{" "}
            <Link href="/student/practice/gto/gd" className="font-semibold text-brand-accent">
              Your discussions
            </Link>
            .
          </p>
        </section>
      </aside>
    </div>
  );
}
