"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ClipboardList, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Label } from "@/components/ui/label";
import { StepCircle } from "@/components/ui/step-circle";
import { Textarea } from "@/components/ui/textarea";
import { TimeAnnouncer } from "@/components/ui/time-announcer";
import { useCountdown } from "@/hooks/use-countdown";
import { advancePhases, draftKey, newIdempotencyKey, nowMs, useDraftWriter, useStoredDraft } from "@/hooks/use-draft";
import { LEAVE_PAGE_MESSAGE, UNSENT_MESSAGE, useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { submitAttemptAction } from "@/lib/actions/practice";
import { GPE_READ_SECONDS, GPE_WRITE_SECONDS, type GpeScenario } from "@/lib/practice/gto";
import { formatClock } from "@/lib/practice/lecturette";
import { safeAction } from "@/lib/utils/safe-action";
import { cn } from "cn";
import "@/styles/t123-gto-interview.css";

const GPE_STEPS = ["Choose a situation", "Read", "Write your plan"];
/** What each step shows on screen, with its time. */
const GPE_STEP_LABELS = ["Choose a situation", `Read · ${GPE_READ_SECONDS / 60} min`, `Write your plan · ${GPE_WRITE_SECONDS / 60} min`];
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
// `history`: the student's recent plans, shown under the choice of situation.
export function GpeRunner({ scenarios, history }: { scenarios: GpeScenario[]; history?: React.ReactNode }) {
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

  const step = phase === "choose" || !scenario ? 1 : phase === "read" ? 2 : 3;

  // Step N of M (AGENTS.md §7.0).
  const progress = (
    <>
      <p className="sr-only" aria-live="polite">
        Step {step} of {GPE_STEPS.length} · {GPE_STEPS[step - 1]}
      </p>
      <ol aria-label="Progress" className="hidden gap-4 rounded-panel border border-hairline bg-white px-6 py-[18px] md:grid md:grid-cols-3">
        {GPE_STEP_LABELS.map((label, i) => {
          const n = i + 1;
          const state = n < step ? "Done" : n === step ? "Now" : "Next";
          return (
            <li key={label} aria-current={n === step ? "step" : undefined} className="flex items-center gap-3">
              <StepCircle n={n} size="sm" tone={n < step ? "done" : n === step ? "default" : "muted"} />
              <span className="flex flex-col gap-0.5">
                <span className="label-muted">
                  Step {n} of {GPE_STEPS.length} · {state}
                </span>
                <span className={cn("text-[16px]", n === step ? "font-semibold text-ink" : "text-ink-secondary")}>{label}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </>
  );

  if (phase === "choose" || !scenario) {
    const d = stored.draft;
    return (
      <div className="flex flex-col gap-6 sm:gap-7">
        {progress}
        {d && (
          <section aria-labelledby="gpe-resume" className="do-first flex flex-col gap-2.5 rounded-panel px-4 py-[18px] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-8 sm:p-7">
            <div className="flex max-w-2xl flex-col gap-2">
              <p className="eyebrow">Do this first · Plan in progress</p>
              <h2 id="gpe-resume" className="text-[19px] leading-snug font-bold text-ink sm:text-[22px]">
                Finish your plan for {d.scenario.title}
              </h2>
              <p className="text-[15px] leading-normal text-ink-secondary">Your work so far is saved in this browser tab. The timer kept running while you were away, so pick up now.</p>
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
              <Button type="button" size="primary" onClick={resume}>
                Resume plan
              </Button>
              <Button type="button" size="primary" variant="outline" onClick={writer.clear}>
                Start again
              </Button>
            </div>
          </section>
        )}
        <section aria-labelledby="gpe-choose" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-5 sm:p-8">
          <div className="flex flex-col gap-1.5">
            <p className="label-muted">Step 1 of {GPE_STEPS.length} · {scenarios.length === 1 ? "1 situation" : `${scenarios.length} situations`}</p>
            <h2 id="gpe-choose" className="text-[21px] font-bold text-ink sm:text-[24px]">
              Choose a situation
            </h2>
            <p className="text-[14px] leading-normal text-ink-secondary sm:text-[15px]">The {GPE_READ_SECONDS / 60}-minute reading clock starts as soon as you pick one. As at the SSB, the plan is yours alone.</p>
          </div>
          {scenarios.length === 0 ? (
            <EmptyState icon={<ClipboardList aria-hidden="true" size={22} />} title="No situations yet" description="Planning situations appear here once the platform team adds them." />
          ) : (
            <ul className="grid gap-2.5 sm:grid-cols-2 sm:gap-3">
              {scenarios.map((s) => (
                <li key={s.key}>
                  <button type="button" onClick={() => pick(s)} className="practice-tile flex min-h-[72px] w-full items-center gap-3 rounded-card border border-hairline bg-white px-3.5 py-3 text-left text-ink sm:min-h-[84px] sm:gap-4 sm:px-5 sm:py-4">
                    <span className="flex-1 text-[16px] font-semibold sm:text-[17px]">{s.title}</span>
                    <ArrowRight aria-hidden="true" size={18} className="practice-tile-arrow shrink-0 text-brand-accent" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
        {history}
      </div>
    );
  }

  const timed = phase === "read" || phase === "write";
  const task = (left: number | null) => (
    <div className="flex flex-col gap-4 sm:gap-6">
      {progress}
      {/* Phone: where you are and the clock, always in view above the task. */}
      <div className="flex items-center gap-2.5 rounded-panel border border-hairline bg-white px-4 py-2.5 md:hidden">
        <div className="flex flex-1 flex-col gap-0.5">
          <span className="label-muted text-[10px]!">
            GPE · Step {step} of {GPE_STEPS.length}
          </span>
          <span className="text-[16px] font-semibold text-ink">{GPE_STEPS[step - 1]}</span>
        </div>
        {left !== null && (
          <span className="flex min-h-11 items-center gap-1.5 rounded-control border border-ink px-3 text-ink">
            <Timer aria-hidden="true" size={16} />
            <span className="font-[family-name:var(--font-label)] text-[17px] font-medium tabular-nums">{formatClock(left)}</span>
          </span>
        )}
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <Situation scenario={scenario} />
        {phase === "read" ? (
          <section aria-label="Reading time" className="flex flex-col gap-3.5 rounded-panel border border-hairline bg-white px-4 py-[18px] sm:gap-4 sm:p-8">
            <Clock label="Reading time" left={left ?? 0} />
            <p className="text-[15px] leading-relaxed text-ink-secondary">Read carefully: list every problem, and note distances, speeds and deadlines. Writing opens when the reading time ends, or you can start now.</p>
            <Button type="button" size="primary" className="w-full sm:w-fit" onClick={() => goTo("write")}>
              Start writing my plan
            </Button>
          </section>
        ) : (
          <section aria-label="Writing your plan" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-[18px] sm:gap-4 sm:p-8">
            {phase === "write" ? (
              <Clock label="Writing time" left={left ?? 0} />
            ) : (
              <p role="status" className="text-[15px] font-semibold text-ink">
                Time&apos;s up. Submit your plan as it is — at the SSB you&apos;d hand it in now.
              </p>
            )}
            <div className="flex flex-col gap-2">
              <Label htmlFor="gpe-plan" className="text-[16px] font-semibold text-ink">
                Your plan
              </Label>
              <Textarea id="gpe-plan" rows={14} maxLength={5000} value={plan} disabled={phase === "timeup" || pending} onChange={(e) => updatePlan(e.target.value)} className="gi-input min-h-72 px-3.5 py-3 text-[16px] leading-normal md:text-[15px]" placeholder={"Problems in order of priority, and why:\n1. …\n\nWho does what, with which resources, and when:\n…"} />
            </div>
            <p className="text-[14px] text-ink-secondary">Saved in this browser tab as you type.</p>
            {error && (
              <p role="alert" className="text-[13px] text-danger-text">
                {error}
              </p>
            )}
            <Button type="button" size="primary" className="w-full sm:w-fit" disabled={pending || plan.trim().length < 20} onClick={() => void submit()}>
              {pending ? "Submitting…" : "Submit plan for feedback"}
            </Button>
          </section>
        )}
      </div>
      {left !== null && <TimeAnnouncer secondsLeft={left} totalSeconds={phase === "read" ? GPE_READ_SECONDS : GPE_WRITE_SECONDS} announceEnd={false} />}
    </div>
  );

  // The time's-up message that replaces the writing clock is itself a status message, so the clock doesn't announce the end.
  return timed ? (
    <Countdown key={phase} seconds={resumeLeft ?? (phase === "read" ? GPE_READ_SECONDS : GPE_WRITE_SECONDS)} onDone={() => goTo(phase === "read" ? "write" : "timeup")}>
      {task}
    </Countdown>
  ) : (
    task(null)
  );
}

/** One clock for the whole task view, so the phone bar and the panel show the same time. */
function Countdown({ seconds, onDone, children }: { seconds: number; onDone: () => void; children: (left: number) => React.ReactNode }) {
  const left = useCountdown(seconds, onDone);
  return <>{children(left)}</>;
}

// The phone shows this clock in the bar above the task instead.
function Clock({ label, left }: { label: string; left: number }) {
  return (
    <div className="hidden items-center justify-between gap-3 border-b border-(--rule) pb-4 md:flex">
      <span className="label-muted">{label}</span>
      <span aria-live="off" className="font-[family-name:var(--font-label)] text-[32px] font-medium text-ink tabular-nums">
        {formatClock(left)}
      </span>
    </div>
  );
}

// The situation stays in view while writing. On a phone it can be folded away to give the plan more room.
function Situation({ scenario }: { scenario: GpeScenario }) {
  const [open, setOpen] = useState(true);
  const bodyId = useId();
  return (
    <section aria-labelledby="gpe-scenario" className="flex flex-col rounded-panel border border-hairline bg-white md:gap-3.5 md:p-8">
      <div className="flex min-h-14 items-center justify-between gap-2.5 px-4 py-2 md:min-h-0 md:p-0">
        <div className="flex flex-col gap-1">
          <p className="label-muted">The situation</p>
          <h2 id="gpe-scenario" className="text-[18px] font-bold text-ink md:text-[24px]">
            {scenario.title}
          </h2>
        </div>
        <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((o) => !o)} className="min-h-11 shrink-0 px-1 text-[14px] font-semibold text-brand-accent md:hidden">
          {open ? "Hide" : "Show"}
        </button>
      </div>
      <p id={bodyId} className={cn("px-4 pb-[18px] text-[15px] leading-relaxed whitespace-pre-wrap text-ink md:block md:p-0", open ? "block" : "hidden")}>
        {scenario.body}
      </p>
    </section>
  );
}
