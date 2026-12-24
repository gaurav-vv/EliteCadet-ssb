import type { ReadinessConfidence, ReadinessState } from "@/types/readiness";
import "@/styles/t123-me.css";

export const READINESS_LABEL: Record<ReadinessState, string> = {
  strong: "Strong",
  improving: "Improving",
  developing: "Developing",
  needs_attention: "Needs attention",
  not_enough_evidence: "Not enough evidence yet",
};

export const CONFIDENCE_LABEL: Record<ReadinessConfidence, string> = { high: "High confidence", medium: "Medium confidence", low: "Low confidence" };

// A readiness state as a marker plus its words: never colour alone (§7.10).
export function ReadinessStateTag({ state, muted = false }: { state: ReadinessState; muted?: boolean }) {
  return (
    <span className={muted && state === "not_enough_evidence" ? "inline-flex items-center gap-2 text-[14px] text-ink-secondary" : "inline-flex items-center gap-2 text-[14px] text-ink"}>
      <span aria-hidden="true" className="state-dot" data-state={state} />
      {READINESS_LABEL[state]}
    </span>
  );
}
