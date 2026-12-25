import type { ReadinessState } from "@/types/readiness";

// Readiness by area as a radar: how far out each point sits is the area's state, never a score
// (AGENTS.md §2: no fabricated metrics). "Not enough evidence" sits at the centre as a hollow dot.
// The state is also written beside every area on the page, so colour and position are never alone.
export const STATE_LEVEL: Record<ReadinessState, number> = {
  not_enough_evidence: 0,
  needs_attention: 1,
  developing: 2,
  improving: 3,
  strong: 4,
};
const STATE_COLOUR: Record<ReadinessState, string> = {
  strong: "#167a35",
  improving: "#1b4d2e",
  developing: "#4a5a70",
  needs_attention: "#8f5600",
  not_enough_evidence: "#9aa5b4",
};

/** `compact` draws a small square radar with no area names, for a card that names them elsewhere. */
export function RadarChart({
  dims,
  compact = false,
}: {
  dims: { name: string; state: ReadinessState }[];
  compact?: boolean;
}) {
  const n = dims.length;
  if (n < 3) return null;
  const W = compact ? 240 : 460;
  const H = compact ? 240 : 340;
  const cx = W / 2;
  const cy = H / 2;
  const R = compact ? 100 : 108;
  const angle = (i: number) => -Math.PI / 2 + (2 * Math.PI * i) / n;
  const at = (i: number, level: number) =>
    [
      cx + ((R * level) / 4) * Math.cos(angle(i)),
      cy + ((R * level) / 4) * Math.sin(angle(i)),
    ] as const;
  const ring = (level: number) =>
    dims.map((_, i) => at(i, level).join(",")).join(" ");
  const shape = dims
    .map((d, i) => at(i, STATE_LEVEL[d.state]).join(","))
    .join(" ");
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={
        compact ? "h-auto w-full max-w-[240px]" : "h-auto w-full max-w-[520px]"
      }
      role="img"
      aria-label={`Readiness by area: ${dims.map((d) => `${d.name}, ${d.state.replace(/_/g, " ")}`).join("; ")}`}
    >
      {[1, 2, 3, 4].map((l) => (
        <polygon
          key={l}
          points={ring(l)}
          fill="none"
          style={{ stroke: "var(--hairline)" }}
          strokeWidth={1}
        />
      ))}
      {dims.map((_, i) => (
        <line
          key={i}
          x1={cx}
          y1={cy}
          x2={at(i, 4)[0]}
          y2={at(i, 4)[1]}
          style={{ stroke: "var(--rule, #eeeae0)" }}
        />
      ))}
      <polygon
        points={shape}
        style={{
          fill: "var(--brand-accent)",
          fillOpacity: 0.14,
          stroke: "var(--brand-accent)",
        }}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      {dims.map((d, i) => {
        const [x, y] = at(i, STATE_LEVEL[d.state]);
        const empty = d.state === "not_enough_evidence";
        const lx = cx + (R + 26) * Math.cos(angle(i));
        const ly = cy + (R + 26) * Math.sin(angle(i));
        const cos = Math.cos(angle(i));
        return (
          <g key={d.name}>
            <circle
              cx={x}
              cy={y}
              r={6}
              strokeWidth={2.5}
              style={{
                fill: empty ? "#fff" : STATE_COLOUR[d.state],
                stroke: STATE_COLOUR[d.state],
              }}
            />
            {!compact && (
              <text
                x={lx}
                y={ly + 5}
                textAnchor={
                  Math.abs(cos) < 0.3 ? "middle" : cos > 0 ? "start" : "end"
                }
                fontSize={15}
                fontWeight={600}
                style={{ fill: "var(--ink)" }}
              >
                {d.name}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
