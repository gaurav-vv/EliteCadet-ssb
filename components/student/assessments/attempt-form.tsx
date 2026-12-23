"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useLeavePageGuard } from "@/hooks/use-leave-page-guard";
import { saveAttemptAction } from "@/lib/actions/assessments";
import type { AssessmentQuestion, AttemptAnswer } from "@/types/assessments";

const AUTOSAVE_DELAY_MS = 2000;
const UNSAVED_MESSAGE = "Leave this page? Your latest answers haven't been saved yet.";

type AutoState = "idle" | "saving" | "saved" | "error";

// Answer an assessment: answers are saved as a draft on the server a moment
// after you stop typing (and whenever you press Save draft), so nothing is
// lost; then submit once — after that it's locked.
export function AttemptForm({ assessmentId, questions, initial }: { assessmentId: string; questions: AssessmentQuestion[]; initial: AttemptAnswer[] }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, string>>(Object.fromEntries(questions.map((q) => [q.id, initial.find((a) => a.questionId === q.id)?.answer ?? ""])));
  const [pending, setPending] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [auto, setAuto] = useState<AutoState>("idle");
  const [dirty, setDirty] = useState(false);
  const unanswered = questions.filter((q) => !answers[q.id]?.trim()).length;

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

  return (
    <form onSubmit={(e) => e.preventDefault()} noValidate className="flex flex-col gap-5">
      {message && (
        <Alert variant={message.tone === "error" ? "destructive" : "default"} role={message.tone === "error" ? "alert" : "status"}>
          <AlertDescription>{message.text}</AlertDescription>
        </Alert>
      )}
      {questions.map((q, i) => (
        <div key={q.id} className="glass-regular flex flex-col gap-2 rounded-card px-5 py-4">
          <Label htmlFor={`ans-${q.id}`} className="text-[15px] font-medium text-ink">{i + 1}. {q.prompt}</Label>
          <Textarea id={`ans-${q.id}`} rows={5} value={answers[q.id] ?? ""} onChange={(e) => change(q.id, e.target.value)} disabled={pending} maxLength={5000} />
        </div>
      ))}
      <div className="flex flex-wrap items-center justify-end gap-3">
        <span className="text-[13px] text-ink-secondary" aria-live="polite">
          {autoText}
        </span>
        <span className="text-[13px] text-ink-secondary">{unanswered === 0 ? "All questions answered" : `${unanswered} unanswered`}</span>
        <Button type="button" variant="outline" className="min-h-11" onClick={() => save(false)} disabled={pending}>{pending ? "Saving…" : "Save draft"}</Button>
        <Dialog open={confirmOpen} onOpenChange={(o) => !pending && setConfirmOpen(o)}>
          <DialogTrigger asChild>
            <Button type="button" className="min-h-11" disabled={pending}>Submit</Button>
          </DialogTrigger>
          <DialogContent className="rounded-panel sm:max-w-[480px]">
            <DialogHeader>
              <DialogTitle>Submit your answers?</DialogTitle>
              <DialogDescription>{unanswered > 0 ? `${unanswered} question${unanswered === 1 ? " is" : "s are"} still unanswered. ` : ""}You can&apos;t change your answers after submitting.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button type="button" variant="ghost" className="min-h-11" onClick={() => setConfirmOpen(false)} disabled={pending}>Keep working</Button>
              <Button type="button" className="min-h-11" onClick={() => save(true)} disabled={pending}>{pending ? "Submitting…" : "Submit"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </form>
  );
}
