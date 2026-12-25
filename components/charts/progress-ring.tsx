// A ring that fills with a percentage; the centre holds a label. Plain SVG (AGENTS.md §3: no chart
// library for one ring). The number in the centre, not the arc, carries the meaning, so the arc is
// hidden from assistive tech and the wrapper says the value.
export function ProgressRing({ pct, size = 64, stroke = 7, tone = "green", label, children }: { pct: number; size?: number; stroke?: number; tone?: "green" | "warm"; label: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <span role="img" aria-label={label} className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} style={{ stroke: tone === "warm" ? "#f0dcc6" : "var(--rule, #eeeae0)" }} />
        {p > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${(c * p) / 100} ${c}`} style={{ stroke: "var(--brand-accent)" }} />}
      </svg>
      <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center font-bold text-ink">
        {children}
      </span>
    </span>
  );
}
