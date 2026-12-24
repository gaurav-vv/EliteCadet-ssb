"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LoadingState } from "@/components/ui/loading-state";
import { StepCircle } from "@/components/ui/step-circle";
import { PageIntro } from "@/components/gto-interview/page-parts";
import { BankPracticeRunner } from "@/components/practice/bank-practice-runner";
import { readPiqAnswers, savePiqAnswer } from "@/lib/student/piq-answers";
import { PIQ_FIELDS, PIQ_MAX_LENGTH, buildPiqQuestions, validatePiq, type PiqField, type PiqInput } from "@/lib/practice/piq-questions";
import { readPiq, writePiq } from "@/lib/student/piq-storage";
import "@/styles/t123-gto-interview.css";

interface PiqInterviewProps {
  selfReview: string[];
}

const BACK = { href: "/student/practice/interview", label: "Interview" };
const EYEBROW = "Step 2 · Practise · Day 4 · PIQ";

// The PIQ form in three short parts (Step N of 3, one Next each).
const PARTS: { title: string; fields: string; lead: string; keys: PiqField[] }[] = [
  { title: "About you", fields: "Hometown, studies, subject", lead: "Where you come from and what you study.", keys: ["hometown", "education", "favouriteSubject"] },
  { title: "Outside class", fields: "Sports, hobbies, NCC", lead: "What you do with your time. The IO asks about every entry, so list only what you really do.", keys: ["sports", "hobbies", "activities"] },
  { title: "Your record", fields: "Achievement, past attempts", lead: "One thing you are proud of, and any earlier SSB attempts.", keys: ["achievements", "previousAttempts"] },
];

type PartState = "done" | "now" | "next";

function partStates(step: number, saved: boolean): PartState[] {
  return PARTS.map((_, i) => (saved || i + 1 < step ? "done" : i + 1 === step ? "now" : "next"));
}

/** Wide screens: the three parts as a numbered list beside the form. */
function PartsList({ step, saved }: { step: number; saved: boolean }) {
  const states = partStates(step, saved);
  return (
    <aside aria-labelledby="piq-parts" className="hidden flex-col gap-2 rounded-panel border border-hairline bg-white p-7 lg:flex">
      <h2 id="piq-parts" className="text-[20px] font-bold text-ink">
        Your PIQ in 3 parts
      </h2>
      <ol className="flex flex-col">
        {PARTS.map((p, i) => (
          <li key={p.title} aria-current={states[i] === "now" ? "step" : undefined} className="flex min-h-15 items-center gap-3.5 border-b border-(--rule)">
            <StepCircle n={i + 1} size="sm" tone={states[i] === "done" ? "done" : states[i] === "now" ? "default" : "muted"} />
            <span className="flex flex-1 flex-col gap-0.5">
              <span className="text-[15px] font-semibold text-ink">{p.title}</span>
              <span className="text-[13px] text-ink-secondary">{p.fields}</span>
            </span>
            <span className="text-[13px] text-ink-secondary">{states[i] === "done" ? (saved ? "Saved" : "Done") : states[i] === "now" ? "Now" : ""}</span>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-[14px] leading-normal text-ink-secondary">Every field is optional. Your PIQ is kept on this device only and is never sent anywhere unless you choose to use it in an AI interview.</p>
    </aside>
  );
}

/** Phone: the same three parts as a strip above the form. */
function PartsStrip({ step }: { step: number }) {
  const states = partStates(step, false);
  return (
    <ol aria-label="PIQ parts" className="grid grid-cols-3 gap-1.5 lg:hidden">
      {PARTS.map((p, i) => (
        <li key={p.title} aria-current={states[i] === "now" ? "step" : undefined} className="flex flex-col gap-1.5">
          <span aria-hidden="true" data-state={states[i]} className="gi-part-bar" />
          <span data-state={states[i]} className="gi-part-label text-[13px] leading-tight">
            <span className="sr-only">{`Part ${i + 1}${states[i] === "done" ? ", done" : states[i] === "now" ? ", now" : ""}: `}</span>
            {p.title}
          </span>
        </li>
      ))}
    </ol>
  );
}

// PIQ form → template-generated interview questions (specs.md §6.4b). The
// saved PIQ lives in localStorage, so it's read after mount (same
// hydration-safe pattern as bank-practice-runner.tsx).
export function PiqInterview({ selfReview }: PiqInterviewProps) {
  const [loaded, setLoaded] = useState(false);
  const [piq, setPiq] = useState<PiqInput | null>(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<PiqInput>({});
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = readPiq();
    /* eslint-disable react-hooks/set-state-in-effect -- hydration-safe external-store (localStorage) read, not derived state */
    setPiq(saved);
    setDraft(saved ?? {});
    setEditing(!saved);
    setLoaded(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (step < PARTS.length) {
      setStep(step + 1);
      return;
    }
    const problem = validatePiq(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setPiq(writePiq(draft));
    setEditing(false);
  }

  function handleCancel() {
    setDraft(piq ?? {});
    setError(null);
    setStep(1);
    setEditing(false);
  }

  function startEditing() {
    setStep(1);
    setEditing(true);
  }

  if (!loaded) return <LoadingState message="Loading your PIQ…" />;

  if (editing || !piq) {
    const part = PARTS[step - 1];
    const last = step === PARTS.length;
    const fields = PIQ_FIELDS.filter((f) => part.keys.includes(f.key));
    return (
      <div className="flex flex-col gap-5 pb-10 sm:gap-7">
        <PageIntro back={BACK} eyebrow={EYEBROW} title="My PIQ questions" intro="Fill in what you wrote, or plan to write, in your PIQ form. You get interview questions built from your own answers." />
        <PartsStrip step={step} />
        <div className="grid items-start gap-6 lg:grid-cols-3 lg:gap-8">
          <PartsList step={step} saved={false} />
          <form onSubmit={handleSubmit} noValidate aria-labelledby="piq-step-title" className="flex flex-col gap-4 rounded-panel border border-hairline bg-white px-4 py-5 sm:gap-[22px] sm:p-9 lg:col-span-2">
            <div className="flex flex-col gap-1.5">
              <p className="eyebrow" aria-live="polite">
                Step {step} of {PARTS.length}
              </p>
              <h2 id="piq-step-title" className="text-[22px] font-bold text-ink sm:text-[26px]">
                {part.title}
              </h2>
              <p className="text-[15px] leading-normal text-ink-secondary">{part.lead}</p>
            </div>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}
            {fields.map((field) => (
              <div key={field.key} className="flex flex-col gap-2">
                <Label htmlFor={`piq-${field.key}`} className="text-[15px] font-semibold text-ink">
                  {field.label}
                </Label>
                <Input
                  id={`piq-${field.key}`}
                  maxLength={PIQ_MAX_LENGTH}
                  placeholder={field.placeholder}
                  value={draft[field.key] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, [field.key]: e.target.value }))}
                  className="gi-input min-h-12 px-3.5 text-[16px] md:text-[16px]"
                />
              </div>
            ))}
            <div className="flex flex-col gap-3 border-t border-(--rule) pt-5 sm:flex-row sm:flex-wrap sm:items-center sm:pt-[22px]">
              <Button type="submit" size="primary" className="w-full sm:order-3 sm:w-fit">
                {last ? "Get my questions" : `Next: ${PARTS[step].title}`}
                <ArrowRight aria-hidden="true" size={16} />
              </Button>
              <span className="text-[14px] text-ink-secondary sm:order-2 sm:flex-1">Saved on this device when you get your questions.</span>
              {step > 1 && (
                <Button type="button" size="primary" variant="outline" className="w-full sm:order-1 sm:w-fit" onClick={() => setStep(step - 1)}>
                  ← Back
                </Button>
              )}
              {piq && (
                <Button type="button" size="primary" variant="ghost" className="w-full sm:order-4 sm:w-fit" onClick={handleCancel}>
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </div>
        <p className="text-[14px] leading-normal text-ink-secondary lg:hidden">Every field is optional. Your PIQ stays on this device and is only shared if you tick it for an AI interview.</p>
      </div>
    );
  }

  const questions = buildPiqQuestions(piq);

  return (
    <BankPracticeRunner
      key={questions.map((q) => q.id).join(",")}
      slug="interview"
      initialAnswers={readPiqAnswers()}
      onSave={async (id, patch) => savePiqAnswer(id, patch)}
      saveNote="Answers to your PIQ questions are saved on this device, like your PIQ form."
      backHref={BACK.href}
      backLabel={BACK.label}
      eyebrow={EYEBROW}
      title="My PIQ questions"
      description={`${questions.length} questions built from your PIQ.`}
      responseItems={questions}
      selfReview={selfReview}
      actions={
        <Button type="button" size="primary" variant="outline" onClick={startEditing}>
          Edit PIQ
        </Button>
      }
    />
  );
}
