"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import {
  readStoredMentorProfile,
  writeStoredMentorProfile,
} from "@/lib/mentor/profile-storage";
import { updateFullName } from "@/lib/auth/update-profile";
import { safeAction } from "@/lib/utils/safe-action";

// The name saves to the account. Specialization and bio are kept in this browser only
// (profile-storage.ts), so the page says so and starts them empty (no made-up text).
export function MentorProfileForm({ realFullName }: { realFullName: string }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(realFullName);
  const [specialization, setSpecialization] = useState(
    () => readStoredMentorProfile()?.specialization ?? "",
  );
  const [bio, setBio] = useState(() => readStoredMentorProfile()?.bio ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [error, setError] = useState<string | null>(null);
  const [deviceSaved, setDeviceSaved] = useState(false);
  const initial = realFullName.trim().charAt(0).toUpperCase() || "?";

  async function saveName(event: React.FormEvent) {
    event.preventDefault();
    setStatus("saving");
    const result = await safeAction(updateFullName(fullName));
    if (!result.ok) {
      setError(result.message ?? "Something went wrong.");
      setStatus("error");
      return;
    }
    setError(null);
    setStatus("saved");
    router.refresh();
  }

  function saveDevice(event: React.FormEvent) {
    event.preventDefault();
    writeStoredMentorProfile({ fullName, specialization, bio });
    setDeviceSaved(true);
  }

  return (
    <div className="flex flex-col gap-5">
      {status === "saved" && (
        <Alert>
          <AlertDescription>Your profile was updated.</AlertDescription>
        </Alert>
      )}
      {status === "error" && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <Section id="name" eyebrow="Account" title="Your name">
        <div className="flex items-center gap-4 sm:gap-5">
          <span
            aria-hidden="true"
            className="flex size-15 shrink-0 items-center justify-center rounded-full bg-(--tint-selected) text-[20px] font-semibold text-brand-accent sm:size-18 sm:text-[24px]"
          >
            {initial}
          </span>
          <div>
            <p className="text-[20px] font-semibold text-ink sm:text-[24px]">
              {realFullName || "Mentor"}
            </p>
            <p className="text-[15px] text-ink-secondary">Mentor</p>
          </div>
        </div>
        <form onSubmit={saveName} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              className="min-h-11"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>
          <div className="flex justify-end">
            <Button
              type="submit"
              size="primary"
              className="w-full sm:w-auto"
              disabled={status === "saving"}
            >
              {status === "saving" ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </Section>
      <Section
        id="about"
        eyebrow="About you"
        title="Specialization and bio"
        sub="Notes for yourself."
      >
        <p className="rounded-card border border-hairline bg-(--surface-base) px-4 py-3 text-[14px] leading-relaxed text-ink-secondary">
          Saved on this device only. Students and your academy do not see these
          yet.
        </p>
        <form onSubmit={saveDevice} className="flex flex-col gap-5" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="specialization">Specialization</Label>
            <Input
              id="specialization"
              className="min-h-11"
              value={specialization}
              onChange={(e) => {
                setSpecialization(e.target.value);
                setDeviceSaved(false);
              }}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              rows={4}
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                setDeviceSaved(false);
              }}
            />
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
            {deviceSaved && (
              <p role="status" className="text-[14px] text-ink">
                Saved on this device.
              </p>
            )}
            <Button
              type="submit"
              variant="outline"
              size="primary"
              className="w-full border-brand-accent bg-white text-brand-accent sm:w-auto"
            >
              Save on this device
            </Button>
          </div>
        </form>
      </Section>
    </div>
  );
}
