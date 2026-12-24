import Link from "next/link";
import { ArrowRight, Search } from "lucide-react";
import { ActivityGrid } from "@/components/problems/activity-grid";
import { DifficultyTag, ProblemStatusIcon } from "@/components/problems/problem-badges";
import { EmptyState } from "@/components/ui/empty-state";
import { ListPanel, ListRow } from "@/components/ui/list-panel";
import { BigStat, PageSection } from "@/components/ui/page-section";
import { acceptance, activityGrid, dailyProblem, DIFFICULTIES, DIFFICULTY_LABEL, filterProblems, streakFromDays, tagLabel, tagsIn, type ProblemFilters } from "@/lib/problems/catalog";
import type { ProblemStats, ProblemSummary } from "@/types/problems";

// The problem set list (T119), from data the page has already loaded. No data
// access here, so the same view renders any state: new student, active, filtered.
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
      className="filter-chip glass-thin inline-flex min-h-11 items-center rounded-pill px-3.5 text-[13px] font-medium whitespace-nowrap text-ink-secondary no-underline sm:min-h-0 sm:py-1.5"
    >
      {label}
    </Link>
  );
}

export function ProblemSetView({ problems, stats, statsError, filters, today }: { problems: ProblemSummary[]; stats?: ProblemStats; statsError?: string; filters: ProblemFilters; today: string }) {
  const daily = dailyProblem(problems, today);
  const shown = filterProblems(problems, filters);
  const tags = tagsIn(problems);
  const s = stats;
  const solved = s ? s.solved.easy + s.solved.medium + s.solved.hard : 0;
  const streak = s ? streakFromDays(s.days, today) : 0;
  const filtered = filters.difficulty !== "all" || filters.tag !== "all" || filters.status !== "all" || filters.q !== "";

  return (
    <div className="flex flex-col gap-6 pb-10">
      <Link href="/student/practice" className="-mb-3 self-start text-xs text-brand-accent hover:underline">
        ← Practice
      </Link>
      <PageSection
        headingLevel={1}
        eyebrow="Step 2 · Practise"
        title="Problem set"
        intro="Original OIR reasoning questions with worked solutions. Answer them in any order; your progress is saved."
        action={
          <Link href={`${BASE}/leaderboard`} className="inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-brand-accent no-underline hover:underline">
            Leaderboard <ArrowRight aria-hidden="true" size={15} />
          </Link>
        }
      >
        {s ? (
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-5">
            <BigStat value={`${solved} of ${problems.length}`} label="Solved" />
            {DIFFICULTIES.map((d) => (
              <BigStat key={d} value={`${s.solved[d]} / ${s.total[d]}`} label={DIFFICULTY_LABEL[d]} />
            ))}
            <BigStat value={`${streak} ${streak === 1 ? "day" : "days"}`} label="Problem streak" />
          </div>
        ) : (
          <p className="text-[14px] text-ink-secondary">{statsError ?? "We couldn't load your stats."}</p>
        )}
        {daily && (
          <Link href={`${BASE}/${daily.key}`} className="flex items-center justify-between gap-4 rounded-card border border-hairline bg-surface-base p-5 no-underline hover:bg-white">
            <span className="flex min-w-0 flex-col gap-1">
              <span className="eyebrow">Today&apos;s problem</span>
              <span className="line-clamp-2 text-[15px] font-semibold text-ink sm:line-clamp-1">
                {daily.number}. {daily.prompt}
              </span>
              <span className="flex flex-wrap items-center gap-3">
                <DifficultyTag difficulty={daily.difficulty} />
                {daily.status === "solved" || daily.status === "solved_after_solution" ? <span className="text-[13px] text-success-text">Solved</span> : null}
              </span>
            </span>
            <ArrowRight aria-hidden="true" size={18} className="shrink-0 text-ink-secondary" />
          </Link>
        )}
        <p className="text-[12px] text-ink-secondary">EliteCadet practice questions, written to the OIR format — not official SSB items.</p>
      </PageSection>

      <PageSection tone="grey" eyebrow="All problems" title="Choose a problem" intro="Filter by difficulty, topic or what you've done, or search the question text.">
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2" aria-label="Difficulty">
            <Chip href={hrefWith(filters, { difficulty: "all" })} label="All levels" active={filters.difficulty === "all"} />
            {DIFFICULTIES.map((d) => (
              <Chip key={d} href={hrefWith(filters, { difficulty: d })} label={DIFFICULTY_LABEL[d]} active={filters.difficulty === d} />
            ))}
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Status">
            <Chip href={hrefWith(filters, { status: "all" })} label="Any status" active={filters.status === "all"} />
            <Chip href={hrefWith(filters, { status: "todo" })} label="Not tried" active={filters.status === "todo"} />
            <Chip href={hrefWith(filters, { status: "tried" })} label="Tried" active={filters.status === "tried"} />
            <Chip href={hrefWith(filters, { status: "solved" })} label="Solved" active={filters.status === "solved"} />
          </div>
          <form method="get" action={BASE} className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {filters.difficulty !== "all" && <input type="hidden" name="difficulty" value={filters.difficulty} />}
            {filters.status !== "all" && <input type="hidden" name="status" value={filters.status} />}
            <label className="sr-only" htmlFor="problem-topic">
              Topic
            </label>
            <select id="problem-topic" name="tag" defaultValue={filters.tag} className="min-h-11 rounded-control border border-hairline bg-white px-3 text-[14px] text-ink">
              <option value="all">All topics</option>
              {tags.map((t) => (
                <option key={t} value={t}>
                  {tagLabel(t)}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="problem-search">
              Search questions
            </label>
            <div className="flex flex-1 items-center gap-2 rounded-control border border-hairline bg-white px-3">
              <Search aria-hidden="true" size={15} className="text-ink-secondary" />
              <input
                id="problem-search"
                name="q"
                type="search"
                defaultValue={filters.q}
                placeholder="Search questions or a number…"
                className="min-h-11 w-full bg-transparent text-[14px] text-ink outline-none"
              />
            </div>
            <button type="submit" className="min-h-11 rounded-button border border-hairline bg-white px-4 text-[14px] font-medium text-ink hover:bg-surface-base">
              Apply
            </button>
          </form>
          <p className="text-[13px] text-ink-secondary" aria-live="polite">
            Showing {shown.length} of {problems.length} problems.{" "}
            {filtered && (
              <Link href={BASE} className="text-brand-accent hover:underline">
                Clear filters
              </Link>
            )}
          </p>
        </div>

        {shown.length === 0 ? (
          <ListPanel>
            <EmptyState
              title={problems.length === 0 ? "No problems yet" : "No problems match these filters"}
              description={problems.length === 0 ? "Problems appear here once they're published." : "Try another level or topic, or clear the filters."}
              action={
                problems.length > 0 ? (
                  <Link href={BASE} className="text-[13px] text-brand-accent hover:underline">
                    Clear filters
                  </Link>
                ) : undefined
              }
            />
          </ListPanel>
        ) : (
          <ListPanel>
            {shown.map((p) => {
              const acc = acceptance(p);
              return (
                <ListRow key={p.key} href={`${BASE}/${p.key}`} className="gap-4">
                  <span className="flex min-w-0 items-center gap-3">
                    <ProblemStatusIcon status={p.status} />
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <span className="line-clamp-2 text-[15px] font-medium text-ink sm:line-clamp-1">
                        {p.number}. {p.prompt}
                      </span>
                      <span className="truncate text-[12px] text-ink-secondary">{p.tags.map(tagLabel).join(" · ")}</span>
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-4">
                    <span className="hidden w-24 text-right text-[13px] text-ink-secondary sm:inline">{acc === null ? "—" : `${acc}% solved`}</span>
                    <span className="w-16 text-right">
                      <DifficultyTag difficulty={p.difficulty} />
                    </span>
                  </span>
                </ListRow>
              );
            })}
          </ListPanel>
        )}
        <p className="text-[12px] text-ink-secondary">&ldquo;% solved&rdquo; is the share of students who tried a problem and solved it without the solution. It shows once 5 students have tried.</p>
      </PageSection>

      <PageSection eyebrow="Your activity" title="Last 12 weeks" intro="Each square is a day. Darker means more answers.">
        {s ? <ActivityGrid days={activityGrid(s.days, today)} /> : <p className="text-[14px] text-ink-secondary">We couldn&apos;t load your activity.</p>}
      </PageSection>
    </div>
  );
}
