"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { FilterChip } from "@/components/ui/filter-chip";
import { isSolved, nextToTry } from "@/lib/practice/centre";
import { DIFFICULTIES, DIFFICULTY_LABEL, STATUS_LABEL } from "@/lib/problems/catalog";
import type { ProblemDifficulty, ProblemSummary } from "@/types/problems";

// The practice centre's problem list (T123): today's problem, then the next few to try, filtered
// by level. The full, searchable list lives on the problem set page.
const PROBLEMS = "/student/practice/problems";
const ROWS = 6;

type Level = ProblemDifficulty | "all";

export function PracticeProblemTable({ problems, dailyKey }: { problems: ProblemSummary[]; dailyKey?: string }) {
  const [level, setLevel] = useState<Level>("all");
  const inLevel = level === "all" ? problems : problems.filter((p) => p.difficulty === level);
  const daily = dailyKey ? inLevel.find((p) => p.key === dailyKey) : undefined;
  const rows = [...(daily ? [daily] : []), ...nextToTry(inLevel, dailyKey, daily ? ROWS - 1 : ROWS)];
  const levelName = level === "all" ? "" : `${DIFFICULTY_LABEL[level].toLowerCase()} `;

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Filter by difficulty" className="grid grid-cols-4 gap-1.5 sm:flex sm:gap-2">
        <FilterChip label="All" selected={level === "all"} onClick={() => setLevel("all")} />
        {DIFFICULTIES.map((d) => (
          <FilterChip key={d} label={DIFFICULTY_LABEL[d]} selected={level === d} onClick={() => setLevel(d)} />
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="border-t border-(--rule) py-4 text-[14px] text-ink-secondary">No open {levelName}problems left. Browse the full list to review the ones you&apos;ve solved.</p>
      ) : (
        <>
          {/* Phones: one stacked, tappable row per problem. */}
          <ul aria-label="Problems to try" className="flex flex-col md:hidden">
            {rows.map((p) => (
              <li key={p.key} className="border-t border-(--rule)">
                <Link href={`${PROBLEMS}/${p.key}`} className="flex min-h-11 flex-col gap-1 px-0.5 py-3 text-ink no-underline">
                  {p.key === dailyKey && <span className="eyebrow">Today&apos;s problem</span>}
                  <span className="line-clamp-2 text-[15px] font-semibold">
                    #{p.number} {p.prompt}
                  </span>
                  <span className="flex gap-2.5 text-[13px]">
                    <span className="text-ink-secondary">{p.difficulty ? DIFFICULTY_LABEL[p.difficulty] : "Unrated"}</span>
                    <Status status={p.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>

          <div className="overflow-x-auto max-md:hidden">
            <table className="w-full text-left text-[15px]">
              <caption className="sr-only">Problems to try{levelName ? `, ${levelName.trim()} only` : ""}</caption>
              <thead>
                <tr className="label-muted">
                  <th scope="col" className="w-24 border-b border-ink px-3 pb-2.5 font-medium">
                    No.
                  </th>
                  <th scope="col" className="border-b border-ink px-3 pb-2.5 font-medium">
                    Problem
                  </th>
                  <th scope="col" className="w-28 border-b border-ink px-3 pb-2.5 font-medium">
                    Level
                  </th>
                  <th scope="col" className="w-48 border-b border-ink px-3 pb-2.5 font-medium">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.key} className="row-hover-tint">
                    <td className="border-b border-(--rule) px-3 py-3 align-top text-ink-secondary tabular-nums">
                      #{p.number}
                      {p.key === dailyKey && <span className="eyebrow mt-1 block">Today</span>}
                    </td>
                    <td className="border-b border-(--rule) px-3 py-3">
                      <Link href={`${PROBLEMS}/${p.key}`} className="line-clamp-2 font-semibold text-ink no-underline hover:underline">
                        {p.prompt}
                      </Link>
                    </td>
                    <td className="border-b border-(--rule) px-3 py-3 text-ink">{p.difficulty ? DIFFICULTY_LABEL[p.difficulty] : "Unrated"}</td>
                    <td className="border-b border-(--rule) px-3 py-3">
                      <Status status={p.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

/** Solved / Tried / New, always in words (the check is extra, never the only signal). */
function Status({ status }: { status: ProblemSummary["status"] }) {
  if (isSolved(status) && status) {
    return (
      <span className="inline-flex items-center gap-1 font-semibold text-brand-accent">
        <Check aria-hidden="true" size={14} />
        {STATUS_LABEL[status]}
      </span>
    );
  }
  if (status === "tried") return <span className="font-semibold text-ink">{STATUS_LABEL.tried}</span>;
  return <span className="text-ink-secondary">New</span>;
}
