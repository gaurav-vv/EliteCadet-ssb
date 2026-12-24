"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Clock } from "lucide-react";
import { AuthCard, AuthHeader } from "@/components/auth/auth-shell";
import { establishRecoverySession, updatePassword } from "@/lib/api/auth";

const EXPIRED_REASONS = [
  "Reset and invite links work once and expire after an hour.",
  "Only the newest reset link works, so open the latest email.",
  "If it still fails, open it in the browser where you asked for it.",
];

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [link, setLink] = useState<"checking" | "ready" | "invalid">("checking");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    establishRecoverySession()
      .then((result) => {
        if (!cancelled) setLink(result);
      })
      .catch(() => {
        if (!cancelled) setLink("invalid");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("loading");
    setErrorMessage(null);

    const result = await updatePassword(password);

    if (!result.ok) {
      if (result.error?.code === "link_expired") {
        setLink("invalid");
        return;
      }
      setStatus("error");
      setErrorMessage(result.error?.message ?? "Something went wrong. Please try again.");
      return;
    }

    router.push("/login?reason=password_updated");
  }

  if (link === "checking") {
    return (
      <AuthCard role="status">
        <AuthHeader eyebrow="New password" title="Checking your reset link…" />
      </AuthCard>
    );
  }

  if (link === "invalid") {
    return (
      <AuthCard>
        <AuthHeader eyebrow="Link expired" title="This link has expired or was already used">
          <p>Nothing is wrong with your account. Ask for a fresh link and use it straight away.</p>
        </AuthHeader>
        <ul aria-label="Why this happens" className="flex flex-col border-t border-(--rule)">
          {EXPIRED_REASONS.map((reason) => (
            <li key={reason} className="flex gap-3 border-b border-(--rule) py-3.5 text-[15px] leading-normal text-ink">
              <Clock aria-hidden="true" size={18} strokeWidth={1.8} className="mt-0.5 shrink-0" />
              <span>{reason}</span>
            </li>
          ))}
        </ul>
        <Button asChild size="primary" className="min-h-13 w-full text-[17px]">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
        <p className="text-[15px] leading-relaxed text-ink-secondary">Came from an invite? Ask whoever invited you to send the link again.</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <AuthHeader eyebrow="New password" title="Choose a new password" id="reset-title">
        <p>You&apos;ll use it to log in from now on.</p>
      </AuthHeader>

      {status === "error" && errorMessage && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-[18px]" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password" className="text-[15px] font-semibold text-ink">
            New password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            aria-required="true"
            aria-describedby="password-hint"
            className="field-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={status === "loading"}
          />
          <p id="password-hint" className="text-[14px] text-ink-secondary">
            At least 8 characters.
          </p>
        </div>
        <Button type="submit" size="primary" className="min-h-13 w-full text-[17px]" disabled={status === "loading"} aria-busy={status === "loading"}>
          {status === "loading" ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </AuthCard>
  );
}
