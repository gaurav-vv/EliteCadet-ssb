"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CircleAlert, Info, MailCheck } from "lucide-react";
import { Toast } from "@/components/academy/shared/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LocalMailboxNote } from "@/components/auth/local-mailbox-note";
import { requestPasswordReset } from "@/lib/api/auth";
import { validateEmail } from "@/lib/auth/validation";

const REASON_MESSAGES: Record<string, string> = {
  link_invalid: "That reset link is invalid, expired or already used. Request a new one below.",
};

export const RESET_SENT_TOAST = "If that email is registered, a reset link is on its way.";
const TOAST_MS = 7000;

export function ForgotPasswordForm({ reason }: { reason?: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [toast, setToast] = useState(false);
  // A ref, not state: a second click in the same tick must not send a second email.
  const submitting = useRef(false);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(false), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    setErrorMessage(null);

    // A quick answer next to the field. requestPasswordReset checks again before anything is sent.
    const invalid = validateEmail(email);
    if (invalid) {
      setEmailError(invalid);
      setStatus("idle");
      document.getElementById("email")?.focus();
      return;
    }
    setEmailError(null);

    submitting.current = true;
    setStatus("loading");
    try {
      const result = await requestPasswordReset(email.trim());

      if (!result.ok) {
        setStatus("error");
        setErrorMessage(result.error?.message ?? "Something went wrong. Please try again.");
        return;
      }

      // Only after Supabase accepted the request. The wording never says whether the address has an account.
      setStatus("sent");
      setToast(true);
    } finally {
      submitting.current = false;
    }
  }

  if (status === "sent") {
    return (
      <>
        <div className="glass-regular flex flex-col items-start gap-3 px-5 py-8 sm:px-9 sm:py-10">
          <MailCheck aria-hidden="true" className="size-9 text-brand-accent" />
          <h1 className="text-[1.75rem] font-bold text-ink">Check your email</h1>
          <p className="text-base leading-relaxed text-ink-secondary">
            If an account exists for <strong className="text-ink">{email.trim()}</strong>, we&apos;ve sent a link to reset your password. The link works once and expires after an hour.
          </p>
          <LocalMailboxNote />
          <Button asChild variant="outline" className="mt-2">
            <Link href="/login">Back to log in</Link>
          </Button>
        </div>
        {toast && <Toast message={RESET_SENT_TOAST} tone="success" onDismiss={() => setToast(false)} />}
      </>
    );
  }

  return (
    <div className="glass-regular flex flex-col gap-6 px-5 py-8 sm:px-9 sm:py-10">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">Forgot password</p>
        <h2 className="text-[26px] font-bold text-ink sm:text-[30px]">Reset your password</h2>
        <p className="text-[15px] text-ink-secondary">Enter your email and we&apos;ll send you a reset link.</p>
      </div>

      {reason && REASON_MESSAGES[reason] && status !== "error" && (
        <Alert className="border-[#c4d8cb] bg-[#eef4f0] text-brand-accent">
          <Info aria-hidden="true" />
          <AlertDescription className="font-semibold text-brand-accent">{REASON_MESSAGES[reason]}</AlertDescription>
        </Alert>
      )}

      {status === "error" && errorMessage && (
        <Alert variant="destructive" role="alert" className="border-[#f0b8b2] bg-[#fdecea]">
          <CircleAlert aria-hidden="true" />
          <AlertDescription className="font-semibold">{errorMessage}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            aria-required="true"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "email-error" : undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(null);
            }}
            disabled={status === "loading"}
          />
          {emailError && (
            <p id="email-error" role="alert" className="text-[12.5px] font-semibold text-danger">
              {emailError}
            </p>
          )}
        </div>
        <Button type="submit" disabled={status === "loading"} aria-busy={status === "loading"} className="h-12 w-full text-base">
          {status === "loading" ? "Sending…" : "Send reset link"}
        </Button>
      </form>

      <p className="text-center text-sm text-ink-secondary">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-brand-accent hover:underline">
          Back to log in
        </Link>
      </p>
    </div>
  );
}
