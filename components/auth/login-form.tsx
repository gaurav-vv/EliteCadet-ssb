"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CircleAlert, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { logIn } from "@/lib/api/auth";
import { validateLoginInput } from "@/lib/auth/validation";
import { postLoginPath } from "@/lib/auth/redirect";
import { setFlash } from "@/lib/flash";

export const LOGIN_SUCCESS_MESSAGE = "Logged in successfully!";

const REASON_MESSAGES: Record<string, string> = {
  login_required: "Please log in to continue.",
  link_invalid: "That link is invalid or has expired. Please log in again.",
  password_updated: "Your password has been updated successfully. Please log in with your new password.",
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
      // No router.refresh() after the push: it re-rendered the dashboard a second time (every query twice)
      // right after the push had fetched it fresh. Workspace pages are dynamic, so the push never reuses a
      // page cached before sign-in, and nothing rendered before sign-in depends on the session.
      // One-shot toast, shown by the workspace layout on the next screen.
      setFlash(LOGIN_SUCCESS_MESSAGE);
      router.push(postLoginPath(result.data!.role, redirectTo));
    } finally {
      submitting.current = false;
    }
  }

  return (
    <div className="glass-regular flex flex-col gap-6 px-5 py-8 sm:px-9 sm:py-10">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">Log in</p>
        <h2 className="text-[26px] font-bold text-ink sm:text-[30px]">Welcome back</h2>
        <p className="text-[15px] text-ink-secondary">Log in to continue your preparation.</p>
      </div>

      {reason && REASON_MESSAGES[reason] && (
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

      <p className="-mt-2 text-[12.5px] text-ink-secondary">Email and password are both required.</p>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            aria-required="true"
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={fieldErrors.email ? "email-error" : undefined}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((f) => ({ ...f, email: undefined }));
            }}
            disabled={status === "loading"}
          />
          {fieldErrors.email && (
            <p id="email-error" role="alert" className="flex items-center gap-1.5 text-[12.5px] font-semibold text-danger">
              <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
              {fieldErrors.email}
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link href="/forgot-password" className="text-[13px] font-semibold text-brand-accent hover:underline">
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
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((f) => ({ ...f, password: undefined }));
            }}
            disabled={status === "loading"}
          />
          {fieldErrors.password && (
            <p id="password-error" role="alert" className="flex items-center gap-1.5 text-[12.5px] font-semibold text-danger">
              <CircleAlert aria-hidden="true" className="size-3.5 shrink-0" />
              {fieldErrors.password}
            </p>
          )}
        </div>
        <Button type="submit" disabled={status === "loading"} aria-busy={status === "loading"} className="h-12 w-full text-base">
          {status === "loading" ? "Logging in…" : "Log in"}
        </Button>
      </form>

      <p className="text-center text-sm text-ink-secondary">
        Don&apos;t have an account?{" "}
        <Link href="/signup" className="text-brand-accent hover:underline">
          Sign up
        </Link>
      </p>
    </div>
  );
}
