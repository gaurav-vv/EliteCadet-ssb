"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setMyDateOfBirthAction } from "@/lib/actions/consent";
import "@/styles/t123-public.css";

export function DobForm() {
  const router = useRouter();
  const [dob, setDob] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const r = await setMyDateOfBirthAction(dob);
      if (!r.ok) return setError(r.error?.message ?? "We couldn't save that. Please try again.");
      router.refresh();
    } catch {
      setError("We couldn't reach the server. Check your connection and try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-[18px] rounded-panel border border-hairline bg-white px-4 py-5 md:p-8">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="dob" className="text-[15px] font-semibold text-ink">
          Date of birth
        </Label>
        <Input
          id="dob"
          type="date"
          value={dob}
          onChange={(e) => setDob(e.target.value)}
          className="field-input md:w-60"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "dob-hint dob-error" : "dob-hint"}
        />
        <p id="dob-hint" className="text-[14px] leading-normal text-ink-secondary">
          You can enter this once, so check it carefully. If it&apos;s wrong later, it can be corrected for you.
        </p>
        {error && (
          <p id="dob-error" role="alert" className="text-[14px] text-danger-text">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" size="primary" className="min-h-13 w-full text-[16px] md:w-fit md:px-7" disabled={pending || !dob} aria-busy={pending}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
