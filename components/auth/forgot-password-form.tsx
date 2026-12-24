"use client";

import { useState } from "react";
import Link from "next/link";
import { CircleAlert, Info, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { LocalMailboxNote } from "@/components/auth/local-mailbox-note";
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
      <div role="status" className="glass-regular flex flex-col items-start gap-3 px-5 py-8 sm:px-9 sm:py-10">
        <MailCheck aria-hidden="true" className="size-9 text-brand-accent" />
        <h1 className="text-[1.75rem] font-bold text-ink">Check your email</h1>
        <p className="text-base leading-relaxed text-ink-secondary">
          If an account exists for <strong className="text-ink">{email}</strong>, we&apos;ve sent a link to reset your password.
        </p>
        <LocalMailboxNote />
        <Button asChild variant="outline" className="mt-2">
          <Link href="/login">Back to log in</Link>
        </Button>
      </div>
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
        <Alert variant="destructive" className="border-[#f0b8b2] bg-[#fdecea]">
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
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={status === "loading"}
          />
        </div>
        <Button type="submit" disabled={status === "loading"} className="h-12 w-full text-base">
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
