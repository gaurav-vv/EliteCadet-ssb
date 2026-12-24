"use client";

import { useState } from "react";
import { ScoreTrendChart } from "@/components/progress/score-trend-chart-lazy";
import { Button } from "@/components/ui/button";
import type { ScorePoint } from "@/types/progress";

export interface TrendRow {
  id: string;
  title: string;
  when: string;
  score: string;
}

// The reviewed-score trend as a chart, or the same points as a table (the
// accessible view), one button switching between them (T123).
export function ScoreTrendPanel({ points, rows }: { points: ScorePoint[]; rows: TrendRow[] }) {
  const [table, setTable] = useState(false);
  return (
    <section aria-labelledby="trend-heading" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">Score trend · Mentor-reviewed</p>
          <h2 id="trend-heading" className="text-[20px] font-bold text-ink sm:text-[24px]">
            Your reviewed scores over time
          </h2>
          <p className="text-[14px] text-ink-secondary sm:text-[15px]">Each point is one assessment your mentor reviewed.</p>
        </div>
        <Button type="button" size="primary" variant="outline" className="w-fit border-ink text-ink" aria-expanded={table} aria-controls="trend-table" onClick={() => setTable((t) => !t)}>
          {table ? "View as chart" : "View as table"}
        </Button>
      </div>
      {table ? (
        <table id="trend-table" aria-label="Reviewed scores" className="w-full text-left text-[15px]">
          <thead>
            <tr className="label-muted border-b border-ink">
              <th scope="col" className="py-2 pr-3 font-medium">
                Assessment
              </th>
              <th scope="col" className="hidden py-2 pr-3 font-medium sm:table-cell">
                Reviewed
              </th>
              <th scope="col" className="py-2 text-right font-medium">
                Score
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-(--rule)">
                <td className="py-3 pr-3 text-ink">
                  {r.title}
                  <span className="block text-[13px] text-ink-secondary sm:hidden">{r.when}</span>
                </td>
                <td className="hidden py-3 pr-3 text-ink-secondary sm:table-cell">{r.when}</td>
                <td className="py-3 text-right font-semibold text-ink sm:font-normal">{r.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <ScoreTrendChart points={points} />
      )}
    </section>
  );
}
