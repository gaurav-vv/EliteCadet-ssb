"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CircleAlert } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { savePreferencesAction } from "@/lib/actions/student";
import { safeAction } from "@/lib/utils/safe-action";
import { PREPARATION_STAGES, STUDY_MINUTES, type EntryScheme, type PreferencesInput, type StudentPreferences } from "@/types/student";
import "@/styles/t123-public.css";

type Errors = Partial<Record<keyof PreferencesInput, string>>;

// The eight entries as two-line cards: the short code everyone uses, then what it stands for.
const ENTRY_CARDS: Record<EntryScheme, { code: string; desc: string }> = {
  nda: { code: "NDA", desc: "National Defence Academy" },
  cds: { code: "CDS", desc: "Combined Defence Services" },
  afcat: { code: "AFCAT", desc: "Air Force Common Admission Test" },
  tes: { code: "TES", desc: "10+2 Technical Entry" },
  tgc: { code: "TGC", desc: "Technical Graduate Course" },
  ssc: { code: "SSC", desc: "Short Service Commission" },
  ncc: { code: "NCC", desc: "NCC Special Entry" },
  other: { code: "Other", desc: "Another entry" },
};

const minutesLabel = (m: number) => (m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? "s" : ""}`);

// Fields shown on each part of the form, so a server error sends the student back to the right part.
const PART_ONE: (keyof PreferencesInput)[] = ["fullName", "entryScheme", "targetSsbDate"];

const TRACKER = [
  { label: "Your entry", upcoming: "Next" },
  { label: "Your routine", upcoming: "Next" },
  // The diagnostic's own intro gives the same length (app/student/diagnostic).
  { label: "Starting point", upcoming: "12 questions · about 15 min" },
];

// Onboarding (Step 1 of the student's setup, PRD §9.1): the preferences in two
// short parts — "Your entry", then "Your routine" — saved together at the end
// with the same server action and validation as the profile page's form. The
// third tracker step is the diagnostic, where `next` leads.
export function OnboardingForm({ initial, next }: { initial: StudentPreferences; next: string }) {
  const router = useRouter();
  const [part, setPart] = useState<1 | 2>(1);
  const [values, setValues] = useState({
    fullName: initial.fullName,
    entryScheme: initial.entryScheme ?? "",
    targetSsbDate: initial.targetSsbDate ?? "",
    preparationStage: initial.preparationStage ?? "",
    preferredLanguage: initial.preferredLanguage,
    dailyStudyMinutes: initial.dailyStudyMinutes ? String(initial.dailyStudyMinutes) : "",
    goals: initial.goals,
  });
  const [errors, setErrors] = useState<Errors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // After switching parts, put focus on the new heading so keyboard and
  // screen-reader users start at the top of the new part.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [part]);

  const set = (k: keyof typeof values) => (v: string) => {
    setValues((s) => ({ ...s, [k]: v }));
    if (errors[k as keyof PreferencesInput]) setErrors((e) => ({ ...e, [k]: undefined }));
  };
  const goTo = (p: 1 | 2) => {
    moved.current = true;
    setPart(p);
  };
  const err = (k: keyof PreferencesInput) =>
    errors[k] ? (
      <p id={`pref-${k}-error`} role="alert" className="flex items-center gap-2 text-[14px] text-danger-text">
        <CircleAlert aria-hidden="true" size={16} className="shrink-0" />
        {errors[k]}
      </p>
    ) : null;
  const aria = (k: keyof PreferencesInput, hint?: string) => ({
    "aria-invalid": errors[k] ? true : undefined,
    "aria-describedby": [hint, errors[k] ? `pref-${k}-error` : null].filter(Boolean).join(" ") || undefined,
  });

  function nextPart() {
    if (!values.entryScheme) {
      setErrors((e) => ({ ...e, entryScheme: "Choose the entry you're preparing for." }));
      document.querySelector<HTMLInputElement>('input[name="entryScheme"]')?.focus();
      return;
    }
    goTo(2);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (part === 1) return nextPart();
    setPending(true);
    setMessage(null);
    const result = await safeAction(savePreferencesAction({ ...values, dailyStudyMinutes: values.dailyStudyMinutes ? Number(values.dailyStudyMinutes) : null }));
    if (!result.ok) {
      setPending(false);
      const fieldErrors = (result.fieldErrors ?? {}) as Errors;
      setErrors(fieldErrors);
      setMessage(result.error?.message ?? "We couldn't save that. Please try again.");
      if (PART_ONE.some((k) => fieldErrors[k])) goTo(1);
      return;
    }
    setErrors({});
    router.push(next);
  }

  const labelClass = "text-[15px] font-semibold text-ink";
  const stepName = part === 1 ? "Your entry" : "Your routine";

  return (
    <div className="flex flex-col gap-5 md:gap-7">
      {/* Where you are: three ruled steps from tablet up, three bars on a phone. */}
      <ol aria-label="Setup steps" className="hidden grid-cols-3 border-t border-ink md:grid">
        {TRACKER.map((t, i) => {
          const n = i + 1;
          const done = n < part;
          const current = n === part;
          return (
            <li key={t.label} aria-current={current ? "step" : undefined} className="flex items-center gap-3 pt-3.5">
              <span aria-hidden="true" className="step-circle" data-size="sm" data-tone={done ? "done" : current ? undefined : "muted"}>
                {done ? <Check size={15} strokeWidth={2.4} /> : n}
              </span>
              <span className="flex flex-col">
                <span className={cn("text-[15px]", current ? "font-semibold text-ink" : "text-ink-secondary")}>{t.label}</span>
                <span className="text-[13px] text-ink-secondary">{done ? "Done" : current ? "In progress" : t.upcoming}</span>
              </span>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-col gap-2 md:gap-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <p className="eyebrow">
            Step {part} of 3 · {stepName}
          </p>
          <p className="text-[13px] text-ink-secondary md:hidden">{part === 1 ? "Next: your routine" : "Next: starting point"}</p>
        </div>
        <div aria-hidden="true" className="grid grid-cols-3 gap-1.5 md:hidden">
          {[1, 2, 3].map((n) => (
            <span key={n} className={cn("h-1 rounded-full", n <= part ? "bg-brand-accent" : "bg-hairline")} />
          ))}
        </div>
        <h1 ref={heading} tabIndex={-1} className="mt-2 text-[26px] leading-tight font-bold text-ink outline-none md:mt-0 md:text-[36px] md:leading-[1.2]">
          {part === 1 ? "Let's set up your preparation" : "How you'll prepare"}
        </h1>
        <p className="text-[15px] leading-relaxed text-ink-secondary md:text-[17px]">This shapes your roadmap. You can change it any time from your profile.</p>
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-[22px] rounded-panel border border-hairline bg-white px-4 py-5 md:gap-[26px] md:p-8">
        {message && (
          <p role="alert" className="rounded-control border border-danger-text px-3 py-2 text-[14px] text-danger-text">
            {message}
          </p>
        )}

        {part === 1 ? (
          <>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="pref-name" className={labelClass}>
                Your name
              </label>
              <input id="pref-name" autoComplete="name" value={values.fullName} onChange={(e) => set("fullName")(e.target.value)} className="field-input md:max-w-[420px]" {...aria("fullName")} />
              {err("fullName")}
            </div>

            <fieldset className="flex flex-col gap-2.5" aria-describedby={errors.entryScheme ? "pref-entryScheme-error" : undefined}>
              <legend className={cn(labelClass, "mb-2.5")}>Entry you&apos;re preparing for</legend>
              <div className="grid grid-cols-2 gap-2 md:grid-cols-4 md:gap-2.5">
                {(Object.keys(ENTRY_CARDS) as EntryScheme[]).map((key) => (
                  <label key={key} className="choice-card min-h-16 flex-col items-start justify-center gap-0.5 px-3 py-2 md:min-h-[68px] md:px-3.5 md:py-2.5" data-invalid={errors.entryScheme ? "true" : undefined}>
                    <input type="radio" name="entryScheme" value={key} checked={values.entryScheme === key} onChange={() => set("entryScheme")(key)} className="sr-only" />
                    <span className="text-[16px] font-semibold">{ENTRY_CARDS[key].code}</span>
                    <span className="text-[13px] leading-snug text-ink-secondary">{ENTRY_CARDS[key].desc}</span>
                  </label>
                ))}
              </div>
              {err("entryScheme")}
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="pref-date" className={labelClass}>
                Target SSB date <span className="font-normal text-ink-secondary">(optional)</span>
              </label>
              <input
                id="pref-date"
                type="date"
                value={values.targetSsbDate}
                onChange={(e) => set("targetSsbDate")(e.target.value)}
                className="field-input md:w-60"
                {...aria("targetSsbDate", "pref-date-hint")}
              />
              <p id="pref-date-hint" className="text-[13px] text-ink-secondary">
                Any date in the next two years. Leave it empty if you don&apos;t know yet.
              </p>
              {err("targetSsbDate")}
            </div>
          </>
        ) : (
          <>
            <fieldset className="flex flex-col gap-2.5">
              <legend className={cn(labelClass, "mb-2.5")}>Where you are now</legend>
              <div className="grid gap-2 md:grid-cols-3 md:gap-2.5">
                {Object.entries(PREPARATION_STAGES).map(([v, l]) => (
                  <label key={v} className="choice-card min-h-14 items-center gap-3 px-3.5 text-[15px] font-semibold" data-invalid={errors.preparationStage ? "true" : undefined}>
                    <input type="radio" name="preparationStage" value={v} checked={values.preparationStage === v} onChange={() => set("preparationStage")(v)} className="sr-only" />
                    <span aria-hidden="true" className="choice-dot" />
                    {l}
                  </label>
                ))}
              </div>
              {err("preparationStage")}
            </fieldset>

            <fieldset className="flex flex-col gap-2.5">
              <legend className={cn(labelClass, "mb-2.5")}>Time you can give each day</legend>
              <div className="flex flex-wrap gap-2.5">
                {STUDY_MINUTES.map((m) => (
                  <label key={m} data-shape="chip" className="choice-card min-h-11 items-center gap-2.5 px-4 text-[15px]" data-invalid={errors.dailyStudyMinutes ? "true" : undefined}>
                    <input
                      type="radio"
                      name="dailyStudyMinutes"
                      value={m}
                      checked={values.dailyStudyMinutes === String(m)}
                      onChange={() => set("dailyStudyMinutes")(String(m))}
                      className="sr-only"
                    />
                    <span aria-hidden="true" className="choice-dot" />
                    {minutesLabel(m)}
                  </label>
                ))}
              </div>
              {err("dailyStudyMinutes")}
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="pref-language" className={labelClass}>
                Preferred language
              </label>
              <select id="pref-language" value={values.preferredLanguage} onChange={(e) => set("preferredLanguage")(e.target.value)} className="field-input md:max-w-[420px]">
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi) — coming soon, English for now</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="pref-goals" className={labelClass}>
                Your goals <span className="font-normal text-ink-secondary">(optional)</span>
              </label>
              <textarea
                id="pref-goals"
                rows={3}
                maxLength={500}
                value={values.goals}
                onChange={(e) => set("goals")(e.target.value)}
                className="field-input resize-y"
                {...aria("goals", "pref-goals-hint")}
              />
              <p id="pref-goals-hint" className="text-[13px] text-ink-secondary">
                For example, the entry date you&apos;re aiming for or a test you find hard. Up to 500 characters.
              </p>
              {err("goals")}
            </div>
          </>
        )}

        {/* The one action: a bar pinned to the bottom on a phone, a ruled row on wider screens. */}
        <div className="fixed inset-x-0 bottom-0 z-10 flex gap-2.5 border-t border-hairline bg-white px-4 py-3 md:static md:items-center md:gap-4 md:border-(--rule) md:bg-transparent md:px-0 md:pt-[22px] md:pb-0">
          {part === 2 && (
            <Button type="button" variant="outline" size="primary" onClick={() => goTo(1)} disabled={pending} className="min-h-13 border-ink bg-white md:min-h-11 md:border-0 md:px-1.5 md:underline">
              <ArrowLeft aria-hidden="true" size={16} />
              Back
            </Button>
          )}
          <p className="hidden flex-1 text-[14px] text-ink-secondary md:block">
            {part === 1 ? "Next: how much time you have." : "Next: a short starting-point check. No timer, nothing to fail."}
          </p>
          <Button type="submit" size="primary" disabled={pending} aria-busy={pending} className="min-h-13 flex-1 px-7 text-[16px] md:flex-none">
            {part === 1 ? "Next" : pending ? "Saving…" : "Save and continue"}
            <ArrowRight aria-hidden="true" size={16} />
          </Button>
        </div>
      </form>
    </div>
  );
}
