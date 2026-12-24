"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { savePreferencesAction } from "@/lib/actions/student";
import { ENTRY_SCHEMES, PREPARATION_STAGES, STUDY_MINUTES, type PreferencesInput, type StudentPreferences } from "@/types/student";
import { safeAction } from "@/lib/utils/safe-action";

type Errors = Partial<Record<keyof PreferencesInput, string>>;

// The profile page's preferences form (PRD §9.1–9.2), in three numbered parts
// (Field Manual, T123): saved to the account, editable any time. /onboarding now
// uses components/onboarding/onboarding-form.tsx with the same save action;
// "onboarding" mode still works for any caller that wants it (goes to `next`).
export function PreferencesForm({ initial, mode, next }: { initial: StudentPreferences; mode: "onboarding" | "profile"; next?: string }) {
  const router = useRouter();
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
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof values) => (v: string) => setValues((s) => ({ ...s, [k]: v }));
  const err = (k: keyof PreferencesInput) =>
    errors[k] ? (
      <p id={`pref-${k}-error`} role="alert" className="text-[13px] text-danger-text">
        {errors[k]}
      </p>
    ) : null;
  const aria = (k: keyof PreferencesInput) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `pref-${k}-error` : undefined });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setMessage(null);
    const result = await safeAction(savePreferencesAction({ ...values, dailyStudyMinutes: values.dailyStudyMinutes ? Number(values.dailyStudyMinutes) : null }));
    setPending(false);
    if (!result.ok) {
      setErrors(result.fieldErrors ?? {});
      setMessage({ ok: false, text: result.error?.message ?? "We couldn't save that. Please try again." });
      return;
    }
    setErrors({});
    if (mode === "onboarding") router.push(next ?? "/student");
    else {
      setMessage({ ok: true, text: "Saved. Your plan now uses these details." });
      router.refresh();
    }
  }

  return (
    <form onSubmit={submit} noValidate className="ruled flex flex-col">
      <fieldset className="flex flex-col gap-5 pb-6">
        <legend className="label-muted mb-4">1 · About you</legend>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="pref-name">Your name</Label>
          <Input id="pref-name" value={values.fullName} onChange={(e) => set("fullName")(e.target.value)} className="min-h-11" {...aria("fullName")} />
          {err("fullName")}
        </div>
      </fieldset>
      <fieldset className="py-6">
        <legend className="label-muted mb-4">2 · Your SSB</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pref-scheme">Entry you&apos;re preparing for</Label>
            <Select value={values.entryScheme} onValueChange={set("entryScheme")}>
              <SelectTrigger id="pref-scheme" className="min-h-11" {...aria("entryScheme")}>
                <SelectValue placeholder="Choose an entry" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(ENTRY_SCHEMES).map(([v, l]) => (
                  <SelectItem key={v} value={v}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {err("entryScheme")}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pref-date">
              Target SSB date <span className="font-normal text-ink-secondary">· Optional</span>
            </Label>
            <Input id="pref-date" type="date" value={values.targetSsbDate} onChange={(e) => set("targetSsbDate")(e.target.value)} className="min-h-11" {...aria("targetSsbDate")} />
            {err("targetSsbDate")}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pref-stage">Where you are now</Label>
            <Select value={values.preparationStage} onValueChange={set("preparationStage")}>
              <SelectTrigger id="pref-stage" className="min-h-11" {...aria("preparationStage")}>
                <SelectValue placeholder="Choose one" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(PREPARATION_STAGES).map(([v, l]) => (
                  <SelectItem key={v} value={v}>
                    {l}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {err("preparationStage")}
          </div>
        </div>
      </fieldset>
      <fieldset className="py-6">
        <legend className="label-muted mb-4">3 · Your day</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pref-minutes">Time you can give each day</Label>
            <Select value={values.dailyStudyMinutes} onValueChange={set("dailyStudyMinutes")}>
              <SelectTrigger id="pref-minutes" className="min-h-11" {...aria("dailyStudyMinutes")}>
                <SelectValue placeholder="Choose a time" />
              </SelectTrigger>
              <SelectContent>
                {STUDY_MINUTES.map((m) => (
                  <SelectItem key={m} value={String(m)}>
                    {m < 60 ? `${m} minutes` : `${m / 60} hour${m > 60 ? "s" : ""}`}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {err("dailyStudyMinutes")}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="pref-language">Preferred language</Label>
            <Select value={values.preferredLanguage} onValueChange={set("preferredLanguage")}>
              <SelectTrigger id="pref-language" className="min-h-11">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="en">English</SelectItem>
                <SelectItem value="hi">हिन्दी (Hindi) — coming soon, English for now</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5 sm:col-span-2">
            <Label htmlFor="pref-goals">
              Your goals <span className="font-normal text-ink-secondary">· Optional · up to 500 characters</span>
            </Label>
            <Textarea id="pref-goals" value={values.goals} onChange={(e) => set("goals")(e.target.value)} maxLength={500} className="min-h-20" {...aria("goals")} />
            {err("goals")}
          </div>
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-3 pt-6">
        <Button type="submit" size="primary" disabled={pending} aria-busy={pending} className="min-h-12">
          {pending ? "Saving…" : mode === "onboarding" ? "Continue" : "Save changes"}
        </Button>
        {message && (
          <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-[14px] text-ink" : "text-[14px] text-danger-text"}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
