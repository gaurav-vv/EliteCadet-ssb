"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { CircleAlert, Clock, Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { establishRecoverySession, updatePassword } from "@/lib/api/auth";

export function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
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
          Invite and reset links work once and expire after an hour, and only the newest reset link works. Request a new link and open it from the newest email. If it still fails, open it in the same browser where you asked for it. For an invite, ask whoever invited you to send it again.
        </p>
        <Button asChild className="mt-2">
          <Link href="/forgot-password">Request a new link</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="glass-regular flex flex-col gap-6 px-5 py-8 sm:px-9 sm:py-10">
      <div className="flex flex-col gap-1.5">
        <p className="eyebrow">Reset password</p>
        <h2 className="text-[26px] font-bold text-ink sm:text-[30px]">Set a new password</h2>
        <p className="text-[15px] text-ink-secondary">Enter the password you want to use from now on.</p>
      </div>

      {status === "error" && errorMessage && (
        <Alert variant="destructive" className="border-[#f0b8b2] bg-[#fdecea]">
          <CircleAlert aria-hidden="true" />
          <AlertDescription className="font-semibold">{errorMessage}</AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="password">New password</Label>
          <div className="relative">
            <Input
              id="password"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              required
              aria-describedby="password-hint"
              className="pr-11"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={status === "loading"}
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? "Hide password" : "Show password"}
              aria-pressed={show}
              className="absolute right-0 top-0 flex size-11 items-center justify-center text-ink-secondary hover:text-ink"
            >
              {show ? <EyeOff aria-hidden="true" className="size-5" /> : <Eye aria-hidden="true" className="size-5" />}
            </button>
          </div>
          <p id="password-hint" className="text-[12.5px] text-ink-secondary">Use at least 8 characters.</p>
        </div>
        <Button type="submit" disabled={status === "loading"} className="h-12 w-full text-base">
          {status === "loading" ? "Saving…" : "Save new password"}
        </Button>
      </form>
    </div>
  );
}
