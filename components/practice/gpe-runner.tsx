"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { StepIndicator } from "@/components/ui/step-indicator";
import { Textarea } from "@/components/ui/textarea";
import { useCountdown } from "@/hooks/use-countdown";
import { submitAttemptAction } from "@/lib/actions/practice";
import { GPE_READ_SECONDS, GPE_WRITE_SECONDS, type GpeScenario } from "@/lib/practice/gto";
import { formatClock } from "@/lib/practice/lecturette";
import { safeAction } from "@/lib/utils/safe-action";

const GPE_STEPS = ["Choose a situation", "Read", "Write your plan"];
const newKey = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

// Choose a scenario → read it (5 min) → write your own plan (10 min, the
// scenario stays visible) → feedback. As at the SSB, the plan is individual.
export function GpeRunner({ scenarios }: { scenarios: GpeScenario[] }) {
  const router = useRouter();
  const [scenario, setScenario] = useState<GpeScenario | null>(null);
  const [phase, setPhase] = useState<"choose" | "read" | "write" | "timeup">("choose");
  const [plan, setPlan] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const key = useRef(newKey());

  async function submit() {
    if (!scenario) return;
    setPending(true);
    setError(null);
    const r = await safeAction(submitAttemptAction("gpe", "test", key.current, [{ key: scenario.key, response: plan.trim() }]));
    if (!r.ok || !r.data) {
      setPending(false);
      return setError(r.error?.message ?? "We couldn't submit your plan. It's still here — please try again.");
    }
    router.push(`/student/practice/gto/gpe/results/${r.data.id}`);
  }

  // Step N of M (AGENTS.md §7.0).
  const view = (() => {
    if (phase === "choose" || !scenario) {
      return (
        <section aria-labelledby="gpe-choose" className="flex flex-col gap-4">
          <h2 id="gpe-choose" className="text-[18px] font-semibold text-ink">Choose a situation</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {scenarios.map((s) => (
              <li key={s.key}>
                <button type="button" onClick={() => { setScenario(s); setPhase("read"); }} className="glass-regular flex min-h-20 w-full items-center rounded-card px-5 py-4 text-left text-[15px] font-medium text-ink hover:bg-black/[0.02]">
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
          <ReadPhase onDone={() => setPhase("write")} />
        ) : (
          <section aria-label="Writing your plan" className="glass-regular flex flex-col gap-4 rounded-card p-6">
            {phase === "write" ? (
              <WriteClock onDone={() => setPhase("timeup")} />
            ) : (
              <p role="status" className="text-sm font-medium text-warning-text">
                Time&apos;s up. Submit your plan as it is — at the SSB you&apos;d hand it in now.
              </p>
            )}
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="gpe-plan">Your plan</Label>
              <Textarea id="gpe-plan" rows={16} maxLength={5000} value={plan} disabled={phase === "timeup" || pending} onChange={(e) => setPlan(e.target.value)} placeholder={"Problems in order of priority, and why:\n1. …\n\nWho does what, with which resources, and when:\n…"} />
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

function Clock({ label, left }: { label: string; left: number }) {
  return (
    <p className="flex items-center justify-between gap-3">
      <span className="text-[12px] font-semibold tracking-[0.04em] text-ink-secondary uppercase">{label}</span>
      <span className="flex items-center gap-2 text-[24px] font-bold text-ink tabular-nums">
        <Timer aria-hidden="true" size={20} className="text-ink-secondary" />
        {formatClock(left)}
      </span>
    </p>
  );
}

function ReadPhase({ onDone }: { onDone: () => void }) {
  const left = useCountdown(GPE_READ_SECONDS, onDone);
  return (
    <section aria-label="Reading time" className="glass-regular flex flex-col gap-4 rounded-card p-6">
      <Clock label="Reading time" left={left} />
      <p className="text-sm text-ink-secondary">Read the situation carefully: list every problem, note distances, speeds and deadlines. You can write when the reading time ends, or start now.</p>
      <Button type="button" className="min-h-11 w-fit" onClick={onDone}>
        Start writing my plan
      </Button>
    </section>
  );
}

function WriteClock({ onDone }: { onDone: () => void }) {
  const left = useCountdown(GPE_WRITE_SECONDS, onDone);
  return <Clock label="Writing time" left={left} />;
}
