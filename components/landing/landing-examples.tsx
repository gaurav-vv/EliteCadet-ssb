import { Check } from "lucide-react";
import { ProgressRing } from "@/components/charts/progress-ring";

// Example views for the public landing page. They show what the product looks like and are labelled
// "Example" on the page: nothing here is a real student, score or statistic (AGENTS.md §2.5, §8).
// The day names are the five SSB days, the product's fixed structure rather than data.

export const SSB_DAYS = [
  { n: 1, name: "Reporting & Screening", pct: 100 },
  { n: 2, name: "Psychology", pct: 70 },
  { n: 3, name: "GTO Tasks I", pct: 35 },
  { n: 4, name: "GTO Tasks II & Interview", pct: 0 },
  { n: 5, name: "Conference", pct: 0 },
] as const;

export function ExampleLabel({ children }: { children: React.ReactNode }) {
  return <p className="label-muted mt-3 text-[10px]">{children}</p>;
}

function DayRing({ n, pct, size, label }: { n: number; pct: number; size: number; label: string }) {
  if (pct >= 100) {
    return (
      <span
        role="img"
        aria-label={label}
        className="inline-flex items-center justify-center rounded-full bg-[var(--brand-accent)] text-white"
        style={{ width: size, height: size }}
      >
        <Check aria-hidden="true" className="size-1/2" strokeWidth={2.5} />
      </span>
    );
  }
  return (
    <ProgressRing pct={pct} size={size} stroke={Math.max(5, Math.round(size / 9))} label={label}>
      <span style={{ fontSize: Math.round(size / 3) }}>{n}</span>
    </ProgressRing>
  );
}

export function DayRings({ size = 46, compact = false }: { size?: number; compact?: boolean }) {
  return (
    <ol className="flex gap-1.5 sm:gap-2">
      {SSB_DAYS.map(({ n, name, pct }) => (
        <li key={n} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <DayRing n={n} pct={pct} size={size} label={`Day ${n}, ${name}: ${pct >= 100 ? "complete" : pct > 0 ? "in progress" : "not started"}`} />
          <span className="label-muted text-[10px]">Day {n}</span>
          <span className={`${compact ? "text-[11px] break-words" : "text-[0.8125rem] sm:text-sm"} font-semibold leading-snug text-[var(--ink)]`}>{name}</span>
        </li>
      ))}
    </ol>
  );
}

// The Home screen in miniature: the one next step, the countdown, the streak and the five days.
export function HeroPreview() {
  return (
    <div className="flex flex-col gap-3.5">
      <div className="do-first flex items-center gap-4 p-4 sm:p-5">
        <ProgressRing pct={40} size={72} stroke={9} tone="warm" label="12 of 30 questions answered">
          <span className="text-base">12</span>
        </ProgressRing>
        <div className="flex min-w-0 flex-col items-start gap-1.5">
          <p className="label-warm">1 · Do this first</p>
          <p className="font-serif text-lg font-bold leading-snug text-[var(--ink)] sm:text-xl">Continue Day 2: Word Association</p>
          <span className="site-btn site-btn-primary site-btn-sm mt-1 w-fit" aria-hidden="true">
            Continue at question 13
          </span>
        </div>
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="rounded-[var(--radius-card)] border border-[var(--hairline)] border-l-4 border-l-[var(--ink)] bg-white p-4">
          <p className="label-muted text-[10px]">Your SSB</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-4xl font-bold leading-none text-[var(--ink)]">43</span>
            <span className="text-sm text-[var(--ink-secondary)]">days to go</span>
          </p>
          <div aria-hidden="true" className="mt-3 flex gap-1">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className={`h-2 flex-1 rounded-sm ${i === 0 ? "bg-[var(--ink)]" : "bg-[var(--rule)]"}`} />
            ))}
          </div>
        </div>
        <div className="rounded-[var(--radius-card)] border border-[var(--hairline)] bg-white p-4">
          <div className="flex items-baseline justify-between">
            <p className="label-muted text-[10px]">Practice streak</p>
            <p className="font-serif text-xl font-bold text-[var(--ink)]">6 days</p>
          </div>
          <div aria-hidden="true" className="mt-4 flex justify-between">
            {Array.from({ length: 7 }, (_, i) => (
              <span key={i} className={`flex size-5 items-center justify-center rounded-full border-2 border-[var(--brand-accent)] ${i === 0 ? "bg-white" : "bg-[var(--brand-accent)] text-white"}`}>
                {i > 0 && <Check className="size-3" strokeWidth={3} />}
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className="rounded-[var(--radius-card)] border border-[var(--hairline)] bg-white p-4 sm:p-5">
        <p className="label-muted text-[10px]">The five SSB days</p>
        <div className="mt-3.5">
          <DayRings size={40} compact />
        </div>
      </div>
      <ExampleLabel>Example view · not real student data</ExampleLabel>
    </div>
  );
}

const panelShell = "flex min-h-[260px] items-center justify-center rounded-[var(--radius-panel)] bg-[var(--surface-base)] p-5";
const miniCard = "w-full rounded-[var(--radius-card)] border border-[var(--hairline)] bg-white p-4";

export function ExamplePractise() {
  return (
    <div className={panelShell}>
      <div className={`${miniCard} flex flex-col gap-3`}>
        <div className="flex items-center justify-between gap-2">
          <p className="label-muted text-[10px]">Word association · 12 of 30</p>
          <span className="rounded-full bg-[var(--accent-warm-bg)] px-2.5 py-0.5 text-xs font-bold text-[var(--accent-warm-text)]">0:12</span>
        </div>
        <div aria-hidden="true" className="h-1.5 rounded-full bg-[var(--rule)]">
          <div className="h-full w-2/5 rounded-full bg-[var(--brand-accent)]" />
        </div>
        <p className="py-1.5 text-center font-serif text-2xl font-bold tracking-wider text-[var(--ink)]">COURAGE</p>
        <p className="rounded-md border border-[var(--hairline)] px-3 py-2 text-[0.8125rem] text-[var(--ink-secondary)]">Type the first thought that comes to mind</p>
        <div className="flex items-center justify-between">
          <span className="text-xs text-[var(--ink-secondary)]">Saved as you go</span>
          <span className="site-btn site-btn-primary min-h-8 px-3.5 text-xs" aria-hidden="true">Next</span>
        </div>
      </div>
    </div>
  );
}

export function ExampleFeedback() {
  const rows = [
    { dot: "bg-[#167a35]", label: "What worked", text: "Clear, structured opening" },
    { dot: "bg-[var(--accent-warm-text)]", label: "To improve", text: "Add a real example" },
    { dot: "bg-[var(--ink-secondary)]", label: "Practise next", text: "A 90-second answer" },
  ];
  return (
    <div className={panelShell}>
      <div className={`${miniCard} flex flex-col gap-2.5`}>
        <div className="flex items-center justify-between gap-2">
          <p className="text-[0.8125rem] font-bold text-[var(--ink)]">Feedback on your answer</p>
          <span className="label-muted rounded-full border border-[var(--hairline)] px-2 py-0.5 text-[9px]">AI-assisted</span>
        </div>
        {rows.map((r) => (
          <div key={r.label} className="flex items-start gap-2.5 border-t border-[var(--rule)] pt-2.5">
            <span aria-hidden="true" className={`mt-1.5 size-2 shrink-0 rounded-full ${r.dot}`} />
            <div>
              <p className="label-muted text-[9.5px]">{r.label}</p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">{r.text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

const GRID = ["#eeeae0", "#c4d8cb", "#79a58b", "#1b4d2e", "#c4d8cb", "#eeeae0", "#79a58b", "#eeeae0", "#1b4d2e", "#c4d8cb", "#eeeae0", "#eeeae0", "#79a58b", "#1b4d2e", "#c4d8cb", "#79a58b", "#1b4d2e", "#eeeae0", "#c4d8cb", "#79a58b", "#1b4d2e"];

export function ExampleProgress() {
  return (
    <div className={panelShell}>
      <div className={`${miniCard} flex flex-col gap-3`}>
        <div className="flex items-baseline justify-between">
          <p className="label-muted text-[10px]">Practice streak</p>
          <p className="font-serif text-xl font-bold text-[var(--ink)]">6 days</p>
        </div>
        <div aria-hidden="true" className="flex justify-between">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className={`flex size-5 items-center justify-center rounded-full border-2 border-[var(--brand-accent)] ${i === 0 ? "bg-white" : "bg-[var(--brand-accent)] text-white"}`}>
              {i > 0 && <Check className="size-3" strokeWidth={3} />}
            </span>
          ))}
        </div>
        <div className="border-t border-[var(--rule)] pt-3">
          <p className="label-muted text-[10px]">Last 3 weeks</p>
          <div aria-hidden="true" className="mt-2 grid grid-cols-7 gap-1">
            {GRID.map((c, i) => (
              <span key={i} className="aspect-square rounded" style={{ background: c }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
