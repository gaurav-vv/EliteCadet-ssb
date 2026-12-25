"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Section } from "@/components/mentor/mentee/mentee-sections";
import { saveMentorProfileAction } from "@/lib/actions/mentor-profile";
import type { MentorProfileField } from "@/lib/server/mentor-profile/validation";

export interface MentorProfileFormValues {
  fullName: string;
  phone: string;
  specialization: string;
  qualifications: string;
  bio: string;
}

const FIELD_IDS: Record<MentorProfileField, string> = {
  fullName: "fullName",
  phone: "phone",
  specialization: "specialization",
  qualifications: "qualifications",
  bio: "bio",
};

// Saved to the database (profiles + mentor_profiles) for both academy and independent mentors,
// so students and the academy see the same details. One form, one Save button.
export function MentorProfileForm({ initial }: { initial: MentorProfileFormValues }) {
  const router = useRouter();
  const [values, setValues] = useState<MentorProfileFormValues>(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [field, setField] = useState<MentorProfileField | null>(null);
  // A ref, not state: a second click in the same tick must not submit twice.
  const submitting = useRef(false);
  const avatarLetter = initial.fullName.trim().charAt(0).toUpperCase() || "?";

  const set = (key: keyof MentorProfileFormValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (status === "saved") setStatus("idle");
    if (field === key) setField(null);
  };

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setStatus("saving");
    setMessage(null);
    setField(null);
    try {
      const result = await saveMentorProfileAction(values);
      if (!result.ok) {
        setMessage(result.error?.message ?? "We couldn't save your profile. Please try again.");
        setField(result.field ?? null);
        setStatus("error");
        if (result.field) document.getElementById(FIELD_IDS[result.field])?.focus();
        return;
      }
      setStatus("saved");
      router.refresh();
    } catch {
      setMessage("We couldn't reach the server. Check your connection and try again.");
      setStatus("error");
    } finally {
      submitting.current = false;
    }
  }

  const invalid = (key: MentorProfileField) => (field === key ? true : undefined);
  const saving = status === "saving";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
      {status === "saved" && (
        <Alert role="status">
          <AlertDescription>Your profile was updated.</AlertDescription>
        </Alert>
      )}
      {status === "error" && message && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      <Section id="name" eyebrow="Account" title="Your name">
        <div className="flex items-center gap-4 sm:gap-5">
          <span
            aria-hidden="true"
            className="flex size-15 shrink-0 items-center justify-center rounded-full bg-(--tint-selected) text-[20px] font-semibold text-brand-accent sm:size-18 sm:text-[24px]"
          >
            {avatarLetter}
          </span>
          <div>
            <p className="text-[20px] font-semibold text-ink sm:text-[24px]">{initial.fullName || "Mentor"}</p>
            <p className="text-[15px] text-ink-secondary">Mentor</p>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="fullName">Full name</Label>
          <Input id="fullName" className="min-h-11" value={values.fullName} onChange={set("fullName")} aria-invalid={invalid("fullName")} disabled={saving} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="phone">Phone (optional)</Label>
          <Input id="phone" type="tel" autoComplete="tel" className="min-h-11" value={values.phone} onChange={set("phone")} aria-invalid={invalid("phone")} disabled={saving} />
        </div>
      </Section>

      <Section id="about" eyebrow="About you" title="Specialization and bio" sub="So your mentees know who you are.">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="specialization">Specialization</Label>
          <Input
            id="specialization"
            className="min-h-11"
            value={values.specialization}
            onChange={set("specialization")}
            placeholder="e.g. Psychology tests, GTO, Interview"
            aria-invalid={invalid("specialization")}
            disabled={saving}
          />
          <p className="text-[12.5px] text-ink-secondary">Separate several with commas.</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="qualifications">Qualifications</Label>
          <Textarea id="qualifications" rows={3} value={values.qualifications} onChange={set("qualifications")} aria-invalid={invalid("qualifications")} disabled={saving} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="bio">Bio</Label>
          <Textarea id="bio" rows={4} value={values.bio} onChange={set("bio")} aria-invalid={invalid("bio")} disabled={saving} />
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="primary" className="w-full sm:w-auto" disabled={saving} aria-busy={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </Section>
    </form>
  );
}
