// A donut of parts of a whole (problems solved by level). The words next to it carry the numbers.
export function DonutChart({ parts, size = 132, stroke = 16, label, children }: { parts: { value: number; color: string }[]; size?: number; stroke?: number; label: string; children?: React.ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((sum, q) => sum + q.value, 0));
  return (
    <span role="img" aria-label={label} className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true" style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} style={{ stroke: "var(--rule, #eeeae0)" }} />
        {parts.map((p, i) => {
          const arc = c * Math.max(0, Math.min(1, p.value));
          return arc > 0 ? <circle key={i} cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} strokeDasharray={`${arc} ${c}`} strokeDashoffset={-starts[i] * c} style={{ stroke: p.color }} /> : null;
        })}
      </svg>
      <span aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </span>
    </span>
  );
}
