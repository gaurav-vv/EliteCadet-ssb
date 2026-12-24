import Link from "next/link";
import { ArrowRight, Search, SearchX } from "lucide-react";
import { ActivityGrid } from "@/components/problems/activity-grid";
import { DifficultyPips, ProblemStatusLabel } from "@/components/problems/problem-badges";
import { EmptyState } from "@/components/ui/empty-state";
import { acceptance, activityGrid, dailyProblem, DIFFICULTIES, DIFFICULTY_LABEL, filterProblems, streakFromDays, tagLabel, tagsIn, type ProblemFilters } from "@/lib/problems/catalog";
import type { ProblemStats, ProblemSummary } from "@/types/problems";
import "@/styles/t123-practice.css";

// The problem set list (T119, Field Manual T123), from data the page has already
// loaded. No data access here, so the same view renders any state: new
// student, active, filtered.
const BASE = "/student/practice/problems";

function hrefWith(f: ProblemFilters, patch: Partial<ProblemFilters>): string {
  const next = { ...f, ...patch };
  const qs = new URLSearchParams();
  if (next.difficulty !== "all") qs.set("difficulty", next.difficulty);
  if (next.tag !== "all") qs.set("tag", next.tag);
  if (next.status !== "all") qs.set("status", next.status);
  if (next.q) qs.set("q", next.q);
  const s = qs.toString();
  return s ? `${BASE}?${s}` : BASE;
}

function Chip({ href, label, active }: { href: string; label: string; active: boolean }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      data-active={active}
      className="fm-filter inline-flex min-h-11 items-center rounded-button border border-hairline bg-white px-3.5 text-[14px] whitespace-nowrap text-ink no-underline hover:border-ink-secondary"
    >
      {label}
    </Link>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col gap-1.5 border-t border-ink pt-3">
      <span className="font-[family-name:var(--font-serif)] text-[26px] leading-tight font-bold text-ink">{value}</span>
      <span className="text-[14px] text-ink-secondary">{label}</span>
    </div>
  );
}

const LEADERBOARD_CLASS = "inline-flex min-h-11 items-center gap-2 rounded-button border border-brand-accent px-4 text-[15px] font-semibold text-brand-accent no-underline hover:bg-(--tint-selected)";

export function ProblemSetView({ problems, stats, statsError, filters, today }: { problems: ProblemSummary[]; stats?: ProblemStats; statsError?: string; filters: ProblemFilters; today: string }) {
  const daily = dailyProblem(problems, today);
  const shown = filterProblems(problems, filters);
  const tags = tagsIn(problems);
  const s = stats;
  const solved = s ? s.solved.easy + s.solved.medium + s.solved.hard : 0;
  const streak = s ? streakFromDays(s.days, today) : 0;
  const streakText = `${streak} ${streak === 1 ? "day" : "days"}`;
  const filtered = filters.difficulty !== "all" || filters.tag !== "all" || filters.status !== "all" || filters.q !== "";
  const dailySolved = daily?.status === "solved" || daily?.status === "solved_after_solution";

  return (
    <div className="flex flex-col gap-6 pb-10 sm:gap-7">
      <div className="flex items-center justify-between gap-3">
        <Link href="/student/practice" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent no-underline hover:underline">
          ← Practice centre
        </Link>
        <Link href={`${BASE}/leaderboard`} className={`${LEADERBOARD_CLASS} sm:hidden`}>
          Leaderboard <ArrowRight aria-hidden="true" size={15} />
        </Link>
      </div>
      <div className="flex items-end justify-between gap-6">
        <div className="flex max-w-3xl flex-col gap-2.5">
          <p className="eyebrow">Step 2 · Practise</p>
          <h1 className="text-[27px] leading-tight font-bold text-ink sm:text-[40px]">Problem set</h1>
          <p className="text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">Original OIR reasoning questions with worked solutions. Answer in any order; progress is saved.</p>
        </div>
        <Link href={`${BASE}/leaderboard`} className={`${LEADERBOARD_CLASS} hidden shrink-0 sm:inline-flex`}>
          Leaderboard <ArrowRight aria-hidden="true" size={15} />
        </Link>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-3 lg:gap-6">
        {daily && (
          <section aria-labelledby="daily-problem" className="do-first flex flex-col gap-2.5 rounded-panel px-4 py-5 sm:p-7 lg:col-start-3 lg:row-start-1">
            <p className="eyebrow" data-tone="warm">Today&apos;s problem · {daily.difficulty ? DIFFICULTY_LABEL[daily.difficulty] : "Unrated"}</p>
            <h2 id="daily-problem" className="line-clamp-4 text-[17px] leading-normal font-bold text-ink">
              {daily.number}. {daily.prompt}
            </h2>
            {dailySolved && <ProblemStatusLabel status={daily.status} />}
            <Link
              href={`${BASE}/${daily.key}`}
              className="mt-1.5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-button bg-brand-accent px-6 text-[16px] font-semibold text-brand-accent-fg no-underline hover:opacity-90 sm:w-fit"
            >
              {dailySolved ? "Open it" : "Solve it"}
              <ArrowRight aria-hidden="true" size={16} />
            </Link>
          </section>
        )}

        <section aria-labelledby="problem-stats" className={`flex flex-col gap-4 rounded-panel border border-hairline bg-white p-4 sm:p-7 lg:col-start-1 lg:row-start-1 ${daily ? "lg:col-span-2" : "lg:col-span-3"}`}>
          <h2 id="problem-stats" className="label-muted">
            Your progress
          </h2>
          {s ? (
            <>
              <div className="hidden grid-cols-5 gap-5 sm:grid">
                <Stat value={String(solved)} label={`of ${problems.length} solved`} />
                {DIFFICULTIES.map((d) => (
                  <Stat key={d} value={`${s.solved[d]} / ${s.total[d]}`} label={DIFFICULTY_LABEL[d]} />
                ))}
                <Stat value={streakText} label="Problem streak" />
              </div>
              <div className="grid grid-cols-2 sm:hidden">
                <div className="flex flex-col gap-1 border-r border-b border-(--rule) py-3 pr-3">
                  <span className="font-[family-name:var(--font-serif)] text-[22px] font-bold text-ink">
                    {solved} of {problems.length}
                  </span>
                  <span className="text-[13px] text-ink-secondary">Solved</span>
                </div>
                <div className="flex flex-col gap-1 border-b border-(--rule) py-3 pl-4">
                  <span className="font-[family-name:var(--font-serif)] text-[22px] font-bold text-ink">{streakText}</span>
                  <span className="text-[13px] text-ink-secondary">Problem streak</span>
                </div>
                <p className="col-span-2 flex justify-between gap-2 pt-3 text-[14px] text-ink">
                  {DIFFICULTIES.map((d) => (
                    <span key={d}>
                      {DIFFICULTY_LABEL[d]}{" "}
                      <span className="font-semibold">
                        {s.solved[d]}/{s.total[d]}
                      </span>
                    </span>
                  ))}
                </p>
              </div>
            </>
          ) : (
            <p className="text-[14px] text-ink-secondary">{statsError ?? "We couldn't load your stats."}</p>
          )}
        </section>
      </div>

      <section aria-labelledby="all-problems" className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">All problems</p>
          <h2 id="all-problems" className="text-[21px] font-bold text-ink sm:text-[24px]">
            Choose a problem
          </h2>
          <p className="text-[15px] text-ink-secondary">Filter by level, topic or what you have done, or search the question text.</p>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-x-7 gap-y-3">
            <div role="group" aria-label="Level" className="flex flex-wrap gap-2">
              <Chip href={hrefWith(filters, { difficulty: "all" })} label="All levels" active={filters.difficulty === "all"} />
              {DIFFICULTIES.map((d) => (
                <Chip key={d} href={hrefWith(filters, { difficulty: d })} label={DIFFICULTY_LABEL[d]} active={filters.difficulty === d} />
              ))}
            </div>
            <div role="group" aria-label="Status" className="flex flex-wrap gap-2">
              <Chip href={hrefWith(filters, { status: "all" })} label="Any status" active={filters.status === "all"} />
              <Chip href={hrefWith(filters, { status: "todo" })} label="Not tried" active={filters.status === "todo"} />
              <Chip href={hrefWith(filters, { status: "tried" })} label="Tried" active={filters.status === "tried"} />
              <Chip href={hrefWith(filters, { status: "solved" })} label="Solved" active={filters.status === "solved"} />
            </div>
          </div>
          <form method="get" action={BASE} className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {filters.difficulty !== "all" && <input type="hidden" name="difficulty" value={filters.difficulty} />}
            {filters.status !== "all" && <input type="hidden" name="status" value={filters.status} />}
            <label className="sr-only" htmlFor="problem-topic">
              Topic
            </label>
            <select id="problem-topic" name="tag" defaultValue={filters.tag} className="min-h-11 rounded-control border border-hairline bg-white px-3 text-[15px] text-ink">
              <option value="all">All topics</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  {tagLabel(t)}
                </option>
              ))}
            </select>
            <div className="flex flex-1 gap-2">
              <label className="sr-only" htmlFor="problem-search">
                Search questions
              </label>
              <div className="flex min-w-0 flex-1 items-center gap-2 rounded-control border border-hairline bg-white px-3">
                <Search aria-hidden="true" size={15} className="shrink-0 text-ink-secondary" />
                <input
                  id="problem-search"
                  name="q"
                  type="search"
                  defaultValue={filters.q}
                  placeholder="Search questions or a number"
                  className="min-h-11 w-full min-w-0 bg-transparent text-[15px] text-ink outline-none"
                />
              </div>
              <button type="submit" className="min-h-11 shrink-0 rounded-button border border-ink bg-white px-4 text-[15px] font-semibold text-ink hover:bg-surface-base">
                Apply
              </button>
            </div>
          </form>
          <p className="text-[14px] text-ink-secondary" aria-live="polite">
            Showing {shown.length} of {problems.length} problems.{" "}
            {filtered && (
              <Link href={BASE} className="font-semibold text-brand-accent underline">
                Clear filters
              </Link>
            )}
          </p>
        </div>

        {shown.length === 0 ? (
          <div className="rounded-card border border-hairline">
            <EmptyState
              icon={<SearchX aria-hidden="true" size={22} />}
              title={problems.length === 0 ? "No problems yet" : "No problems match these filters"}
              description={problems.length === 0 ? "Problems appear here once they're published." : "Try another level or topic, or clear the filters."}
              action={
                problems.length > 0 ? (
                  <Link href={BASE} className="text-[14px] font-semibold text-brand-accent hover:underline">
                    Clear filters
                  </Link>
                ) : undefined
              }
            />
          </div>
        ) : (
          <div>
            <div aria-hidden="true" className="hidden grid-cols-[170px_minmax(0,1fr)_120px_110px] gap-4 border-b border-ink px-3 pb-2.5 font-[family-name:var(--font-label)] text-[11px] tracking-[0.12em] text-ink-secondary uppercase sm:grid">
              <span>Status</span>
              <span>Problem</span>
              <span>Solved by</span>
              <span>Level</span>
            </div>
            <ul aria-label="Problems" className="flex flex-col border-t border-ink sm:border-t-0">
              {shown.map((p) => {
                const acc = acceptance(p);
                const accText = acc === null ? "Not enough yet" : `${acc}%`;
                return (
                  <li key={p.key} className="border-b border-(--rule)">
                    <Link
                      href={`${BASE}/${p.key}`}
                      className="group flex flex-col gap-1.5 px-0.5 py-3.5 text-ink no-underline hover:bg-surface-base sm:grid sm:min-h-16 sm:grid-cols-[170px_minmax(0,1fr)_120px_110px] sm:items-center sm:gap-4 sm:px-3 sm:py-2.5"
                    >
                      <ProblemStatusLabel status={p.status} className="text-[13px] sm:text-[14px]" />
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-[15px] leading-snug font-semibold text-ink group-hover:underline sm:truncate">
                          {p.number}. {p.prompt}
                        </span>
                        <span className="hidden truncate text-[13px] text-ink-secondary sm:block">{p.tags.map(tagLabel).join(" · ")}</span>
                        <span className="text-[13px] text-ink-secondary sm:hidden">
                          {p.tags.length > 0 && `${p.tags.map(tagLabel).join(" · ")} · `}
                          <DifficultyPips difficulty={p.difficulty} /> · Solved by {accText}
                        </span>
                      </span>
                      <span className="hidden text-[14px] text-ink-secondary sm:block">{accText}</span>
                      <span className="hidden text-[14px] sm:block">
                        <DifficultyPips difficulty={p.difficulty} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <p className="text-[13px] leading-normal text-ink-secondary">
          &ldquo;Solved by&rdquo; is the share of students who tried a problem and solved it without the solution. It shows once 5 students have tried. These are EliteCadet practice questions in the OIR format, not official SSB items.
        </p>
      </section>

      <section aria-labelledby="problem-activity" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8">
        <div className="flex flex-col gap-1.5">
          <p className="label-muted">Your activity</p>
          <h2 id="problem-activity" className="text-[21px] font-bold text-ink sm:text-[24px]">
            Last 12 weeks
          </h2>
        </div>
        {s ? <ActivityGrid days={activityGrid(s.days, today)} /> : <p className="text-[14px] text-ink-secondary">We couldn&apos;t load your activity.</p>}
      </section>
    </div>
  );
}
