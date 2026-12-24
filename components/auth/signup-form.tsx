"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AuthCard, AuthHeader, AuthNote, ManualSteps, Rule } from "@/components/auth/auth-shell";
import { signUp } from "@/lib/api/auth";
import { validateSignupInput } from "@/lib/auth/validation";
import { setFlash } from "@/lib/flash";
import type { Role } from "@/types/auth";

type SignupRole = Extract<Role, "student" | "academy_admin">;
type FieldName = "fullName" | "academyName" | "email" | "password";

export const SIGNUP_SUCCESS_MESSAGE = "Your account has been created successfully!";
export const PASSWORD_HINT = "At least 8 characters.";

const ROLE_CHOICES: { role: SignupRole; title: string; text: string }[] = [
  { role: "student", title: "A student", text: "Practise for the SSB with feedback and mentor guidance." },
  { role: "academy_admin", title: "Running an academy", text: "Set up your academy, then add your students and mentors." },
];

// Order the fields appear in, so the first invalid one gets the focus.
const FIELD_ORDER: FieldName[] = ["fullName", "academyName", "email", "password"];

// initialRole only preselects the toggle (e.g. /signup?as=academy from the
// landing page); the server still decides the role (0005 handle_new_user).
export function SignupForm({ initialRole = "student" }: { initialRole?: SignupRole } = {}) {
  const router = useRouter();
  const [role, setRole] = useState<SignupRole>(initialRole);
  const [fullName, setFullName] = useState("");
  const [academyName, setAcademyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error" | "confirm">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldName, string>>>({});
  // A ref, not state: a second click in the same tick must not start a second sign-up.
  const submitting = useRef(false);

  function clearError(field: FieldName) {
    setFieldErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function focusFirst(errors: Partial<Record<FieldName, string>>) {
    const first = FIELD_ORDER.find((f) => errors[f]);
    if (first) document.getElementById(first)?.focus();
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    setErrorMessage(null);

    const input = { email: email.trim(), password, fullName: fullName.trim(), role, academyName: role === "academy_admin" ? academyName.trim() : undefined };
    // Checked here for a quick, specific answer; Supabase Auth and the database enforce their own rules
    // again, and anything they refuse comes back below.
    const problems = validateSignupInput(input) as Partial<Record<FieldName, string>>;
    if (Object.keys(problems).length > 0) {
      setFieldErrors(problems);
      setStatus("idle");
      focusFirst(problems);
      return;
    }
    setFieldErrors({});

    submitting.current = true;
    setStatus("loading");
    try {
      const result = await signUp(input);

      if (!result.ok) {
        const code = result.error?.code;
        const message = result.error?.message ?? "Something went wrong. Please try again.";
        setStatus("error");
        if (code === "email_in_use") {
          setFieldErrors({ email: message });
          focusFirst({ email: message });
        } else if (code === "weak_password") {
          const weak = `${message} Use at least 8 characters, and avoid common passwords.`;
          setFieldErrors({ password: weak });
          focusFirst({ password: weak });
        } else {
          setErrorMessage(message);
        }
        return;
      }

      if (result.data?.needsConfirmation) {
        setStatus("confirm");
        return;
      }

      // Only now, after the account really exists: tell the user on the next screen.
      setFlash(SIGNUP_SUCCESS_MESSAGE);
      router.push(role === "academy_admin" ? "/academy" : "/onboarding");
      router.refresh();
    } finally {
      submitting.current = false;
    }
  }

  const loading = status === "loading";

  if (status === "confirm") {
    return (
      <AuthCard>
        <AuthNote icon="done" role="status">
          {SIGNUP_SUCCESS_MESSAGE}
        </AuthNote>
        <AuthHeader eyebrow="One more step" title="Confirm your email">
          <p>
            We&apos;ve sent a link to <span className="font-semibold text-ink">{email.trim()}</span>. Nothing else to do until you open it.
          </p>
        </AuthHeader>
        <ManualSteps
          label="What to do now"
          steps={[
            { title: "Open the email from EliteCadet", detail: "Not there? Check your spam folder." },
            { title: "Tap the confirmation link in it" },
            { title: "You're logged in and can start" },
          ]}
        />
        <Button asChild size="primary" variant="outline" className="w-full">
          <Link href="/login">Back to log in</Link>
        </Button>
      </AuthCard>
    );
  }

  const describedBy = (field: FieldName, extra?: string) => [fieldErrors[field] ? `${field}-error` : null, extra].filter(Boolean).join(" ") || undefined;
  const error = (field: FieldName) =>
    fieldErrors[field] ? (
      <p id={`${field}-error`} role="alert" className="text-[14px] text-danger-text">
        {fieldErrors[field]}
      </p>
    ) : null;
  const labelClass = "text-[15px] font-semibold text-ink";

  return (
    <AuthCard>
      <AuthHeader eyebrow="Sign up" title="Create your account" id="signup-title">
        <p>Start preparing for the SSB, or set up your academy.</p>
      </AuthHeader>

      {status === "error" && errorMessage && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <fieldset className="flex flex-col gap-2.5" disabled={loading}>
        <legend className="mb-2.5 text-[15px] font-semibold text-ink">I am</legend>
        {ROLE_CHOICES.map((choice) => (
          <label key={choice.role} className="choice-card items-start gap-3.5 p-4">
            <input
              type="radio"
              name="account-type"
              value={choice.role}
              checked={role === choice.role}
              onChange={() => setRole(choice.role)}
              className="sr-only"
            />
            <span aria-hidden="true" className="choice-dot mt-0.5" />
            <span className="flex flex-col gap-1">
              <span className="text-[16px] font-semibold">{choice.title}</span>
              <span className="text-[15px] leading-snug text-ink-secondary">{choice.text}</span>
            </span>
          </label>
        ))}
        <p className="text-[14px] leading-normal text-ink-secondary">Mentors don&apos;t sign up here. Your academy sends you an invite.</p>
      </fieldset>

      <Rule />

      <form onSubmit={handleSubmit} aria-labelledby="signup-title" className="flex flex-col gap-[18px]" noValidate>
        <p className="text-[14px] text-ink-secondary">All fields are required.</p>
        <div className="flex flex-col gap-2">
          <Label htmlFor="fullName" className={labelClass}>
            Full name
          </Label>
          <Input
            id="fullName"
            autoComplete="name"
            required
            aria-required="true"
            aria-invalid={fieldErrors.fullName ? true : undefined}
            aria-describedby={describedBy("fullName")}
            className="field-input"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              clearError("fullName");
            }}
            disabled={loading}
          />
          {error("fullName")}
        </div>

        {role === "academy_admin" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="academyName" className={labelClass}>
              Academy name
            </Label>
            <Input
              id="academyName"
              autoComplete="organization"
              required
              aria-required="true"
              aria-invalid={fieldErrors.academyName ? true : undefined}
              aria-describedby={describedBy("academyName")}
              className="field-input"
              value={academyName}
              onChange={(e) => {
                setAcademyName(e.target.value);
                clearError("academyName");
              }}
              disabled={loading}
            />
            {error("academyName")}
          </div>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className={labelClass}>
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            aria-required="true"
            aria-invalid={fieldErrors.email ? true : undefined}
            aria-describedby={describedBy("email")}
            className="field-input"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError("email");
            }}
            disabled={loading}
          />
          {error("email")}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="password" className={labelClass}>
            Password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            aria-required="true"
            aria-invalid={fieldErrors.password ? true : undefined}
            aria-describedby={describedBy("password", "password-hint")}
            className="field-input"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearError("password");
            }}
            disabled={loading}
          />
          <p id="password-hint" className="text-[14px] text-ink-secondary">
            {PASSWORD_HINT}
          </p>
          {error("password")}
        </div>

        <p className="text-[14px] leading-relaxed text-ink-secondary">
          By creating an account you agree to the{" "}
          <Link href="/terms" className="text-brand-accent underline">
            terms of use
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="text-brand-accent underline">
            privacy notice
          </Link>
          .
        </p>
        {role === "student" && (
          <AuthNote>
            <span className="font-semibold">Under 18?</span> We need a parent or guardian to agree before you start practising. We&apos;ll show you how right after you sign up.
          </AuthNote>
        )}
        <Button type="submit" size="primary" className="min-h-13 w-full text-[17px]" disabled={loading} aria-busy={loading}>
          {loading ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <Rule />
      <p className="text-[15px] text-ink-secondary">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-brand-accent hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
