"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { updateMyAcademyAction } from "@/lib/actions/academies";
import { updateFullName } from "@/lib/auth/update-profile";
import type { AcademyInput, AcademyRecord } from "@/types/academies";

type FieldErrors = Partial<Record<keyof AcademyInput, string>>;

interface SettingsFormProps {
  academy: AcademyRecord;
  adminName: string;
}

// The academy admin's own academy (real Postgres row, scoped by their session
// on the server) plus their own display name.
export function SettingsForm({
  academy,
  adminName: initialAdminName,
  fieldManual = false,
}: SettingsFormProps & { fieldManual?: boolean }) {
  const router = useRouter();
  const [values, setValues] = useState<AcademyInput>({
    name: academy.name,
    description: academy.description ?? "",
    logoUrl: academy.logoUrl ?? "",
    contactEmail: academy.contactEmail ?? "",
    contactPhone: academy.contactPhone ?? "",
  });
  const [adminName, setAdminName] = useState(initialAdminName);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">(
    "idle",
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const field = (key: keyof AcademyInput) => ({
    id: `settings-${key}`,
    value: values[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setValues((v) => ({ ...v, [key]: e.target.value })),
    "aria-invalid": Boolean(errors[key]),
    "aria-describedby": errors[key] ? `settings-${key}-error` : undefined,
    disabled: status === "saving",
  });
  const fieldError = (key: keyof AcademyInput) =>
    errors[key] ? (
      <p
        id={`settings-${key}-error`}
        className="text-[12px] text-(--academy-danger-text)"
      >
        {errors[key]}
      </p>
    ) : null;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("saving");
    setErrorMessage(null);
    try {
      const academyResult = await updateMyAcademyAction(values);
      if (!academyResult.ok) {
        setErrors(academyResult.fieldErrors ?? {});
        setStatus("error");
        setErrorMessage(
          academyResult.error?.message ??
            "Something went wrong. Please try again.",
        );
        return;
      }
      setErrors({});
      const nameResult = await updateFullName(adminName);
      if (!nameResult.ok) {
        setStatus("error");
        setErrorMessage(
          nameResult.message ?? "Something went wrong. Please try again.",
        );
        return;
      }
      setStatus("saved");
      router.refresh();
    } catch {
      setStatus("error");
      setErrorMessage(
        "We couldn't reach the server. Check your connection and try again.",
      );
    }
  }

  if (fieldManual) {
    const panel =
      "flex flex-col gap-5 rounded-panel border border-hairline bg-white p-5 sm:p-8";
    const heading = (eyebrow: string, title: string, sub?: string) => (
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="mt-1.5 text-[22px] font-bold text-ink sm:text-[26px]">
          {title}
        </h2>
        {sub && <p className="mt-1.5 text-[15px] text-ink-secondary">{sub}</p>}
      </div>
    );
    return (
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {status === "saved" && (
          <Alert role="status">
            <AlertDescription>Settings updated.</AlertDescription>
          </Alert>
        )}
        {status === "error" && errorMessage && (
          <Alert variant="destructive" role="alert">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
        <section aria-label="Academy details" className={panel}>
          {heading(
            "Academy",
            "Academy details",
            "Shown to your students and mentors.",
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-name">Academy name</Label>
            <Input {...field("name")} className="min-h-11" />
            {fieldError("name")}
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-description">Description</Label>
            <Textarea rows={3} {...field("description")} />
            {fieldError("description")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-contactEmail">Contact email</Label>
              <Input
                type="email"
                {...field("contactEmail")}
                className="min-h-11"
              />
              {fieldError("contactEmail")}
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="settings-contactPhone">Contact phone</Label>
              <Input
                type="tel"
                {...field("contactPhone")}
                className="min-h-11"
              />
              {fieldError("contactPhone")}
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="settings-logoUrl">Logo link</Label>
            <Input type="url" {...field("logoUrl")} className="min-h-11" />
            {fieldError("logoUrl") ?? (
              <p className="text-[13.5px] text-ink-secondary">
                An https:// image link. File upload comes later.
              </p>
            )}
          </div>
        </section>
        <section aria-label="Your profile" className={panel}>
          {heading("You", "Your profile")}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="adminName">Your name</Label>
            <Input
              id="adminName"
              value={adminName}
              onChange={(e) => setAdminName(e.target.value)}
              disabled={status === "saving"}
              className="min-h-11"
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
        </section>
      </form>
    );
  }

  return (
    <div className="glass-regular flex flex-col gap-6 px-8 py-8">
      {status === "saved" && (
        <Alert role="status">
          <AlertDescription>Settings updated.</AlertDescription>
        </Alert>
      )}
      {status === "error" && errorMessage && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}
      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-name">Academy name</Label>
          <Input {...field("name")} />
          {fieldError("name")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-description">Description</Label>
          <Textarea rows={3} {...field("description")} />
          {fieldError("description")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-contactEmail">Contact email</Label>
          <Input type="email" {...field("contactEmail")} />
          {fieldError("contactEmail")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-contactPhone">Contact phone</Label>
          <Input type="tel" {...field("contactPhone")} />
          {fieldError("contactPhone")}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="settings-logoUrl">Logo link</Label>
          <Input type="url" {...field("logoUrl")} />
          {fieldError("logoUrl") ?? (
            <p className="text-[12px] text-ink-secondary">
              An https:// image link. File upload comes later.
            </p>
          )}
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="adminName">Your name</Label>
          <Input
            id="adminName"
            value={adminName}
            onChange={(e) => setAdminName(e.target.value)}
            disabled={status === "saving"}
          />
        </div>
        <Button
          type="submit"
          className="min-h-11"
          disabled={status === "saving"}
        >
          {status === "saving" ? "Saving…" : "Save changes"}
        </Button>
      </form>
    </div>
  );
}
