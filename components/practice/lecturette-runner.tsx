"use client";

import { useRef, useState } from "react";
import { useCountdown } from "@/hooks/use-countdown";
import { useRouter } from "next/navigation";
import { Mic, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { StepCircle } from "@/components/ui/step-circle";
import { StepIndicator } from "@/components/ui/step-indicator";
import { Textarea } from "@/components/ui/textarea";
import { TimeAnnouncer } from "@/components/ui/time-announcer";
import { ResumeTestCard } from "@/components/practice/resume-test-card";
import { advancePhases, draftKey, newIdempotencyKey, nowMs, useDraftWriter, useStoredDraft } from "@/hooks/use-draft";
import { LEAVE_PAGE_MESSAGE, UNSENT_MESSAGE, useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { submitAttemptAction } from "@/lib/actions/practice";
import { PREP_SECONDS, SPEAK_LIMIT_SECONDS, SPEAK_TARGET_SECONDS, buildResponse, formatClock, levelOf, type Topic } from "@/lib/practice/lecturette";
import { safeAction } from "@/lib/utils/safe-action";
import "@/styles/t123-psych.css";

type Phase = "choose" | "prepare" | "speak" | "recap";
const LECTURETTE_STEPS = ["Pick a topic", "Prepare", "Speak", "Recap and submit"];
const TIMED: Phase[] = ["prepare", "speak"];

/** A Lecturette in progress, kept in this tab so a reload can pick it up (audit item 4). */
export interface LecturetteDraft {
  v: 1;
  key: string;
  topic: Topic;
  phase: Exclude<Phase, "choose">;
  /** When the current phase started (ms). */
  phaseStartedAt: number;
  notes: string;
  recap: string;
  spoken: number | null;
}

function isLecturetteDraft(value: unknown): value is LecturetteDraft {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Partial<LecturetteDraft>;
  return d.v === 1 && typeof d.key === "string" && typeof d.topic?.key === "string" && typeof d.topic?.prompt === "string" && (d.phase === "prepare" || d.phase === "speak" || d.phase === "recap") && typeof d.phaseStartedAt === "number" && typeof d.notes === "string" && typeof d.recap === "string";
}

/** Where a saved Lecturette stands at `now`: preparation and speaking time keep running while away. */
export function resumeLecturette(d: LecturetteDraft, now: number): { phase: Exclude<Phase, "choose">; phaseStartedAt: number; secondsLeft: number | null; spoken: number | null } {
  if (d.phase === "recap") return { phase: "recap", phaseStartedAt: d.phaseStartedAt, secondsLeft: null, spoken: d.spoken };
  const clock = advancePhases([PREP_SECONDS, SPEAK_LIMIT_SECONDS], TIMED.indexOf(d.phase), d.phaseStartedAt, now);
  if (clock.finished) return { phase: "recap", phaseStartedAt: clock.startedAt, secondsLeft: null, spoken: d.phase === "speak" || clock.index >= 2 ? (d.spoken ?? SPEAK_LIMIT_SECONDS) : d.spoken };
  return { phase: TIMED[clock.index] as "prepare" | "speak", phaseStartedAt: clock.startedAt, secondsLeft: clock.secondsLeft, spoken: d.spoken };
}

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
  const [done, setDone] = useState(false);
  const [resumeLeft, setResumeLeft] = useState<number | null>(null);
  const key = useRef("");
  const phaseStartedAt = useRef(0);
  const storageKey = draftKey("lecturette");
  const stored = useStoredDraft<LecturetteDraft>(storageKey, "session", isLecturetteDraft);
  const writer = useDraftWriter<LecturetteDraft>(storageKey, "session");

  useLeavePageGuard(phase !== "choose" && !done, phase === "recap" ? UNSENT_MESSAGE : LEAVE_PAGE_MESSAGE);

  function persist(next: Partial<Omit<LecturetteDraft, "v" | "key">>) {
    const t = next.topic ?? topic;
    const p = next.phase ?? phase;
    if (!t || p === "choose") return;
    writer.save({ v: 1, key: key.current, topic: t, phase: p, phaseStartedAt: phaseStartedAt.current, notes, recap, spoken, ...next });
  }

  function goTo(next: Exclude<Phase, "choose">, extra: Partial<Omit<LecturetteDraft, "v" | "key" | "phase">> = {}) {
    phaseStartedAt.current = nowMs();
    setResumeLeft(null);
    setPhase(next);
    persist({ phase: next, phaseStartedAt: phaseStartedAt.current, ...extra });
    writer.flush();
  }

  function pick(t: Topic) {
    key.current = newIdempotencyKey();
    setTopic(t);
    setNotes("");
    setRecap("");
    setSpoken(null);
    goTo("prepare", { topic: t, notes: "", recap: "", spoken: null });
  }

  function resume() {
    const d = stored.draft;
    if (!d) return;
    const at = resumeLecturette(d, nowMs());
    key.current = d.key;
    phaseStartedAt.current = at.phaseStartedAt;
    setTopic(d.topic);
    setNotes(d.notes);
    setRecap(d.recap);
    setSpoken(at.spoken);
    setResumeLeft(at.secondsLeft);
    setPhase(at.phase);
  }

  async function submit() {
    if (!topic) return;
    setPending(true);
    setError(null);
    writer.flush();
    const r = await safeAction(submitAttemptAction("lecturette", "test", key.current, [{ key: topic.key, response: buildResponse(notes, recap, spoken) }]));
    if (!r.ok || !r.data) {
      setPending(false);
      return setError(r.error?.message ?? "We couldn't submit your Lecturette. Your notes are still here — please try again.");
    }
    setDone(true);
    writer.clear();
    router.push(`/student/practice/lecturette/results/${r.data.id}`);
  }

  // Step N of M (AGENTS.md §7.0): numbered circles on wide screens, the bar on phones.
  const current = (["choose", "prepare", "speak", "recap"] as Phase[]).indexOf(phase) + 1;

  const view = (() => {
    if (phase === "choose") {
      const d = stored.draft;
      return (
        <section aria-labelledby="chits" className="flex flex-col gap-3 sm:gap-4">
          {d && <ResumeTestCard status="running" noun="Lecturette" onResume={resume} onDiscard={writer.clear} />}
          <p className="label-muted hidden sm:block">
            Step 1 of {LECTURETTE_STEPS.length} · {topics.length} {topics.length === 1 ? "chit" : "chits"}
          </p>
          <h2 id="chits" className="text-[21px] font-bold text-ink sm:text-[24px]">
            Pick one topic
          </h2>
          <p className="text-[15px] leading-normal text-ink-secondary">Choose a topic you have real content for, not the most impressive-sounding one. Your three minutes of preparation start as soon as you pick.</p>
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-3.5">
            {topics.map((t) => (
              <li key={t.key}>
                <button
                  type="button"
                  onClick={() => pick(t)}
                  className="lec-chit flex min-h-[88px] w-full flex-col items-start gap-2 rounded-card border border-hairline bg-white px-4 py-4 text-left sm:min-h-[108px] sm:px-5 sm:py-[18px]"
                >
                  <span className="label-muted">{levelOf(t.key)}</span>
                  <span className="text-[16px] leading-snug font-semibold text-ink sm:text-[17px]">{t.prompt}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      );
    }

    if (phase === "prepare") {
      return (
        <PreparePhase
          topic={topic}
          notes={notes}
          initialLeft={resumeLeft ?? PREP_SECONDS}
          setNotes={(v) => {
            setNotes(v);
            persist({ notes: v });
          }}
          onDone={() => goTo("speak")}
        />
      );
    }

    if (phase === "speak") {
      return (
        <SpeakPhase
          topic={topic}
          notes={notes}
          initialToLimit={resumeLeft ?? SPEAK_LIMIT_SECONDS}
          onDone={(seconds) => {
            setSpoken(seconds);
            goTo("recap", { spoken: seconds });
          }}
        />
      );
    }

    return (
      <section className="flex flex-col gap-3 sm:gap-4" aria-label="Recap">
        <p className="label-muted hidden sm:block">Step 4 of 4 · Recap</p>
        <h2 className="text-[21px] leading-snug font-bold text-ink sm:text-[24px]">{topic?.prompt}</h2>
        <p className="text-[15px] leading-normal text-ink-secondary">You spoke for {formatClock(spoken ?? 0)}. In a few lines, write what you actually said — the feedback is based on this and your notes.</p>
        <div className="flex flex-col gap-2">
          <Label htmlFor="lec-recap" className="text-[15px] font-semibold text-ink">
            What I said
          </Label>
          <Textarea
            id="lec-recap"
            rows={6}
            maxLength={2500}
            value={recap}
            className="text-[16px] leading-relaxed"
            onChange={(e) => {
              setRecap(e.target.value);
              persist({ recap: e.target.value });
            }}
          />
        </div>
        {error && (
          <p role="alert" className="text-[14px] text-danger-text">
            {error}
          </p>
        )}
        <Button type="button" size="primary" className="w-full sm:w-fit" disabled={pending} onClick={() => void submit()}>
          {pending ? "Submitting…" : "Submit for feedback"}
        </Button>
      </section>
    );
  })();

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <StepIndicator current={current} steps={LECTURETTE_STEPS} className="sm:hidden" />
      <ol aria-label="Lecturette steps" className="hidden grid-cols-4 gap-3 border-b border-(--rule) pb-5 sm:grid">
        {LECTURETTE_STEPS.map((label, i) => {
          const n = i + 1;
          const state = n < current ? "done" : n === current ? "current" : "upcoming";
          return (
            <li key={label} className="lec-step flex items-center gap-2.5 text-[14px]" data-state={state} aria-current={state === "current" ? "step" : undefined}>
              <StepCircle n={n} size="sm" tone={state === "done" ? "done" : state === "upcoming" ? "muted" : "default"} />
              <span className={state === "current" ? "font-semibold text-ink" : state === "done" ? "text-ink" : "text-ink-secondary"}>
                {label}
                {state === "done" && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      {view}
    </div>
  );
}

function PhaseHeader({ label, topic, secondsLeft, totalSeconds, note }: { label: string; topic: Topic | null; secondsLeft: number; totalSeconds: number; note: string }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="flex min-w-0 flex-col gap-1.5">
        <p className="label-muted">{label}</p>
        <h2 className="text-[21px] leading-snug font-bold text-ink sm:text-[24px]">{topic?.prompt}</h2>
      </div>
      <p className="flex min-h-[52px] w-fit shrink-0 items-center gap-2.5 rounded-control border border-ink px-4 text-ink" aria-live="off">
        <Timer aria-hidden="true" size={20} />
        <span className="font-[family-name:var(--font-label)] text-[24px] font-medium tabular-nums sm:text-[26px]">{formatClock(secondsLeft)}</span>
        <span className="text-[14px] text-ink-secondary">{note}</span>
      </p>
      {/* Speaks only at 1 minute and 10 seconds; the phase's own messages cover the end. */}
      <TimeAnnouncer secondsLeft={secondsLeft} totalSeconds={totalSeconds} announceEnd={false} />
    </div>
  );
}

// Mounted only while preparing: the countdown starts from what is left (a fresh topic, or a resumed one).
function PreparePhase({ topic, notes, initialLeft, setNotes, onDone }: { topic: Topic | null; notes: string; initialLeft: number; setNotes: (v: string) => void; onDone: () => void }) {
  const left = useCountdown(initialLeft, onDone);
  return (
    <section className="flex flex-col gap-4 sm:gap-[18px]" aria-label="Preparation">
      <PhaseHeader label="Step 2 of 4 · Preparation" topic={topic} secondsLeft={left} totalSeconds={PREP_SECONDS} note="to prepare" />
      <div className="flex flex-col gap-2">
        <Label htmlFor="lec-notes" className="text-[15px] font-semibold text-ink">
          Your notes — keywords, not full sentences
        </Label>
        <Textarea id="lec-notes" rows={8} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} className="text-[16px] leading-relaxed" placeholder={"Intro: …\n1. …\n2. …\n3. …\nConclusion: …"} />
      </div>
      <Button type="button" size="primary" className="w-full sm:w-fit" onClick={onDone}>
        I&apos;m ready to speak
      </Button>
    </section>
  );
}

// Counts down to the hard stop; the clock shows time left to the 3-minute target.
function SpeakPhase({ topic, notes, initialToLimit, onDone }: { topic: Topic | null; notes: string; initialToLimit: number; onDone: (spokenSeconds: number) => void }) {
  const toLimit = useCountdown(initialToLimit, () => onDone(SPEAK_LIMIT_SECONDS));
  const talked = SPEAK_LIMIT_SECONDS - toLimit;
  const left = SPEAK_TARGET_SECONDS - talked;
  return (
    <section className="flex flex-col gap-4 sm:gap-[18px]" aria-label="Speaking">
      <PhaseHeader label="Step 3 of 4 · Speak aloud now" topic={topic} secondsLeft={left} totalSeconds={SPEAK_TARGET_SECONDS} note="to 3 minutes" />
      <p className="flex items-center gap-2.5 text-[16px] text-ink">
        <Mic aria-hidden="true" size={18} className="shrink-0 text-ink-secondary" />
        Stand up and speak to an imaginary group. Nothing is recorded.
      </p>
      {left <= 30 && left > 0 && (
        <p role="status" className="border-l-[3px] border-ink bg-surface-base px-4 py-3 text-[15px] font-semibold text-ink">
          About 30 seconds left — start concluding.
        </p>
      )}
      {left <= 0 && (
        <p role="status" className="border-l-[3px] border-ink bg-surface-base px-4 py-3 text-[15px] font-semibold text-ink">
          Time&apos;s up — finish your sentence.
        </p>
      )}
      <div className="flex flex-col gap-1.5 rounded-card border border-hairline px-4 py-4 sm:px-[18px]">
        <span className="label-muted">Your notes</span>
        <span className="text-[15px] leading-relaxed whitespace-pre-wrap text-ink-secondary">{notes.trim() || "You didn't write any notes."}</span>
      </div>
      <Button type="button" size="primary" className="w-full sm:w-fit" onClick={() => onDone(talked)}>
        I&apos;ve finished
      </Button>
    </section>
  );
}
