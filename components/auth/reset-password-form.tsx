"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CircleAlert, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PasswordInput } from "@/components/ui/password-input";
import { establishRecoverySession, logIn, pendingInviteEmail, updatePassword } from "@/lib/api/auth";
import { postLoginPath } from "@/lib/auth/redirect";
import { validateNewPasswordForm } from "@/lib/auth/validation";
import { setFlash } from "@/lib/flash";

export const PASSWORD_UPDATED_MESSAGE = "Your password has been updated successfully.";

type FieldErrors = { password?: string; confirm?: string };

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [link, setLink] = useState<"checking" | "ready" | "invalid">("checking");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  // A ref, not state: a second click in the same tick must not submit twice.
  const submitting = useRef(false);

  // Nothing can be changed until the page has a real recovery session: the link is turned into one (and
  // verified by Supabase) here, and only a session that came from a reset or invite email counts.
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
    if (submitting.current) return;
    setErrorMessage(null);

    const problems = validateNewPasswordForm({ password, confirm });
    if (problems.password || problems.confirm) {
      setFieldErrors(problems);
      setStatus("idle");
      document.getElementById(problems.password ? "password" : "confirm-password")?.focus();
      return;
    }
    setFieldErrors({});

    submitting.current = true;
    setStatus("loading");
    try {
      const inviteEmail = await pendingInviteEmail();
      const result = await updatePassword(password);

      if (!result.ok) {
        const code = result.error?.code;
        const message = result.error?.message ?? "Something went wrong. Please try again.";
        if (code === "link_expired") {
          setLink("invalid");
          return;
        }
        setStatus("error");
        if (code === "weak_password" || code === "same_password" || code === "validation_error") {
          setFieldErrors({ password: code === "weak_password" ? `${message} Use at least 6 characters, and avoid common passwords.` : message });
          document.getElementById("password")?.focus();
        } else {
          setErrorMessage(message);
        }
        return;
      }

      // An invited person (e.g. a mentor) goes straight to their dashboard: log them in with the password they just
      // chose, through the same checks as the login page. If that fails they simply log in by hand.
      if (inviteEmail) {
        const signedIn = await logIn({ email: inviteEmail, password });
        if (signedIn.ok && signedIn.data) {
          router.push(postLoginPath(signedIn.data.role, null));
          return;
        }
      }

      // Only now that Supabase has changed the password: say so on the login page, where we are going.
      setFlash(PASSWORD_UPDATED_MESSAGE);
      router.push("/login?reason=password_updated");
    } finally {
      submitting.current = false;
    }
  }

  if (link === "checking") {
    return (
      <div className="glass-regular flex flex-col items-start gap-3 px-5 py-8 sm:px-9 sm:py-10" role="status">
        <h2 className="text-[26px] font-bold text-ink">Checking your reset link…</h2>
      </div>
    );
  }

  if (link === "invalid") {
    return (
      <div className="glass-regular flex flex-col items-start gap-3 px-5 py-8 sm:px-9 sm:py-10">
        <Clock aria-hidden="true" className="size-9 text-brand-accent" />
        <h2 className="text-[1.75rem] font-bold text-ink">This link has expired or was already used</h2>
        <p className="text-[15.5px] leading-relaxed text-ink-secondary">
          Reset and invite links work once and expire after an hour, and only the newest reset link works. If you opened this page without a link, there is nothing to reset here. Request a new link and open it from the newest email. If it still fails, open it in the same browser where you asked for it. For an invite, ask whoever invited you to send it again.
        </p>
        <Button asChild className="mt-2">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
        <Link href="/login" className="inline-flex min-h-11 items-center text-sm text-brand-accent hover:underline">
          Back to login
        </Link>
      </div>
    );
  }

  const loading = status === "loading";

  return (
    <div className="glass-regular flex flex-col gap-6 px-5 py-8 sm:px-9 sm:py-10">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">Reset password</p>
        <h2 className="text-[26px] font-bold text-ink sm:text-[30px]">Set a new password</h2>
        <p className="text-[15px] text-ink-secondary">Choose a password you don&apos;t use anywhere else.</p>
      </div>

      {status === "error" && errorMessage && (
        <Alert variant="destructive" role="alert" className="border-[#f0b8b2] bg-[#fdecea]">
          <CircleAlert aria-hidden="true" />
          <AlertDescription className="font-semibold">{errorMessage}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">New password</Label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            required
            aria-required="true"
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={["password-hint", fieldErrors.password ? "password-error" : null].filter(Boolean).join(" ")}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
            }}
            disabled={loading}
          />
          <p id="password-hint" className="text-[12.5px] text-ink-secondary">
            At least 6 characters.
          </p>
          {fieldErrors.password && (
            <p id="password-error" role="alert" className="text-[12.5px] font-semibold text-danger">
              {fieldErrors.password}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="confirm-password">Confirm password</Label>
          <PasswordInput
            id="confirm-password"
            autoComplete="new-password"
            required
            aria-required="true"
            aria-invalid={fieldErrors.confirm ? true : undefined}
            aria-describedby={fieldErrors.confirm ? "confirm-error" : undefined}
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              if (fieldErrors.confirm) setFieldErrors((f) => ({ ...f, confirm: undefined }));
            }}
            disabled={loading}
          />
          {fieldErrors.confirm && (
            <p id="confirm-error" role="alert" className="text-[12.5px] font-semibold text-danger">
              {fieldErrors.confirm}
            </p>
          )}
        </div>

        <Button type="submit" disabled={loading} aria-busy={loading} className="h-12 w-full text-base">
          {loading ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </div>
  );
}
