import type { DiagnosticOverview, DiagnosticSummary } from "@/types/diagnostic";
import { formatIstDay } from "@/lib/server/sessions/validation";

const RATING = { strong: "Strong", developing: "Developing", needs_attention: "Needs attention" } as const;
// The dot's shape carries the rating too (filled, thick ring, thin ring), so it is never colour alone.
const RATING_TONE = { strong: "done", developing: "between", needs_attention: "todo" } as const;
const WRITTEN: [string, string][] = [
  ["communication", "Communication"],
  ["situational_reasoning", "Situational reasoning"],
  ["self_awareness", "Self-awareness"],
];

function Cell({ s, k }: { s: DiagnosticSummary | null; k: string }) {
  if (!s) return <span className="text-ink-secondary">—</span>;
  if (k === "knowledge" || k === "reasoning") {
    const v = s[k];
    return (
      <>
        {v.correct} of {v.total}
      </>
    );
  }
  const r = s.written[k];
  if (!r) return <span className="text-ink-secondary">Feedback pending</span>;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span aria-hidden="true" className="fm-dot" data-tone={RATING_TONE[r]} />
      {RATING[r]}
    </span>
  );
}

// Starting point vs latest, side by side — the baseline never changes, so
// this comparison stays honest (PRD §9.3). Needs styles/t123-practice.css.
export function DiagnosticComparison({ overview, action }: { overview: DiagnosticOverview; action?: React.ReactNode }) {
  const { baseline, latest } = overview;
  if (!baseline) return null;
  const rows: [string, string][] = [["knowledge", "SSB knowledge"], ["reasoning", "Reasoning"], ...WRITTEN];
  const th = "border-b border-ink pr-3 pb-2 font-[family-name:var(--font-label)] text-[10px] font-medium tracking-[0.12em] text-ink-secondary uppercase sm:text-[11px]";
  return (
    <section aria-labelledby="diag-compare" className="flex flex-col gap-3 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
      <p className="label-muted">{latest ? "Side by side" : "Your first attempt"}</p>
      <h2 id="diag-compare" className="text-[21px] font-bold text-ink sm:text-[24px]">
        {latest ? "Starting point and now" : "Your starting point"}
      </h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-[14px] sm:text-[15px]">
          <thead>
            <tr>
              <th scope="col" className={th}>
                Area
              </th>
              <th scope="col" className={th}>
                Start · {formatIstDay(baseline.submittedAt)}
              </th>
              {latest && (
                <th scope="col" className={th}>
                  Now · {formatIstDay(latest.submittedAt)}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.map(([key, label]) => (
              <tr key={key} className="border-b border-(--rule) last:border-b-0">
                <th scope="row" className="py-3 pr-3 font-normal text-ink">
                  {label}
                </th>
                <td className="py-3 pr-3 text-ink">
                  <Cell s={baseline} k={key} />
                </td>
                {latest && (
                  <td className="py-3 font-semibold text-ink">
                    <Cell s={latest} k={key} />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] leading-normal text-ink-secondary">
        A starting point for your plan, not a grade. Written ratings are AI-assisted feedback on practice answers, never a selection outcome. Your first attempt is kept as it is so you can always compare.
      </p>
      {action}
    </section>
  );
}
