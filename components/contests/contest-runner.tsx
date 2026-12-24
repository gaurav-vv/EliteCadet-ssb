"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlarmClock, ArrowLeft, ArrowRight, ChevronDown, ChevronLeft, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { answerContestAction, finishContestAction } from "@/lib/actions/contests";
import { safeAction } from "@/lib/utils/safe-action";
import { clock, secondsLeft } from "@/lib/contests/format";
import type { ContestSheet } from "@/types/contests";
import { cn } from "cn";
import "@/styles/t123-home.css";

// The weekly contest attempt (T121): one question at a time, a question map, answers saved as
// they're chosen, and a timer. The server owns the deadline (0047); the timer here only shows it,
// corrected for any difference between this device's clock and the server's.
//
// Saving (audit item 6): each question keeps its own request number, status and error. Only the
// latest request for a question may change what it shows, so a slow failed save can never undo a
// newer pick. A pick that fails on a bad connection stays selected as "Not saved yet", is retried
// automatically, and can be retried by hand. Screen readers hear "Answer saved", "Couldn't save"
// and the 5-minute, 1-minute and time's-up warnings through one polite live region (item 8).

const BASE = "/student/practice/contests";
const RETRY_DELAYS_MS = [2000, 5000];
const TIME_UP_PAUSE_MS = 1200;

type SaveState = "saving" | "saved" | "failed";

const without = <T,>(rec: Record<string, T>, key: string): Record<string, T> => {
  const next = { ...rec };
  delete next[key];
  return next;
};

export function ContestRunner({ sheet, serverNowMs }: { sheet: ContestSheet; serverNowMs: number }) {
  const router = useRouter();
  const { contest, questions } = sheet;
  const deadline = contest.entry?.deadline ?? contest.endsAt;
  const [skew] = useState(() => serverNowMs - Date.now());
  const [left, setLeft] = useState(() => secondsLeft(deadline, serverNowMs));
  const [index, setIndex] = useState(() => Math.max(0, questions.findIndex((q) => !q.selected)));
  const [picked, setPicked] = useState<Record<string, string>>(() => Object.fromEntries(questions.flatMap((q) => (q.selected ? [[q.key, q.selected]] : []))));
  const [saveState, setSaveState] = useState<Record<string, SaveState>>({});
  const [saveError, setSaveError] = useState<Record<string, string>>({});
  const [finishError, setFinishError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [announcement, setAnnouncement] = useState({ id: 0, text: "" });
  const [jump, setJump] = useState(0);
  const [mapOpen, setMapOpen] = useState(true);

  const finished = useRef(false);
  /** The option the server last confirmed for each question. */
  const saved = useRef<Record<string, string>>({ ...picked });
  /** The newest request number per question; older replies are ignored. */
  const latest = useRef<Record<string, number>>({});
  const seq = useRef(0);
  const retryTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const timeUpTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const opener = useRef<"row" | "early">("row");
  const restoreFocus = useRef(false);
  const questionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);
  const finishRowRef = useRef<HTMLButtonElement>(null);
  const finishEarlyRef = useRef<HTMLButtonElement>(null);

  const q = questions[index];
  const answered = Object.keys(picked).length;
  const total = questions.length;
  const lowTime = left > 0 && left <= 300;
  const unsaved = Object.values(saveState).filter((s) => s !== "saved").length;

  const announce = (text: string) => setAnnouncement((a) => ({ id: a.id + 1, text }));

  async function finish() {
    if (finished.current) return;
    finished.current = true;
    setFinishing(true);
    setFinishError(null);
    const r = await safeAction(finishContestAction(contest.id));
    if (!r.ok) {
      // Past the deadline the server has already scored the attempt, so go to the results.
      if (secondsLeft(deadline, Date.now() + skew) === 0) {
        setFinishError("Time's up. Your answers so far are saved and scored. Opening your results…");
        router.push(BASE);
        router.refresh();
        return;
      }
      finished.current = false;
      setFinishing(false);
      const message = r.error?.message ?? "We couldn't finish the contest. Please try again.";
      setFinishError(message);
      announce(message);
      return;
    }
    router.push(BASE);
    router.refresh();
  }

  useEffect(() => {
    let prev = secondsLeft(deadline, Date.now() + skew);
    const t = setInterval(() => {
      const s = secondsLeft(deadline, Date.now() + skew);
      setLeft(s);
      if (prev > 300 && s <= 300 && s > 60) announce("5 minutes left.");
      else if (prev > 60 && s <= 60 && s > 0) announce("1 minute left.");
      prev = s;
      if (s === 0) {
        clearInterval(t);
        announce("Time's up. Finishing your contest now.");
        // A moment for "Time's up" to be heard before the page changes.
        timeUpTimer.current = setTimeout(() => void finish(), TIME_UP_PAUSE_MS);
      }
    }, 1000);
    return () => {
      clearInterval(t);
      clearTimeout(timeUpTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer for the attempt's deadline
  }, [deadline, skew]);

  useEffect(() => {
    const timers = retryTimers.current;
    return () => Object.values(timers).forEach(clearTimeout);
  }, []);

  // After Next, Previous or a map tap (not on first load): bring the question into view below
  // the sticky header and timer, and move focus to it.
  useEffect(() => {
    if (jump === 0) return;
    questionRef.current?.scrollIntoView({ block: "start" });
    headingRef.current?.focus({ preventScroll: true });
  }, [jump]);

  // The finish confirmation: focus "Yes, finish" when it opens; give focus back when it closes.
  useEffect(() => {
    if (confirming) {
      yesRef.current?.scrollIntoView({ block: "center" });
      yesRef.current?.focus({ preventScroll: true });
    } else if (restoreFocus.current) {
      restoreFocus.current = false;
      (opener.current === "early" ? finishEarlyRef : finishRowRef).current?.focus();
    }
  }, [confirming]);

  function go(i: number) {
    setIndex(i);
    setJump((j) => j + 1);
  }

  function openConfirm(from: "row" | "early") {
    opener.current = from;
    setFinishError(null);
    setConfirming(true);
  }

  function closeConfirm() {
    restoreFocus.current = true;
    setConfirming(false);
  }

  async function save(key: string, optionId: string, attempt: number) {
    const n = ++seq.current;
    latest.current[key] = n;
    clearTimeout(retryTimers.current[key]);
    setSaveState((s) => ({ ...s, [key]: "saving" }));
    const r = await safeAction(answerContestAction(contest.id, key, optionId));
    if (latest.current[key] !== n) return; // a newer pick for this question owns what it shows
    if (r.ok) {
      saved.current[key] = optionId;
      setSaveState((s) => ({ ...s, [key]: "saved" }));
      setSaveError((e) => without(e, key));
      announce("Answer saved.");
      return;
    }
    const message = r.error?.message ?? "We couldn't save that answer. Please tap it again.";
    if (message.startsWith("Time's up")) {
      setSaveError((e) => ({ ...e, [key]: message }));
      announce(message);
      void finish();
      return;
    }
    const code = r.error?.code;
    if (code !== "network" && code !== "server_error") {
      // The server refused this pick: show the answer it really holds.
      const before = saved.current[key];
      setPicked((p) => (before ? { ...p, [key]: before } : without(p, key)));
      setSaveState((s) => (before ? { ...s, [key]: "saved" } : without(s, key)));
      setSaveError((e) => ({ ...e, [key]: message }));
      announce(`Couldn't save. ${message}`);
      return;
    }
    // A bad connection: keep the pick and try again.
    setSaveState((s) => ({ ...s, [key]: "failed" }));
    const retrying = attempt < RETRY_DELAYS_MS.length;
    setSaveError((e) => ({ ...e, [key]: retrying ? "Not saved yet. Retrying…" : "Not saved yet. Check your connection, then tap Retry." }));
    if (attempt === 0) announce("Couldn't save that answer yet. Retrying.");
    else if (!retrying) announce("Couldn't save that answer. Tap Retry.");
    if (retrying) {
      retryTimers.current[key] = setTimeout(() => {
        if (latest.current[key] === n) void save(key, optionId, attempt + 1);
      }, RETRY_DELAYS_MS[attempt]);
    }
  }

  function choose(optionId: string) {
    if (!q || left === 0 || finishing) return;
    if (picked[q.key] === optionId && saveState[q.key] !== "failed") return;
    setPicked((p) => ({ ...p, [q.key]: optionId }));
    setSaveError((e) => without(e, q.key));
    void save(q.key, optionId, 0);
  }

  if (!q) return null;
  const state = picked[q.key] ? (saveState[q.key] ?? "saved") : undefined;
  const error = saveError[q.key];
  const answeredPct = total > 0 ? Math.round((answered / total) * 100) : 0;

  return (
    <div className="flex flex-col gap-5 pb-10 lg:gap-8">
      {/* The attempt's own bar, under the workspace header: back, which question, the timer. */}
      <div className="sticky top-16 z-10 -mx-4 flex flex-col gap-2.5 border-b border-hairline bg-white px-4 py-2.5 sm:mx-0 sm:rounded-panel sm:border sm:px-6 sm:py-3 md:top-[72px]">
        <div className="flex items-center gap-3 sm:gap-5">
          <Link
            href={BASE}
            aria-label="Back to the contest page"
            className="flex size-11 shrink-0 items-center justify-center rounded-control border border-hairline text-ink hover:border-ink-secondary"
          >
            <ChevronLeft aria-hidden="true" size={18} />
          </Link>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="label-muted truncate">Weekly contest #{contest.number} · OIR</span>
            <span className="text-[16px] font-semibold text-ink sm:font-[family-name:var(--font-serif)] sm:text-[19px] sm:font-bold">
              Question {index + 1} of {total}
            </span>
          </div>
          <div role="timer" aria-live="off" data-low={lowTime || undefined} className="ct-timer flex min-h-11 shrink-0 items-center gap-2 px-3 sm:px-4">
            {lowTime ? <AlarmClock aria-hidden="true" size={17} /> : <Clock aria-hidden="true" size={17} />}
            <span aria-label={`${Math.ceil(left / 60)} minutes left`} className="font-[family-name:var(--font-label)] text-[17px] font-medium tabular-nums sm:text-[20px]">
              {clock(left)}
            </span>
            <span className="text-[14px] max-sm:sr-only">left</span>
          </div>
        </div>
        <ProgressLine pct={answeredPct} />
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        <span key={announcement.id}>{announcement.text}</span>
      </div>

      <div className="grid gap-5 lg:grid-cols-3 lg:items-start lg:gap-8">
        <section ref={questionRef} aria-labelledby="contest-question" className="flex scroll-mt-44 flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-6 sm:p-10 lg:col-span-2">
          <p className="label-muted">
            Question {index + 1} of {total}
          </p>
          <h1 ref={headingRef} tabIndex={-1} id="contest-question" className="text-[21px] leading-snug font-bold text-ink focus:outline-none sm:text-[26px]">
            {q.prompt}
          </h1>
          <fieldset className="flex flex-col gap-2.5 sm:gap-3" disabled={left === 0 || finishing}>
            <legend className="sr-only">Options for question {index + 1}</legend>
            {q.options.map((o, i) => {
              const isSelected = picked[q.key] === o.id;
              return (
                <button key={o.id} type="button" aria-pressed={isSelected} data-selected={isSelected} onClick={() => choose(o.id)} className="ct-option">
                  <span aria-hidden="true" className="ct-letter">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className="flex-1 font-semibold">{o.label}</span>
                  {isSelected && state && (
                    <span className="shrink-0 text-[13px] font-semibold text-brand-accent sm:text-[14px]">
                      Your answer · {state === "saving" ? "Saving…" : state === "failed" ? "Not saved yet" : "Saved"}
                    </span>
                  )}
                </button>
              );
            })}
          </fieldset>
          {left === 0 && <p className="text-[14px] font-semibold text-ink">Time&apos;s up. Finishing your contest…</p>}
          {error && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p className="text-[14px] text-danger-text">{error}</p>
              {state === "failed" && picked[q.key] && (
                <Button type="button" variant="outline" size="primary" disabled={left === 0 || finishing} onClick={() => save(q.key, picked[q.key], 0)}>
                  Retry
                </Button>
              )}
            </div>
          )}
          {finishError && !confirming && (
            <p role="alert" className="text-[14px] text-danger-text">
              {finishError}
            </p>
          )}
          {confirming ? (
            <div
              role="alertdialog"
              aria-labelledby="finish-q"
              aria-describedby="finish-warning"
              onKeyDown={(e) => {
                if (e.key === "Escape" && !finishing) {
                  e.preventDefault();
                  closeConfirm();
                }
              }}
              className="flex flex-col gap-3 rounded-card border border-hairline bg-surface-base p-4 sm:p-5"
            >
              <p id="finish-q" className="text-[16px] font-semibold text-ink">
                Finish now? You&apos;ve answered {answered} of {total}.
              </p>
              <p id="finish-warning" className="text-[14px] text-ink-secondary">
                You can&apos;t change answers after finishing. Unanswered questions score zero.
                {unsaved > 0 && (unsaved === 1 ? " 1 answer isn't saved yet and won't count unless it saves first." : ` ${unsaved} answers aren't saved yet and won't count unless they save first.`)}
              </p>
              {finishError && (
                <p role="alert" className="text-[14px] text-danger-text">
                  {finishError}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button ref={yesRef} type="button" size="primary" onClick={finish} disabled={finishing}>
                  {finishing ? "Finishing…" : "Yes, finish"}
                </Button>
                <Button type="button" size="primary" variant="outline" onClick={closeConfirm} disabled={finishing}>
                  Keep going
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 items-center gap-2.5 border-t border-(--rule) pt-5 sm:flex sm:gap-3 sm:pt-6">
              <Button type="button" variant="outline" size="primary" disabled={index === 0} onClick={() => go(index - 1)} className="min-h-12">
                <ArrowLeft aria-hidden="true" /> Previous
              </Button>
              <span className="flex-1 text-center text-[14px] text-ink-secondary max-sm:order-last max-sm:col-span-2">Answers are saved as you go.</span>
              {index < total - 1 ? (
                <Button type="button" size="primary" onClick={() => go(index + 1)} className="min-h-12">
                  Next <ArrowRight aria-hidden="true" />
                </Button>
              ) : (
                <Button ref={finishRowRef} type="button" size="primary" onClick={() => openConfirm("row")} disabled={finishing} className="min-h-12">
                  Finish contest
                </Button>
              )}
            </div>
          )}
        </section>

        <aside aria-labelledby="contest-map" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-4 sm:p-7">
          <div className="flex flex-col gap-1 max-lg:hidden">
            <h2 id="contest-map" className="text-[20px] font-bold text-ink">
              Question map
            </h2>
            <span className="text-[14px] text-ink-secondary">
              {answered} of {total} answered
            </span>
          </div>
          <button
            type="button"
            aria-expanded={mapOpen}
            aria-controls="contest-map-grid"
            onClick={() => setMapOpen((o) => !o)}
            className="flex min-h-11 w-full items-center justify-between gap-3 text-left text-[16px] font-semibold text-ink lg:hidden"
          >
            <span>
              Question map · {answered} of {total} answered
            </span>
            <ChevronDown aria-hidden="true" size={18} className={cn("shrink-0 transition-transform", mapOpen && "rotate-180")} />
          </button>
          <div id="contest-map-grid" className={cn("flex-col gap-4", mapOpen ? "flex" : "hidden lg:flex")}>
            <ol className="grid grid-cols-5 gap-2">
              {questions.map((x, i) => {
                const done = Boolean(picked[x.key]);
                const notSaved = done && saveState[x.key] === "failed";
                return (
                  <li key={x.key}>
                    <button
                      type="button"
                      onClick={() => go(i)}
                      aria-current={i === index ? "step" : undefined}
                      aria-label={`Question ${i + 1}, ${notSaved ? "answer not saved yet" : done ? "answered" : "not answered"}`}
                      data-answered={(done && !notSaved) || undefined}
                      data-unsaved={notSaved || undefined}
                      data-current={i === index || undefined}
                      className="ct-map-btn flex h-11 w-full items-center justify-center rounded-control text-[15px] font-semibold sm:h-12 lg:h-11"
                    >
                      {i + 1}
                    </button>
                  </li>
                );
              })}
            </ol>
            <ul className="flex flex-col gap-2.5 border-t border-(--rule) pt-4 text-[14px] text-ink-secondary">
              <MapKey kind="answered" label="Answered" />
              <MapKey kind="current" label="You are here" />
              <MapKey kind="unsaved" label="Answer not saved yet" />
              <MapKey kind="open" label="Not answered yet" />
            </ul>
            <p className="text-[13px] text-ink-secondary">You can change any answer until you finish.</p>
          </div>
          <button
            ref={finishEarlyRef}
            type="button"
            onClick={() => (confirming ? yesRef.current?.focus() : openConfirm("early"))}
            disabled={finishing}
            className="min-h-11 self-start text-[15px] font-semibold text-ink underline underline-offset-4 hover:text-brand-accent max-lg:self-center"
          >
            Finish early
          </button>
        </aside>
      </div>
    </div>
  );
}

function MapKey({ kind, label }: { kind: "answered" | "current" | "unsaved" | "open"; label: string }) {
  return (
    <li className="flex items-center gap-2.5">
      <span aria-hidden="true" className="ct-key" data-kind={kind} />
      {label}
    </li>
  );
}

/** How many questions are answered, as a thin line under the bar (the words are in the map). */
function ProgressLine({ pct }: { pct: number }) {
  return (
    <div aria-hidden="true" className="h-1 overflow-hidden rounded-pill bg-(--rule) lg:hidden">
      <div className="h-full rounded-pill bg-brand-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}
