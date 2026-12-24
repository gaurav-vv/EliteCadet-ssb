"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setMyDateOfBirthAction } from "@/lib/actions/consent";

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
    <form onSubmit={submit} noValidate className="glass-regular flex flex-col gap-4 rounded-card p-6">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="dob">Date of birth</Label>
        <Input id="dob" type="date" value={dob} onChange={(e) => setDob(e.target.value)} className="min-h-11 w-full sm:w-56" aria-invalid={error ? true : undefined} aria-describedby={error ? "dob-error" : "dob-hint"} />
        <p id="dob-hint" className="text-[12px] text-ink-secondary">
          You can enter this once. If it&apos;s wrong later, your academy can correct it.
        </p>
        {error && (
          <p id="dob-error" role="alert" className="text-[13px] text-danger-text">
            {error}
          </p>
        )}
      </div>
      <Button type="submit" className="min-h-11 w-fit" disabled={pending || !dob}>
        {pending ? "Saving…" : "Continue"}
      </Button>
    </form>
  );
}
