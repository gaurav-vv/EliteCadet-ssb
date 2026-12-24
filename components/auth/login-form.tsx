"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AuthCard, AuthHeader, Rule } from "@/components/auth/auth-shell";
import { logIn } from "@/lib/api/auth";
import { validateLoginInput } from "@/lib/auth/validation";
import { postLoginPath } from "@/lib/auth/redirect";

const REASON_MESSAGES: Record<string, string> = {
  login_required: "Please log in to continue.",
  link_invalid: "That link is invalid or has expired. Please log in again.",
  password_updated: "Your password has been updated. Please log in.",
  account_suspended: "This account has been suspended. Contact your academy or the platform team for help.",
  academy_suspended: "Your academy's access is paused. Contact your academy or the platform team for help.",
  account_unavailable: "We couldn't load your account right now. Please try again in a few minutes.",
  profile_missing: "Your account isn't fully set up. Contact your academy or the platform team for help.",
};

interface LoginFormProps {
  redirectTo?: string;
  reason?: string;
}

export function LoginForm({ redirectTo, reason }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  // A ref, not state: a second click in the same tick must not start a second login.
  const submitting = useRef(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    setErrorMessage(null);

    // Quick, specific answers next to the fields. The password is only checked for being present: the
    // real rule is whatever Supabase Auth says about the account.
    const problems = validateLoginInput({ email: email.trim(), password });
    if (Object.keys(problems).length > 0) {
      setFieldErrors(problems);
      setStatus("idle");
      document.getElementById(problems.email ? "email" : "password")?.focus();
      return;
    }
    setFieldErrors({});

    submitting.current = true;
    setStatus("loading");
    try {
      const result = await logIn({ email: email.trim(), password });

      if (!result.ok) {
        setStatus("error");
        setErrorMessage(result.error?.message ?? "Something went wrong. Please try again.");
        return;
      }

      // A `next` the role can't open (or an unsafe one) falls back to the
      // role's dashboard, so login never bounces straight to /forbidden.
      router.push(postLoginPath(result.data!.role, redirectTo));
      router.refresh();
    } finally {
      submitting.current = false;
    }
  }

  return (
    <AuthCard>
      <AuthHeader eyebrow="Log in" title="Welcome back" id="login-title">
        <p>Log in to continue your preparation.</p>
      </AuthHeader>

      {reason && REASON_MESSAGES[reason] && (
        <Alert>
          <AlertDescription>{REASON_MESSAGES[reason]}</AlertDescription>
        </Alert>
      )}

      {status === "error" && errorMessage && (
        <Alert variant="destructive">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} aria-labelledby="login-title" aria-describedby="login-required" className="flex flex-col gap-[18px]" noValidate>
        <p id="login-required" className="text-[14px] text-ink-secondary">
          Email and password are both required.
        </p>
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
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            className="field-input"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
            }}
            disabled={status === "loading"}
          />
          {fieldErrors.email && (
            <p id="email-error" role="alert" className="text-[14px] text-danger-text">
              {fieldErrors.email}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password" className="text-[15px] font-semibold text-ink">
              Password
            </Label>
            <Link href="/forgot-password" className="inline-flex min-h-11 items-center text-[15px] font-semibold text-brand-accent hover:underline">
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            aria-required="true"
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={fieldErrors.password ? "password-error" : undefined}
            className="field-input"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
            }}
            disabled={status === "loading"}
          />
          {fieldErrors.password && (
            <p id="password-error" role="alert" className="text-[14px] text-danger-text">
              {fieldErrors.password}
            </p>
          )}
        </div>
        <Button type="submit" size="primary" className="mt-1 min-h-13 w-full text-[17px]" disabled={status === "loading"} aria-busy={status === "loading"}>
          {status === "loading" ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <Rule />
      <div className="flex flex-col gap-2 text-[15px] leading-normal text-ink-secondary">
        <p>
          New to EliteCadet?{" "}
          <Link href="/signup" className="font-semibold text-brand-accent hover:underline">
            Create an account
          </Link>
        </p>
        <p>Added by your academy? Open the invite link they sent you to set your password first.</p>
      </div>
    </AuthCard>
  );
}
