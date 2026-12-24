"use client";

import { useState } from "react";
import Link from "next/link";
import { Check, CircleAlert, CircleCheck, Landmark, UserRound, Users } from "lucide-react";
import { submitDemoRequestAction } from "@/lib/actions/demo-requests";
import type { DemoFieldErrors } from "@/lib/server/demo-requests/validation";
import { DEMO_INTEREST_LABELS, type DemoInterest, type DemoRequestInput } from "@/types/demo-requests";

const INTERESTS = Object.keys(DEMO_INTEREST_LABELS) as DemoInterest[];
const INTEREST_ICONS = { student: UserRound, mentor: Users, academy: Landmark } as const;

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
      <div role="status" className="glass-regular flex flex-col items-start gap-3 p-6 sm:p-10">
        <CircleCheck aria-hidden="true" className="size-9 text-brand-accent" />
        <h1 className="text-[1.75rem] font-bold text-ink">Thanks, your request has been sent</h1>
        <p className="text-base leading-relaxed text-ink-secondary">
          We&apos;ll contact you at <strong className="text-ink">{values.email}</strong> to arrange your demo.
        </p>
        <Link href="/" className="site-btn site-btn-secondary mt-2">
          Back to home
        </Link>
      </div>
    );
  }

  const sending = status === "sending";
  const field = (key: keyof DemoRequestInput, label: string, input: React.ReactNode) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`demo-${key}`} className="text-sm font-semibold text-ink">
        {label}
      </label>
      {input}
      {fieldErrors[key] && (
        <p id={`demo-${key}-error`} className="flex items-center gap-1.5 text-[12.5px] font-semibold text-danger">
          <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
          {fieldErrors[key]}
        </p>
      )}
    </div>
  );
  const inputProps = (key: keyof DemoRequestInput) => ({
    id: `demo-${key}`,
    name: key,
    value: values[key],
    onChange: set(key),
    disabled: sending,
    className: "site-input",
    "aria-invalid": fieldErrors[key] ? true : undefined,
    "aria-describedby": fieldErrors[key] ? `demo-${key}-error` : undefined,
  });

  return (
    <form onSubmit={handleSubmit} noValidate className="glass-regular flex flex-col gap-5 px-5 py-8 sm:px-9 sm:py-10">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">Your details</p>
        <h2 className="text-[26px] font-bold text-ink sm:text-[30px]">Tell us about yourself</h2>
        <p className="text-[15px] text-ink-secondary">We&apos;ll get in touch to walk you through the platform.</p>
      </div>

      {errorMessage && (
        <p role="alert" className="flex items-center gap-2.5 rounded-lg border border-[#f0b8b2] bg-[#fdecea] px-3.5 py-3 text-sm font-semibold text-danger">
          <CircleAlert aria-hidden="true" className="size-[18px] shrink-0" />
          {errorMessage}
        </p>
      )}

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2 text-sm font-semibold text-ink">I&apos;m interested as</legend>
        {INTERESTS.map((interest) => {
          const Icon = INTEREST_ICONS[interest];
          const selected = values.interest === interest;
          return (
            <label key={interest} data-active={selected} className="role-card flex min-h-11 cursor-pointer items-center gap-3 rounded-[var(--radius-card)] p-3.5">
              <input
                type="radio"
                name="interest"
                value={interest}
                checked={selected}
                onChange={() => setValues((v) => ({ ...v, interest }))}
                disabled={sending}
                className="sr-only"
              />
              <span aria-hidden="true" className="role-card-icon flex size-9 shrink-0 items-center justify-center rounded-full text-brand-accent">
                <Icon className="size-5" />
              </span>
              <span className="flex-1 text-[15px] font-bold text-ink">{DEMO_INTEREST_LABELS[interest]}</span>
              <span aria-hidden="true" className="role-card-dot flex size-[22px] shrink-0 items-center justify-center rounded-full">
                {selected && <Check className="size-3 text-white" strokeWidth={3} />}
              </span>
            </label>
          );
        })}
        {fieldErrors.interest && (
          <p className="flex items-center gap-1.5 text-[12.5px] font-semibold text-danger">
            <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
            {fieldErrors.interest}
          </p>
        )}
      </fieldset>

      {field("fullName", "Full name", <input {...inputProps("fullName")} autoComplete="name" required />)}
      {field("email", "Email", <input {...inputProps("email")} type="email" autoComplete="email" required />)}
      {field("phone", "Phone (optional)", <input {...inputProps("phone")} type="tel" autoComplete="tel" />)}
      {field(
        "organisation",
        values.interest === "academy" ? "Academy or institution" : "Academy or institution (optional)",
        <input {...inputProps("organisation")} autoComplete="organization" required={values.interest === "academy"} />,
      )}
      {field("message", "Anything we should know? (optional)", <textarea {...inputProps("message")} rows={4} />)}

      <button type="submit" className="site-btn site-btn-primary h-12 w-full text-base" disabled={sending}>
        {sending ? "Sending…" : "Request Demo"}
      </button>
    </form>
  );
}
