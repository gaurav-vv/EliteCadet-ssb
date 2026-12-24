"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { submitDemoRequestAction } from "@/lib/actions/demo-requests";
import "@/styles/t123-public.css";
import type { DemoFieldErrors } from "@/lib/server/demo-requests/validation";
import { DEMO_INTEREST_LABELS, type DemoInterest, type DemoRequestInput } from "@/types/demo-requests";

const INTERESTS = Object.keys(DEMO_INTEREST_LABELS) as DemoInterest[];

export function DemoRequestForm({ initialInterest }: { initialInterest: DemoInterest }) {
  const [values, setValues] = useState<DemoRequestInput>({
    fullName: "",
    email: "",
    phone: "",
    organisation: "",
    interest: initialInterest,
    message: "",
  });
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<DemoFieldErrors>({});

  const set = (key: keyof DemoRequestInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("sending");
    setErrorMessage(null);
    setFieldErrors({});
    try {
      const result = await submitDemoRequestAction(values);
      if (result.ok) {
        setStatus("sent");
        return;
      }
      setFieldErrors(result.fieldErrors ?? {});
      setErrorMessage(result.error?.message ?? "We couldn't send your request. Please try again.");
    } catch {
      setErrorMessage("We couldn't reach the server. Check your connection and try again.");
    }
    setStatus("error");
  }

  if (status === "sent") {
    return (
      <section role="status" aria-labelledby="demo-done" className="flex flex-col items-start gap-3 rounded-panel border border-hairline bg-white px-4 py-6 sm:gap-3.5 sm:p-10">
        <p className="eyebrow flex items-center gap-2">
          <CircleCheck aria-hidden="true" size={18} strokeWidth={2} />
          Request sent
        </p>
        <h2 id="demo-done" className="text-[21px] leading-snug font-bold text-ink sm:text-[26px]">
          Thanks — your request has been sent
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-secondary sm:text-[16px]">We&apos;ll contact you at {values.email} to arrange your demo.</p>
        <Button asChild size="primary" variant="outline" className="mt-1.5 w-full border-brand-accent bg-white text-brand-accent sm:w-fit">
          <Link href="/">Back to home</Link>
        </Button>
      </section>
    );
  }

  const sending = status === "sending";
  const optional = <span className="font-normal text-ink-secondary">(optional)</span>;
  const field = (key: keyof DemoRequestInput, label: React.ReactNode, input: React.ReactNode, hint?: string) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`demo-${key}`} className="text-[15px] font-semibold text-ink">
        {label}
      </label>
      {input}
      {hint && (
        <p id={`demo-${key}-hint`} className="text-[13px] text-ink-secondary">
          {hint}
        </p>
      )}
      {fieldErrors[key] && (
        <p id={`demo-${key}-error`} className="text-[14px] text-danger-text">
          {fieldErrors[key]}
        </p>
      )}
    </div>
  );
  const inputProps = (key: keyof DemoRequestInput, hint?: boolean) => ({
    id: `demo-${key}`,
    name: key,
    value: values[key],
    onChange: set(key),
    disabled: sending,
    className: "field-input",
    "aria-invalid": fieldErrors[key] ? true : undefined,
    "aria-describedby": [hint ? `demo-${key}-hint` : null, fieldErrors[key] ? `demo-${key}-error` : null].filter(Boolean).join(" ") || undefined,
  });

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="demo-form-title"
      className="flex flex-col gap-5 rounded-panel border border-hairline bg-white px-4 py-[22px] sm:gap-[22px] sm:p-9"
    >
      <div className="flex flex-col gap-1.5">
        <p className="label-muted hidden sm:block">Your details</p>
        <h2 id="demo-form-title" className="text-[21px] font-bold text-ink sm:text-[24px]">
          Tell us about you
        </h2>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-control border border-danger-text px-3 py-2 text-[14px] text-danger-text">
          {errorMessage}
        </p>
      )}

      <fieldset className="flex flex-col gap-2.5" disabled={sending}>
        <legend className="mb-2.5 text-[15px] font-semibold text-ink">I&apos;m interested as</legend>
        <div className="grid gap-2 lg:grid-cols-3 lg:gap-2.5">
          {INTERESTS.map((interest) => (
            <label key={interest} className="choice-card min-h-13 items-center gap-3 px-3.5 py-3 text-[15px] leading-snug lg:min-h-[76px] lg:items-start">
              <input
                type="radio"
                name="interest"
                value={interest}
                checked={values.interest === interest}
                onChange={() => setValues((v) => ({ ...v, interest }))}
                className="sr-only"
              />
              <span aria-hidden="true" className="choice-dot lg:mt-px" />
              {DEMO_INTEREST_LABELS[interest]}
            </label>
          ))}
        </div>
        {fieldErrors.interest && <p className="text-[14px] text-danger-text">{fieldErrors.interest}</p>}
      </fieldset>

      <div className="grid gap-5 lg:grid-cols-2">
        {field("fullName", "Full name", <input {...inputProps("fullName")} autoComplete="name" required />)}
        {field("email", "Email", <input {...inputProps("email")} type="email" autoComplete="email" required />)}
        {field("phone", <>Phone {optional}</>, <input {...inputProps("phone")} type="tel" autoComplete="tel" />)}
        {field(
          "organisation",
          <>Academy or institution {values.interest === "academy" ? <span className="font-normal text-ink-secondary">(required)</span> : optional}</>,
          <input {...inputProps("organisation")} autoComplete="organization" required={values.interest === "academy"} />,
        )}
      </div>
      {field("message", <>Anything we should know? {optional}</>, <textarea {...inputProps("message", true)} rows={4} className="field-input resize-y" />, "Up to 1,000 characters.")}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-[18px]">
        <Button type="submit" size="primary" className="min-h-13 px-7 text-[16px]" disabled={sending} aria-busy={sending}>
          {sending ? "Sending…" : "Request demo"}
        </Button>
        <p className="text-[14px] text-ink-secondary">
          We only use these details to arrange your demo.{" "}
          <Link href="/privacy" className="text-brand-accent underline">
            Privacy notice
          </Link>
        </p>
      </div>
    </form>
  );
}
