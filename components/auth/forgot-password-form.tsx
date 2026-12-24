"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LocalMailboxNote } from "@/components/auth/local-mailbox-note";
import { AuthCard, AuthHeader, ManualSteps, Rule } from "@/components/auth/auth-shell";
import { requestPasswordReset } from "@/lib/api/auth";

const REASON_MESSAGES: Record<string, string> = {
  link_invalid: "That reset link is invalid, expired or already used. Request a new one below.",
};

export function ForgotPasswordForm({ reason }: { reason?: string }) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "sent" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("loading");
    setErrorMessage(null);

    const result = await requestPasswordReset(email);

    if (!result.ok) {
      setStatus("error");
      setErrorMessage(result.error?.message ?? "Something went wrong. Please try again.");
      return;
    }

    setStatus("sent");
  }

  if (status === "sent") {
    return (
      <AuthCard>
        <AuthHeader eyebrow="Link sent" title="Check your email">
          <p>
            If an account exists for <span className="font-semibold text-ink">{email}</span>, we&apos;ve sent a link to reset your password.
          </p>
        </AuthHeader>
        <ManualSteps
          label="What to do now"
          steps={[
            { title: "Open the newest email from EliteCadet", detail: "Not there? Check your spam folder." },
            { title: "Choose a new password" },
            { title: "Log in with it" },
          ]}
        />
        <p className="text-[15px] leading-relaxed text-ink-secondary">The link works once and expires after an hour. Open it in this same browser.</p>
        <LocalMailboxNote />
        <Button asChild size="primary" variant="outline" className="w-full">
          <Link href="/login">Back to log in</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <AuthHeader eyebrow="Forgot password" title="Reset your password" id="forgot-title">
        <p>Enter the email you signed up with. We&apos;ll send you a link to choose a new password.</p>
      </AuthHeader>

      {reason && REASON_MESSAGES[reason] && status !== "error" && (
        <Alert>
          <AlertDescription>{REASON_MESSAGES[reason]}</AlertDescription>
        </Alert>
      )}

      {status === "error" && errorMessage && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} aria-labelledby="forgot-title" className="flex flex-col gap-[18px]" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className="text-[15px] font-semibold text-ink">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            aria-required="true"
            className="field-input"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === "loading"}
          />
        </div>
        <Button type="submit" size="primary" className="min-h-13 w-full text-[17px]" disabled={status === "loading"} aria-busy={status === "loading"}>
          {status === "loading" ? "Sending…" : "Send reset link"}
        </Button>
      </form>

      <Rule />
      <p className="text-[15px] text-ink-secondary">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-brand-accent hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
