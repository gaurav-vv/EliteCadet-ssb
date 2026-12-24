import type { Metadata } from "next";
import { RetryErrorState } from "@/components/academy/shared/retry-error-state";
import { SettingsForm } from "@/components/academy/settings-form";
import { getCurrentUserAndProfile } from "@/lib/auth/session";
import { getMyAcademy } from "@/lib/server/academies/service";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const [academy, { profile }] = await Promise.all([
    getMyAcademy(),
    getCurrentUserAndProfile(),
  ]);

  return (
    <div className="field-manual mx-auto flex max-w-[820px] flex-col gap-5 pb-10">
      <div className="flex flex-col gap-2.5">
        <p className="eyebrow">Settings</p>
        <h1 className="text-[29px] leading-tight font-bold text-ink sm:text-[40px]">
          Settings
        </h1>
        <p className="max-w-[640px] text-[16px] leading-relaxed text-ink-secondary sm:text-[17px]">
          Your academy&apos;s details and your admin profile.
        </p>
      </div>
      {!academy.ok || !academy.data ? (
        <RetryErrorState
          message={
            academy.error?.message ??
            "We couldn't load your academy. Please try again."
          }
        />
      ) : (
        <SettingsForm
          academy={academy.data}
          adminName={profile?.fullName ?? ""}
          fieldManual
        />
      )}
    </div>
  );
}
