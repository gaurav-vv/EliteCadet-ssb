"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { StepIndicator } from "@/components/ui/step-indicator";
import { Textarea } from "@/components/ui/textarea";
import { TimeAnnouncer } from "@/components/ui/time-announcer";
import { ResumeTestCard } from "@/components/practice/resume-test-card";
import { useCountdown } from "@/hooks/use-countdown";
import { advancePhases, draftKey, newIdempotencyKey, nowMs, useDraftWriter, useStoredDraft } from "@/hooks/use-draft";
import { LEAVE_PAGE_MESSAGE, UNSENT_MESSAGE, useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { submitAttemptAction } from "@/lib/actions/practice";
import { GPE_READ_SECONDS, GPE_WRITE_SECONDS, type GpeScenario } from "@/lib/practice/gto";
import { formatClock } from "@/lib/practice/lecturette";
import { safeAction } from "@/lib/utils/safe-action";

const GPE_STEPS = ["Choose a situation", "Read", "Write your plan"];
type Phase = "choose" | "read" | "write" | "timeup";
const TIMED: Phase[] = ["read", "write"];

/** A plan in progress, kept in this tab so a reload can pick it up (audit item 4). */
export interface GpeDraft {
  v: 1;
  key: string;
  scenario: GpeScenario;
  phase: Exclude<Phase, "choose">;
  /** When the current phase started (ms). */
  phaseStartedAt: number;
  plan: string;
}

function isGpeDraft(value: unknown): value is GpeDraft {
  if (typeof value !== "object" || value === null) return false;
  const d = value as Partial<GpeDraft>;
  return d.v === 1 && typeof d.key === "string" && typeof d.scenario?.key === "string" && typeof d.scenario?.title === "string" && (d.phase === "read" || d.phase === "write" || d.phase === "timeup") && typeof d.phaseStartedAt === "number" && typeof d.plan === "string";
}

/** Where a saved plan stands at `now`: reading and writing time keep running while away. */
export function resumeGpe(d: GpeDraft, now: number): { phase: Exclude<Phase, "choose">; phaseStartedAt: number; secondsLeft: number | null } {
  if (d.phase === "timeup") return { phase: "timeup", phaseStartedAt: d.phaseStartedAt, secondsLeft: null };
  const clock = advancePhases([GPE_READ_SECONDS, GPE_WRITE_SECONDS], TIMED.indexOf(d.phase), d.phaseStartedAt, now);
  if (clock.finished) return { phase: "timeup", phaseStartedAt: clock.startedAt, secondsLeft: null };
  return { phase: TIMED[clock.index] as "read" | "write", phaseStartedAt: clock.startedAt, secondsLeft: clock.secondsLeft };
}

// Choose a scenario → read it (5 min) → write your own plan (10 min, the
// scenario stays visible) → feedback. As at the SSB, the plan is individual.
export function GpeRunner({ scenarios }: { scenarios: GpeScenario[] }) {
  const router = useRouter();
  const [scenario, setScenario] = useState<GpeScenario | null>(null);
  const [phase, setPhase] = useState<Phase>("choose");
  const [plan, setPlan] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [resumeLeft, setResumeLeft] = useState<number | null>(null);
  const key = useRef("");
  const phaseStartedAt = useRef(0);
  const storageKey = draftKey("gpe");
  const stored = useStoredDraft<GpeDraft>(storageKey, "session", isGpeDraft);
  const writer = useDraftWriter<GpeDraft>(storageKey, "session");

  useLeavePageGuard(phase !== "choose" && !done, phase === "timeup" ? UNSENT_MESSAGE : LEAVE_PAGE_MESSAGE);

  function goTo(next: Exclude<Phase, "choose">, s: GpeScenario | null = scenario, text = plan) {
    phaseStartedAt.current = nowMs();
    setResumeLeft(null);
    setPhase(next);
    if (s) writer.save({ v: 1, key: key.current, scenario: s, phase: next, phaseStartedAt: phaseStartedAt.current, plan: text });
    writer.flush();
  }

  function pick(s: GpeScenario) {
    key.current = newIdempotencyKey();
    setScenario(s);
    setPlan("");
    goTo("read", s, "");
  }

  function updatePlan(text: string) {
    setPlan(text);
    if (scenario && phase !== "choose") writer.save({ v: 1, key: key.current, scenario, phase, phaseStartedAt: phaseStartedAt.current, plan: text });
  }

  function resume() {
    const d = stored.draft;
    if (!d) return;
    const at = resumeGpe(d, nowMs());
    key.current = d.key;
    phaseStartedAt.current = at.phaseStartedAt;
    setScenario(d.scenario);
    setPlan(d.plan);
    setResumeLeft(at.secondsLeft);
    setPhase(at.phase);
  }

  async function submit() {
    if (!scenario) return;
    setPending(true);
    setError(null);
    writer.flush();
    const r = await safeAction(submitAttemptAction("gpe", "test", key.current, [{ key: scenario.key, response: plan.trim() }]));
    if (!r.ok || !r.data) {
      setPending(false);
      return setError(r.error?.message ?? "We couldn't submit your plan. It's still here — please try again.");
    }
    setDone(true);
    writer.clear();
    router.push(`/student/practice/gto/gpe/results/${r.data.id}`);
  }

  // Step N of M (AGENTS.md §7.0).
  const view = (() => {
    if (phase === "choose" || !scenario) {
      const d = stored.draft;
      return (
        <section aria-labelledby="gpe-choose" className="flex flex-col gap-4">
          {d && <ResumeTestCard status="running" noun="plan" onResume={resume} onDiscard={writer.clear} />}
          <h2 id="gpe-choose" className="text-[18px] font-semibold text-ink">Choose a situation</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {scenarios.map((s) => (
              <li key={s.key}>
                <button type="button" onClick={() => pick(s)} className="glass-regular flex min-h-20 w-full items-center rounded-card px-5 py-4 text-left text-[15px] font-medium text-ink hover:bg-black/[0.02]">
                  {s.title}
                </button>
              </li>
            ))}
          </ul>
        </section>
      );
    }

    return (
      <div className="grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="gpe-scenario" className="glass-regular flex flex-col gap-3 rounded-card p-6">
          <h2 id="gpe-scenario" className="text-[18px] font-semibold text-ink">{scenario.title}</h2>
          <p className="text-[14px] leading-relaxed whitespace-pre-wrap text-ink">{scenario.body}</p>
        </section>
        {phase === "read" ? (
          <ReadPhase initialLeft={resumeLeft ?? GPE_READ_SECONDS} onDone={() => goTo("write")} />
        ) : (
          <section aria-label="Writing your plan" className="glass-regular flex flex-col gap-4 rounded-card p-6">
            {phase === "write" ? (
              <WriteClock initialLeft={resumeLeft ?? GPE_WRITE_SECONDS} onDone={() => goTo("timeup")} />
            ) : (
              <p role="status" className="text-sm font-medium text-warning-text">
                Time&apos;s up. Submit your plan as it is — at the SSB you&apos;d hand it in now.
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gpe-plan">Your plan</Label>
              <Textarea id="gpe-plan" rows={16} maxLength={5000} value={plan} disabled={phase === "timeup" || pending} onChange={(e) => updatePlan(e.target.value)} placeholder={"Problems in order of priority, and why:\n1. …\n\nWho does what, with which resources, and when:\n…"} />
            </div>
            {error && (
              <p role="alert" className="text-[13px] text-danger-text">
                {error}
              </p>
            )}
            <Button type="button" className="min-h-11 w-fit" disabled={pending || plan.trim().length < 20} onClick={() => void submit()}>
              {pending ? "Submitting…" : "Submit plan for feedback"}
            </Button>
          </section>
        )}
      </div>
    );
  })();

  return (
    <div className="flex flex-col gap-5">
      <StepIndicator current={phase === "choose" || !scenario ? 1 : phase === "read" ? 2 : 3} steps={GPE_STEPS} />
      {view}
    </div>
  );
}

function Clock({ label, left, total, announceEnd }: { label: string; left: number; total: number; announceEnd: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[12px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{label}</span>
      <span aria-live="off" className="flex items-center gap-2 text-[24px] font-bold text-ink tabular-nums">
        <Timer aria-hidden="true" size={20} className="text-ink-secondary" />
        {formatClock(left)}
      </span>
      <TimeAnnouncer secondsLeft={left} totalSeconds={total} announceEnd={announceEnd} />
    </div>
  );
}

function ReadPhase({ initialLeft, onDone }: { initialLeft: number; onDone: () => void }) {
  const left = useCountdown(initialLeft, onDone);
  return (
    <section aria-label="Reading time" className="glass-regular flex flex-col gap-4 rounded-card p-6">
      <Clock label="Reading time" left={left} total={GPE_READ_SECONDS} announceEnd={false} />
      <p className="text-sm text-ink-secondary">Read the situation carefully: list every problem, note distances, speeds and deadlines. You can write when the reading time ends, or start now.</p>
      <Button type="button" className="min-h-11 w-fit" onClick={onDone}>
        Start writing my plan
      </Button>
    </section>
  );
}

// The time's-up message that replaces this clock is itself a status message, so the clock doesn't announce the end.
function WriteClock({ initialLeft, onDone }: { initialLeft: number; onDone: () => void }) {
  const left = useCountdown(initialLeft, onDone);
  return <Clock label="Writing time" left={left} total={GPE_WRITE_SECONDS} announceEnd={false} />;
}
