"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { answerContestAction, finishContestAction } from "@/lib/actions/contests";
import { safeAction } from "@/lib/utils/safe-action";
import { clock, secondsLeft } from "@/lib/contests/format";
import type { ContestSheet } from "@/types/contests";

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

  return (
    <div className="flex flex-col gap-5">
      <div className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-3 rounded-card border border-hairline bg-white px-4 py-3">
        <div className="flex flex-col">
          <span className="eyebrow">Weekly contest #{contest.number}</span>
          <span className="text-[14px] text-ink-secondary">
            {answered} of {total} answered
          </span>
        </div>
        <div role="timer" aria-live="off" data-low={lowTime || undefined} className="contest-timer flex items-center gap-2 rounded-control px-3 py-1.5 font-[family-name:var(--font-label)] text-[18px] font-medium tabular-nums">
          <Clock aria-hidden="true" size={16} />
          <span aria-label={`${Math.ceil(left / 60)} minutes left`}>{clock(left)}</span>
          {lowTime && <span className="text-[12px] font-sans">left</span>}
        </div>
      </div>

      <div role="status" aria-live="polite" className="sr-only">
        <span key={announcement.id}>{announcement.text}</span>
      </div>

      <section ref={questionRef} aria-labelledby="contest-question" className="flex scroll-mt-40 flex-col gap-4 rounded-panel border border-hairline bg-white p-5 sm:p-8">
        <p className="eyebrow">
          Question {index + 1} of {total}
        </p>
        <h1 ref={headingRef} tabIndex={-1} id="contest-question" className="text-[20px] leading-snug font-bold text-ink focus:outline-none sm:text-[22px]">
          {q.prompt}
        </h1>
        <fieldset className="flex flex-col gap-2.5" disabled={left === 0 || finishing}>
          <legend className="sr-only">Options for question {index + 1}</legend>
          {q.options.map((o) => {
            const isSelected = picked[q.key] === o.id;
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={isSelected}
                data-selected={isSelected}
                onClick={() => choose(o.id)}
                className="mcq-option problem-option glass-thin row-hover-tint flex min-h-11 items-center justify-between gap-3 rounded-control px-4 py-2.5 text-left text-[15px] text-ink"
              >
                <span>{o.label}</span>
                {isSelected && state && <span className="shrink-0 text-[13px] text-ink-secondary">{state === "saving" ? "Saving…" : state === "failed" ? "Not saved yet" : "Saved"}</span>}
              </button>
            );
          })}
        </fieldset>
        {left === 0 && <p className="text-[14px] font-medium text-ink">Time&apos;s up. Finishing your contest…</p>}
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
            className="flex flex-col gap-3 rounded-card border border-hairline bg-surface-base p-4"
          >
            <p id="finish-q" className="text-[15px] font-semibold text-ink">
              Finish now? You&apos;ve answered {answered} of {total}.
            </p>
            <p id="finish-warning" className="text-[13px] text-ink-secondary">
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
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
            <Button type="button" variant="outline" size="primary" disabled={index === 0} onClick={() => go(index - 1)}>
              <ArrowLeft aria-hidden="true" /> Previous
            </Button>
            {index < total - 1 ? (
              <Button type="button" size="primary" onClick={() => go(index + 1)}>
                Next <ArrowRight aria-hidden="true" />
              </Button>
            ) : (
              <Button ref={finishRowRef} type="button" size="primary" onClick={() => openConfirm("row")} disabled={finishing}>
                Finish contest
              </Button>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="contest-map" className="flex flex-col gap-3 rounded-panel bg-surface-base p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="contest-map" className="text-[16px] font-semibold text-ink">
            Question map
          </h2>
          <span className="text-[13px] text-ink-secondary">Answered questions are filled in. You can change any answer until you finish.</span>
        </div>
        <ol className="grid grid-cols-5 gap-2 sm:grid-cols-10">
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
                  data-answered={done || undefined}
                  data-current={i === index || undefined}
                  className="contest-map-btn flex h-11 w-full items-center justify-center rounded-control border text-[14px] font-medium"
                >
                  {i + 1}
                </button>
              </li>
            );
          })}
        </ol>
        <button
          ref={finishEarlyRef}
          type="button"
          onClick={() => (confirming ? yesRef.current?.focus() : openConfirm("early"))}
          disabled={finishing}
          className="min-h-11 self-start text-[14px] font-medium text-brand-accent hover:underline"
        >
          Finish early
        </button>
      </section>
    </div>
  );
}
