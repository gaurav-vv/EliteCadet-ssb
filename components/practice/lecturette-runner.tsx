"use client";

import { useRef, useState } from "react";
import { useCountdown } from "@/hooks/use-countdown";
import { useRouter } from "next/navigation";
import { Mic, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { StepIndicator } from "@/components/ui/step-indicator";
import { Textarea } from "@/components/ui/textarea";
import { submitAttemptAction } from "@/lib/actions/practice";
import { PREP_SECONDS, SPEAK_LIMIT_SECONDS, SPEAK_TARGET_SECONDS, buildResponse, formatClock, levelOf, type Topic } from "@/lib/practice/lecturette";
import { safeAction } from "@/lib/utils/safe-action";

type Phase = "choose" | "prepare" | "speak" | "recap";
const LECTURETTE_STEPS = ["Pick a topic", "Prepare", "Speak", "Recap and submit"];
const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

// Choose a chit → prepare (3 min, notes) → speak aloud (≈3 min, timed, not
// recorded) → write a short recap → submit for AI feedback.
export function LecturetteRunner({ topics }: { topics: Topic[] }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("choose");
  const [topic, setTopic] = useState<Topic | null>(null);
  const [notes, setNotes] = useState("");
  const [recap, setRecap] = useState("");
  const [spoken, setSpoken] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newKey());

  async function submit() {
    if (!topic) return;
    setPending(true);
    setError(null);
    const r = await safeAction(submitAttemptAction("lecturette", "test", key.current, [{ key: topic.key, response: buildResponse(notes, recap, spoken) }]));
    if (!r.ok || !r.data) {
      setPending(false);
      return setError(r.error?.message ?? "We couldn't submit your Lecturette. Your notes are still here — please try again.");
    }
    router.push(`/student/practice/lecturette/results/${r.data.id}`);
  }

  // Step N of M (AGENTS.md §7.0).
  const view = (() => {
    if (phase === "choose") {
      return (
        <section aria-labelledby="chits" className="flex flex-col gap-4">
          <h2 id="chits" className="text-[18px] font-semibold text-ink">Pick one topic</h2>
          <p className="text-sm text-ink-secondary">Choose a topic you have real content for, not the most impressive-sounding one. Your three minutes of preparation start as soon as you pick.</p>
          <ul className="grid gap-3 sm:grid-cols-2">
            {topics.map((t) => (
              <li key={t.key}>
                <button type="button" onClick={() => { setTopic(t); setPhase("prepare"); }} className="glass-regular flex min-h-24 w-full flex-col items-start gap-2 rounded-card px-5 py-4 text-left hover:bg-black/[0.02]">
                  <span className="text-[12px] text-ink-secondary capitalize">{levelOf(t.key)}</span>
                  <span className="text-[15px] font-medium text-ink">{t.prompt}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      );
    }

    if (phase === "prepare") {
      return <PreparePhase topic={topic} notes={notes} setNotes={setNotes} onDone={() => setPhase("speak")} />;
    }

    if (phase === "speak") {
      return (
        <SpeakPhase
          topic={topic}
          notes={notes}
          onDone={(seconds) => {
            setSpoken(seconds);
            setPhase("recap");
          }}
        />
      );
    }

    return (
      <section className="glass-regular flex flex-col gap-4 rounded-card p-6" aria-label="Recap">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">Recap</p>
          <h2 className="text-[20px] font-semibold text-ink">{topic?.prompt}</h2>
          <p className="text-sm text-ink-secondary">You spoke for {formatClock(spoken ?? 0)}. In a few lines, write what you actually said — the feedback is based on this and your notes.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="lec-recap">What I said</Label>
          <Textarea id="lec-recap" rows={6} maxLength={2500} value={recap} onChange={(e) => setRecap(e.target.value)} />
        </div>
        {error && (
          <p role="alert" className="text-[13px] text-danger-text">
            {error}
          </p>
        )}
        <Button type="button" className="min-h-11 w-fit" disabled={pending} onClick={() => void submit()}>
          {pending ? "Submitting…" : "Submit for feedback"}
        </Button>
      </section>
    );
  })();

  return (
    <div className="flex flex-col gap-5">
      <StepIndicator current={(["choose", "prepare", "speak", "recap"] as Phase[]).indexOf(phase) + 1} steps={LECTURETTE_STEPS} />
      {view}
    </div>
  );
}

function PhaseHeader({ label, topic, secondsLeft }: { label: string; topic: Topic | null; secondsLeft: number }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <p className="text-[12px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{label}</p>
        <h2 className="text-[20px] font-semibold text-ink">{topic?.prompt}</h2>
      </div>
      <p className="flex items-center gap-2 text-[28px] font-bold text-ink tabular-nums" aria-live="off">
        <Timer aria-hidden="true" size={22} className="text-ink-secondary" />
        {formatClock(secondsLeft)}
      </p>
    </div>
  );
}

// Mounted only while preparing: the countdown starts fresh each time.
function PreparePhase({ topic, notes, setNotes, onDone }: { topic: Topic | null; notes: string; setNotes: (v: string) => void; onDone: () => void }) {
  const left = useCountdown(PREP_SECONDS, onDone);
  return (
    <section className="glass-regular flex flex-col gap-4 rounded-card p-6" aria-label="Preparation">
      <PhaseHeader label="Preparation" topic={topic} secondsLeft={left} />
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="lec-notes">Your notes (keywords, not full sentences)</Label>
        <Textarea id="lec-notes" rows={10} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={"Intro: …\n1. …\n2. …\n3. …\nConclusion: …"} />
      </div>
      <Button type="button" className="min-h-11 w-fit" onClick={onDone}>
        I&apos;m ready to speak
      </Button>
    </section>
  );
}

// Counts down to the hard stop; the clock shows time left to the 3-minute target.
function SpeakPhase({ topic, notes, onDone }: { topic: Topic | null; notes: string; onDone: (spokenSeconds: number) => void }) {
  const toLimit = useCountdown(SPEAK_LIMIT_SECONDS, () => onDone(SPEAK_LIMIT_SECONDS));
  const talked = SPEAK_LIMIT_SECONDS - toLimit;
  const left = SPEAK_TARGET_SECONDS - talked;
  return (
    <section className="glass-regular flex flex-col gap-4 rounded-card p-6" aria-label="Speaking">
      <PhaseHeader label="Speak aloud now" topic={topic} secondsLeft={left} />
      <p className="flex items-center gap-2 text-sm text-ink">
        <Mic aria-hidden="true" size={16} className="text-ink-secondary" />
        Stand up and speak to an imaginary group. Nothing is recorded.
      </p>
      {left <= 30 && left > 0 && (
        <p role="status" className="text-sm font-medium text-warning-text">
          About 30 seconds left — start concluding.
        </p>
      )}
      {left <= 0 && (
        <p role="status" className="text-sm font-medium text-warning-text">
          Time&apos;s up — finish your sentence.
        </p>
      )}
      <details className="text-sm text-ink-secondary">
        <summary className="cursor-pointer">Your notes</summary>
        <p className="mt-2 whitespace-pre-wrap">{notes || "(none)"}</p>
      </details>
      <Button type="button" className="min-h-11 w-fit" onClick={() => onDone(talked)}>
        I&apos;ve finished
      </Button>
    </section>
  );
}
