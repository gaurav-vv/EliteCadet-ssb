"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { StepCircle } from "@/components/ui/step-circle";
import { Textarea } from "@/components/ui/textarea";
import { useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { saveAttemptAction } from "@/lib/actions/assessments";
import type { AssessmentQuestion, AttemptAnswer } from "@/types/assessments";
import "@/styles/t123-sessions.css";

const AUTOSAVE_DELAY_MS = 2000;
const UNSAVED_MESSAGE = "Leave this page? Your latest answers haven't been saved yet.";

type AutoState = "idle" | "saving" | "saved" | "error";

// Answer an assessment one question at a time ("Step N of M", one Next):
// answers are saved as a draft on the server a moment after you stop typing
// (and whenever you press Save draft), so nothing is lost; then submit once —
// after that it's locked. Every answer box stays mounted (only the current one
// is shown), so moving between questions never drops typing.
export function AttemptForm({ assessmentId, questions, initial }: { assessmentId: string; questions: AssessmentQuestion[]; initial: AttemptAnswer[] }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>(Object.fromEntries(questions.map((q) => [q.id, initial.find((a) => a.questionId === q.id)?.answer ?? ""])));
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [auto, setAuto] = useState<AutoState>("idle");
  const [dirty, setDirty] = useState(false);
  const unanswered = questions.filter((q) => !answers[q.id]?.trim()).length;
  // Start on the first unanswered question, so a returning student picks up where they stopped.
  const [current, setCurrent] = useState(() => Math.max(0, questions.findIndex((q) => !initial.find((a) => a.questionId === q.id)?.answer?.trim())));

  // Versions let a save that finishes late tell whether newer typing is still unsaved.
  const latest = useRef(answers);
  const version = useRef(0);
  const savedVersion = useRef(0);
  const inFlight = useRef<Promise<unknown> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useLeavePageGuard(dirty, UNSAVED_MESSAGE);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function payload(values: Record<string, string>) {
    return questions.map((q) => ({ questionId: q.id, answer: values[q.id] ?? "" }));
  }

  function markSaved(sent: number) {
    savedVersion.current = Math.max(savedVersion.current, sent);
    setDirty(version.current !== savedVersion.current);
  }

  async function autosave() {
    timer.current = null;
    if (inFlight.current) {
      timer.current = setTimeout(autosave, AUTOSAVE_DELAY_MS);
      return;
    }
    if (version.current === savedVersion.current) return;
    const sent = version.current;
    const request = saveAttemptAction(assessmentId, payload(latest.current), false);
    inFlight.current = request;
    setAuto("saving");
    try {
      const result = await request;
      if (result.ok) {
        markSaved(sent);
        setAuto(version.current === savedVersion.current ? "saved" : "saving");
      } else {
        setAuto("error");
      }
    } catch {
      setAuto("error");
    } finally {
      inFlight.current = null;
    }
  }

  function change(id: string, value: string) {
    const next = { ...latest.current, [id]: value };
    latest.current = next;
    version.current += 1;
    setAnswers(next);
    setDirty(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(autosave, AUTOSAVE_DELAY_MS);
  }

  async function save(submit: boolean) {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const sent = version.current;
    setPending(true);
    setMessage(null);
    try {
      // Let an autosave already on its way land first, so it can never overwrite these newer answers on the server.
      if (inFlight.current) await inFlight.current.catch(() => undefined);
      const result = await saveAttemptAction(assessmentId, payload(latest.current), submit);
      if (!result.ok) {
        setMessage({ tone: "error", text: result.error?.message ?? "We couldn't save your answers. They're still here — please try again." });
        setConfirmOpen(false);
        return;
      }
      markSaved(sent);
      setAuto("saved");
      setConfirmOpen(false);
      setMessage({ tone: "success", text: submit ? "Submitted. Your mentor will review it." : "Draft saved." });
      router.refresh();
    } catch {
      setMessage({ tone: "error", text: "We couldn't reach the server. Your answers are still here — please try again." });
    } finally {
      setPending(false);
    }
  }

  const autoText = auto === "saving" ? "Saving…" : auto === "error" ? "Not saved yet. Check your connection, then press Save draft." : auto === "saved" && !dirty ? "All changes saved." : dirty ? "Saving soon…" : "";
  const total = questions.length;
  const answeredCount = total - unanswered;
  const last = current === total - 1;
  const isAnswered = (id: string) => Boolean(answers[id]?.trim());

  // Move to another question and put the cursor in its answer box (after React shows it).
  function go(i: number) {
    const next = Math.min(Math.max(i, 0), total - 1);
    setCurrent(next);
    const id = questions[next]?.id;
    if (id) requestAnimationFrame(() => document.getElementById(`ans-${id}`)?.focus());
  }

  return (
    <form onSubmit={(e) => e.preventDefault()} noValidate className="flex flex-col gap-5">
      {message && (
        <Alert variant={message.tone === "error" ? "destructive" : "default"} role={message.tone === "error" ? "alert" : "status"}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}
      <div className="grid items-start gap-4 lg:grid-cols-3 lg:gap-8">
        {/* Wide screens: the question list on the left, the current row tinted. */}
        <nav aria-label="Questions" className="hidden flex-col gap-1 rounded-panel border border-hairline bg-white p-6 lg:flex">
          <p className="label-muted mb-1.5">
            Questions · {answeredCount} of {total} answered
          </p>
          {questions.map((q, i) => (
            <button key={q.id} type="button" onClick={() => go(i)} aria-current={i === current ? "step" : undefined} className="assess-q flex min-h-14 w-full items-center gap-3 rounded-control px-3 py-2 text-left text-ink">
              <StepCircle n={i + 1} size="sm" tone={isAnswered(q.id) ? "done" : "default"} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="line-clamp-1 text-[15px] font-semibold">{q.prompt}</span>
                <span className="text-[13px] text-ink-secondary">{isAnswered(q.id) ? "Answered" : "Not answered yet"}</span>
              </span>
            </button>
          ))}
        </nav>

        <section aria-label="Current question" className="flex min-w-0 flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-5 sm:p-8 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="eyebrow">
              Step {current + 1} of {total}
            </p>
            <span className="text-[14px] text-ink-secondary" aria-live="polite">
              {autoText}
            </span>
          </div>
          <div aria-hidden="true" className="assess-bar" data-size="thin">
            <span style={{ width: `${total ? Math.round(((current + 1) / total) * 100) : 0}%` }} />
          </div>
          {questions.map((q, i) => (
            <div key={q.id} hidden={i !== current}>
              <div className="flex flex-col gap-3.5">
                <Label htmlFor={`ans-${q.id}`} className="font-[family-name:var(--font-serif)] text-[19px] leading-snug font-bold text-ink sm:text-[22px]">
                  {i + 1}. {q.prompt}
                </Label>
                <Textarea
                  id={`ans-${q.id}`}
                  rows={7}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => change(q.id, e.target.value)}
                  disabled={pending}
                  maxLength={5000}
                  placeholder="Your answer"
                  className="min-h-44 rounded-control border-hairline bg-white px-4 py-3 text-[16px] leading-relaxed text-ink md:text-[16px]"
                />
                <p className="text-[13px] text-ink-secondary">Your draft saves a moment after you stop typing.</p>
              </div>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3 border-t border-(--rule) pt-4">
            <Button type="button" variant="link" className="min-h-11 px-1 text-[15px] font-semibold underline" onClick={() => save(false)} disabled={pending}>
              {pending ? "Saving…" : "Save draft"}
            </Button>
            <span className="text-[13px] text-ink-secondary">{unanswered === 0 ? "All questions answered" : `${unanswered} unanswered`}</span>
            <span className="hidden flex-1 sm:block" />
            <div className="grid w-full grid-cols-[1fr_1.4fr] gap-2.5 sm:flex sm:w-auto">
              <Button type="button" variant="outline" size="primary" onClick={() => go(current - 1)} disabled={pending || current === 0}>
                <ArrowLeft aria-hidden="true" size={16} />
                Previous
              </Button>
              {last ? (
                <Button type="button" size="primary" onClick={() => setConfirmOpen(true)} disabled={pending}>
                  Review and submit
                </Button>
              ) : (
                <Button type="button" size="primary" onClick={() => go(current + 1)} disabled={pending}>
                  Next
                  <ArrowRight aria-hidden="true" size={16} />
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* Phone: numbered question buttons under the question. */}
        <nav aria-label="Questions" className="flex flex-col gap-2.5 rounded-panel border border-hairline bg-white p-4 lg:hidden">
          <p className="label-muted">
            {answeredCount} of {total} answered
          </p>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, i) => (
              <button
                key={q.id}
                type="button"
                onClick={() => go(i)}
                aria-current={i === current ? "step" : undefined}
                aria-label={`Question ${i + 1}, ${isAnswered(q.id) ? "answered" : "not answered yet"}`}
                data-answered={isAnswered(q.id) ? "true" : undefined}
                className="assess-num h-12 text-[15px] font-semibold"
              >
                {i + 1}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-ink-secondary">Green: answered · Outlined: you are here</p>
        </nav>
      </div>

      <Dialog open={confirmOpen} onOpenChange={(o) => !pending && setConfirmOpen(o)}>
        <DialogContent className="rounded-panel sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle className="font-[family-name:var(--font-serif)] text-[21px] font-bold">Submit your answers?</DialogTitle>
            <DialogDescription className="text-[15px]">{unanswered > 0 ? `${unanswered} question${unanswered === 1 ? " is" : "s are"} still unanswered. ` : ""}You can&apos;t change your answers after submitting.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" size="primary" onClick={() => setConfirmOpen(false)} disabled={pending}>Keep working</Button>
            <Button type="button" size="primary" onClick={() => save(true)} disabled={pending}>{pending ? "Submitting…" : "Submit"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
